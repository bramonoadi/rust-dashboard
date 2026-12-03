use axum::{
    Json,
    extract::{Path, Query, State},
};
use sqlx::{Postgres, QueryBuilder};
use uuid::Uuid;

use super::model::{CreateUserInput, ListQuery, Page, RoleChangeInput, UpdateUserInput, User, UserDto};
use crate::{
    auth::{password::hash_password, session::CurrentUser},
    error::{ApiResult, AppError, ok, ok_message},
    roles::permissions::{USERS_CREATE, USERS_DELETE, USERS_UPDATE, USERS_VIEW},
    state::AppState,
};

const MAX_PER_PAGE: i64 = 100;
const MIN_PASSWORD_LEN: usize = 8;

fn push_filters(qb: &mut QueryBuilder<Postgres>, query: &ListQuery) {
    qb.push(" WHERE 1 = 1");
    if let Some(q) = query.q.as_deref().map(str::trim).filter(|q| !q.is_empty()) {
        let pattern = format!("%{}%", q.replace('%', "\\%").replace('_', "\\_"));
        qb.push(" AND (name ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR email ILIKE ")
            .push_bind(pattern)
            .push(")");
    }
    if let Some(role) = query.role.as_deref().filter(|r| !r.is_empty()) {
        qb.push(" AND role = ").push_bind(role);
    }
}

pub async fn list(
    State(state): State<AppState>,
    current: CurrentUser,
    Query(query): Query<ListQuery>,
) -> ApiResult<Page<UserDto>> {
    current.require(USERS_VIEW)?;
    let per_page = query.per_page.unwrap_or(20).clamp(1, MAX_PER_PAGE);
    let page = query.page.unwrap_or(1).max(1);

    // Column names cannot be bound, so the sort is matched against a fixed list.
    let sort = match query.sort.as_deref() {
        Some("name") => "name",
        Some("email") => "email",
        Some("role") => "role",
        Some("status") => "status",
        _ => "created_at",
    };
    let dir = if query.dir.as_deref() == Some("asc") { "ASC" } else { "DESC" };

    let mut count_qb = QueryBuilder::new("SELECT count(*) FROM users");
    push_filters(&mut count_qb, &query);
    let total: i64 = count_qb.build_query_scalar().fetch_one(&state.pool).await?;

    let mut qb = QueryBuilder::new("SELECT * FROM users");
    push_filters(&mut qb, &query);
    qb.push(format!(" ORDER BY {sort} {dir}, id ASC LIMIT "))
        .push_bind(per_page)
        .push(" OFFSET ")
        .push_bind((page - 1) * per_page);
    let rows: Vec<User> = qb.build_query_as().fetch_all(&state.pool).await?;

    Ok(ok(Page {
        items: rows.into_iter().map(UserDto::from).collect(),
        total,
        page,
        per_page,
    }))
}

pub async fn get(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
) -> ApiResult<UserDto> {
    current.require(USERS_VIEW)?;
    let user = find(&state, id).await?;
    Ok(ok(UserDto::from(user)))
}

pub async fn create(
    State(state): State<AppState>,
    current: CurrentUser,
    Json(input): Json<CreateUserInput>,
) -> ApiResult<UserDto> {
    current.require(USERS_CREATE)?;
    let (name, email) = validate_identity(&input.name, &input.email)?;
    validate_password(&input.password)?;
    ensure_role_exists(&state, &input.role).await?;
    ensure_email_free(&state, &email, None).await?;

    let user = sqlx::query_as::<_, User>(
        "INSERT INTO users (id, name, email, password_hash, role, status)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
    )
    .bind(Uuid::new_v4())
    .bind(name)
    .bind(email)
    .bind(hash_password(&input.password)?)
    .bind(&input.role)
    .bind(input.status)
    .fetch_one(&state.pool)
    .await?;

    Ok(ok(UserDto::from(user)))
}

