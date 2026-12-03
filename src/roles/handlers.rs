use axum::{
    Json,
    extract::{Path, Query, State},
};
use sqlx::{Postgres, QueryBuilder};
use uuid::Uuid;

use super::{
    model::{COLORS, DeleteQuery, ListQuery, RoleInput, RoleRow},
    permissions::{self, ADMIN_ROLE, PermissionGroup, ROLES_MANAGE, ROLES_VIEW},
};
use crate::{
    auth::session::CurrentUser,
    error::{ApiResult, AppError, ok, ok_message},
    state::AppState,
};

const SELECT_ROLES: &str = "SELECT r.*, (SELECT count(*) FROM users u WHERE u.role = r.key) AS user_count FROM roles r";

pub async fn catalogue(current: CurrentUser) -> ApiResult<Vec<PermissionGroup>> {
    current.require(ROLES_VIEW)?;
    Ok(ok(permissions::groups()))
}

pub async fn list(
    State(state): State<AppState>,
    current: CurrentUser,
    Query(query): Query<ListQuery>,
) -> ApiResult<Vec<RoleRow>> {
    current.require(ROLES_VIEW)?;
    let mut qb = QueryBuilder::<Postgres>::new(SELECT_ROLES);
    if let Some(q) = query.q.as_deref().map(str::trim).filter(|q| !q.is_empty()) {
        let pattern = format!("%{}%", q.replace('%', "\\%").replace('_', "\\_"));
        qb.push(" WHERE r.name ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR r.description ILIKE ")
            .push_bind(pattern);
    }
    // Built-in roles first, in their natural order, then custom roles by name.
    qb.push(
        " ORDER BY r.is_system DESC,
           CASE r.key WHEN 'admin' THEN 0 WHEN 'editor' THEN 1 WHEN 'viewer' THEN 2 ELSE 3 END,
           lower(r.name)",
    );
    let rows: Vec<RoleRow> = qb.build_query_as().fetch_all(&state.pool).await?;
    Ok(ok(rows))
}

pub async fn get(State(state): State<AppState>, current: CurrentUser, Path(id): Path<Uuid>) -> ApiResult<RoleRow> {
    current.require(ROLES_VIEW)?;
    Ok(ok(find(&state, id).await?))
}

pub async fn create(
    State(state): State<AppState>,
    current: CurrentUser,
    Json(input): Json<RoleInput>,
) -> ApiResult<RoleRow> {
    current.require(ROLES_MANAGE)?;
    let input = validate(input)?;
    ensure_name_free(&state, &input.name, None).await?;
    let key = free_key(&state, &slugify(&input.name)).await?;

    let id = Uuid::new_v4();
    sqlx::query(
        "INSERT INTO roles (id, key, name, description, color, permissions) VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(&key)
    .bind(&input.name)
    .bind(&input.description)
    .bind(&input.color)
    .bind(&input.permissions)
    .execute(&state.pool)
    .await?;
    Ok(ok(find(&state, id).await?))
}

pub async fn update(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Json(input): Json<RoleInput>,
) -> ApiResult<RoleRow> {
    current.require(ROLES_MANAGE)?;
    let existing = find(&state, id).await?;
    let mut input = validate(input)?;
    ensure_name_free(&state, &input.name, Some(id)).await?;
    // Admin keeps every permission, whatever was sent.
    if existing.key == ADMIN_ROLE {
        input.permissions = permissions::all();
    }

    sqlx::query(
        "UPDATE roles SET name = $2, description = $3, color = $4, permissions = $5, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(&input.name)
    .bind(&input.description)
    .bind(&input.color)
    .bind(&input.permissions)
    .execute(&state.pool)
    .await?;
    Ok(ok(find(&state, id).await?))
}

pub async fn delete(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Query(query): Query<DeleteQuery>,
) -> ApiResult<()> {
    current.require(ROLES_MANAGE)?;
    let role = find(&state, id).await?;
    if role.is_system {
        return Err(AppError::BadRequest("Built-in roles cannot be deleted".into()));
    }

    let mut tx = state.pool.begin().await?;
    if role.user_count > 0 {
        let Some(target) = query.reassign_to.as_deref().filter(|k| *k != role.key) else {
            return Err(AppError::Conflict(format!(
                "{} users have this role; choose a role to move them to",
                role.user_count
            )));
        };
        let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM roles WHERE key = $1)")
            .bind(target)
            .fetch_one(&mut *tx)
            .await?;
        if !exists {
            return Err(AppError::BadRequest("The role to move users to does not exist".into()));
        }
        sqlx::query("UPDATE users SET role = $2, updated_at = now() WHERE role = $1")
            .bind(&role.key)
            .bind(target)
            .execute(&mut *tx)
            .await?;
    }
    sqlx::query("DELETE FROM roles WHERE id = $1").bind(id).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(ok_message("Role deleted"))
}

async fn find(state: &AppState, id: Uuid) -> Result<RoleRow, AppError> {
    QueryBuilder::<Postgres>::new(SELECT_ROLES)
        .push(" WHERE r.id = ")
        .push_bind(id)
        .build_query_as::<RoleRow>()
        .fetch_optional(&state.pool)
        .await?
        .ok_or_else(|| AppError::NotFound("Role not found".into()))
}

fn validate(mut input: RoleInput) -> Result<RoleInput, AppError> {
    input.name = input.name.trim().to_owned();
    input.description = input.description.trim().to_owned();
    if input.name.is_empty() || input.name.chars().count() > 60 {
        return Err(AppError::BadRequest("Name must be 1–60 characters".into()));
    }
    if input.description.chars().count() > 200 {
        return Err(AppError::BadRequest("Description must be at most 200 characters".into()));
    }
    if !COLORS.contains(&input.color.as_str()) {
        return Err(AppError::BadRequest("Unknown colour".into()));
    }
    if let Some(bad) = input.permissions.iter().find(|p| !permissions::is_known(p)) {
        return Err(AppError::BadRequest(format!("Unknown permission: {bad}")));
    }
    input.permissions.sort();
    input.permissions.dedup();
    Ok(input)
}

async fn ensure_name_free(state: &AppState, name: &str, except: Option<Uuid>) -> Result<(), AppError> {
    let taken: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM roles WHERE lower(name) = lower($1) AND ($2::uuid IS NULL OR id <> $2))",
    )
    .bind(name)
    .bind(except)
    .fetch_one(&state.pool)
    .await?;
    if taken {
        return Err(AppError::Conflict("A role with this name already exists".into()));
    }
    Ok(())
}

/// `"Support Lead"` → `"support-lead"`; never empty.
fn slugify(name: &str) -> String {
    let mut slug = String::new();
    for c in name.to_lowercase().chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c);
        } else if !slug.ends_with('-') && !slug.is_empty() {
            slug.push('-');
        }
    }
    let slug = slug.trim_end_matches('-').to_owned();
    if slug.is_empty() { "role".into() } else { slug }
}

/// The slug, or the slug with `-2`, `-3`… when it is taken (keys never change once made).
async fn free_key(state: &AppState, base: &str) -> Result<String, AppError> {
    let taken: Vec<String> = sqlx::query_scalar("SELECT key FROM roles WHERE key = $1 OR key LIKE $2")
        .bind(base)
        .bind(format!("{base}-%"))
        .fetch_all(&state.pool)
        .await?;
    if !taken.iter().any(|k| k == base) {
        return Ok(base.to_owned());
    }
    let n = (2..).find(|n| !taken.contains(&format!("{base}-{n}"))).unwrap_or(2);
    Ok(format!("{base}-{n}"))
}

#[cfg(test)]
mod tests {
    use super::slugify;

    #[test]
    fn slugify_makes_url_safe_keys() {
        assert_eq!(slugify("Support Lead"), "support-lead");
        assert_eq!(slugify("  Gudang & Kirim! "), "gudang-kirim");
        assert_eq!(slugify("!!!"), "role");
    }
}