pub async fn update(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Json(input): Json<UpdateUserInput>,
) -> ApiResult<UserDto> {
    current.require(USERS_UPDATE)?;
    let existing = find(&state, id).await?;
    let (name, email) = validate_identity(&input.name, &input.email)?;
    ensure_role_exists(&state, &input.role).await?;
    if current.0.id == id && input.role != existing.role {
        return Err(AppError::BadRequest("You cannot change your own role".into()));
    }
    ensure_email_free(&state, &email, Some(id)).await?;

    let password_hash = match input.password.as_deref().filter(|p| !p.is_empty()) {
        Some(p) => {
            validate_password(p)?;
            hash_password(p)?
        }
        None => existing.password_hash,
    };

    let user = sqlx::query_as::<_, User>(
        "UPDATE users SET name = $2, email = $3, password_hash = $4, role = $5, status = $6,
                updated_at = now()
         WHERE id = $1 RETURNING *",
    )
    .bind(id)
    .bind(name)
    .bind(email)
    .bind(password_hash)
    .bind(&input.role)
    .bind(input.status)
    .fetch_one(&state.pool)
    .await?;

    Ok(ok(UserDto::from(user)))
}

pub async fn delete(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
) -> ApiResult<()> {
    current.require(USERS_DELETE)?;
    if current.0.id == id {
        return Err(AppError::BadRequest("You cannot delete your own account".into()));
    }
    let result = sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound("User not found".into()));
    }
    Ok(ok_message("User deleted"))
}

/// Moves one user to another role (the Roles page's member list uses this).
pub async fn change_role(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Json(input): Json<RoleChangeInput>,
) -> ApiResult<UserDto> {
    current.require(USERS_UPDATE)?;
    if current.0.id == id {
        return Err(AppError::BadRequest("You cannot change your own role".into()));
    }
    ensure_role_exists(&state, &input.role).await?;
    let user = sqlx::query_as::<_, User>("UPDATE users SET role = $2, updated_at = now() WHERE id = $1 RETURNING *")
        .bind(id)
        .bind(&input.role)
        .fetch_optional(&state.pool)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))?;
    Ok(ok(UserDto::from(user)))
}

async fn ensure_role_exists(state: &AppState, role: &str) -> Result<(), AppError> {
    let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM roles WHERE key = $1)")
        .bind(role)
        .fetch_one(&state.pool)
        .await?;
    if exists { Ok(()) } else { Err(AppError::BadRequest("Unknown role".into())) }
}

async fn find(state: &AppState, id: Uuid) -> Result<User, AppError> {
    sqlx::query_as::<_, User>("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await?
        .ok_or_else(|| AppError::NotFound("User not found".into()))
}

fn validate_identity(name: &str, email: &str) -> Result<(String, String), AppError> {
    let name = name.trim();
    let email = email.trim().to_lowercase();
    if name.is_empty() || name.len() > 120 {
        return Err(AppError::BadRequest("Name must be 1–120 characters".into()));
    }
    let valid_email = email.len() <= 254
        && email
            .split_once('@')
            .is_some_and(|(local, domain)| !local.is_empty() && domain.contains('.'));
    if !valid_email {
        return Err(AppError::BadRequest("Email address is not valid".into()));
    }
    Ok((name.to_owned(), email))
}

fn validate_password(password: &str) -> Result<(), AppError> {
    if password.chars().count() < MIN_PASSWORD_LEN {
        return Err(AppError::BadRequest(format!(
            "Password must be at least {MIN_PASSWORD_LEN} characters"
        )));
    }
    Ok(())
}

async fn ensure_email_free(state: &AppState, email: &str, except: Option<Uuid>) -> Result<(), AppError> {
    let taken: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM users WHERE lower(email) = $1 AND ($2::uuid IS NULL OR id <> $2))",
    )
    .bind(email)
    .bind(except)
    .fetch_one(&state.pool)
    .await?;
    if taken {
        return Err(AppError::Conflict("A user with this email already exists".into()));
    }
    Ok(())
}
