use axum::{extract::FromRequestParts, http::request::Parts};
use axum_extra::extract::{
    CookieJar,
    cookie::{Cookie, SameSite},
};
use chrono::{Duration, Utc};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::{
    error::AppError,
    roles::permissions::{self, ADMIN_ROLE},
    state::AppState,
    users::model::User,
};

pub const SESSION_COOKIE: &str = "session";

/// A random token goes in the cookie; only its SHA-256 hash is stored, so a
/// leaked sessions table cannot be replayed.
fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

pub async fn create_session(state: &AppState, user_id: Uuid) -> Result<Cookie<'static>, AppError> {
    let token = hex::encode(rand::random::<[u8; 32]>());
    let ttl = Duration::hours(state.config.session_ttl_hours);

    sqlx::query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)")
        .bind(hash_token(&token))
        .bind(user_id)
        .bind(Utc::now() + ttl)
        .execute(&state.pool)
        .await?;

    Ok(Cookie::build((SESSION_COOKIE, token))
        .path("/")
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(state.config.cookie_secure)
        .max_age(time_duration(ttl))
        .build())
}

pub async fn delete_session(state: &AppState, token: &str) -> Result<(), AppError> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(hash_token(token))
        .execute(&state.pool)
        .await?;
    Ok(())
}

pub async fn purge_expired(state: &AppState) -> Result<u64, AppError> {
    let result = sqlx::query("DELETE FROM sessions WHERE expires_at < now()")
        .execute(&state.pool)
        .await?;
    Ok(result.rows_affected())
}

pub fn removal_cookie() -> Cookie<'static> {
    let mut cookie = Cookie::from(SESSION_COOKIE);
    cookie.set_path("/");
    cookie
}

fn time_duration(d: Duration) -> time::Duration {
    time::Duration::seconds(d.num_seconds())
}

/// The signed-in user and the permissions of their role. Add it as a handler
/// argument to require a session; call `require` for a permission.
pub struct CurrentUser(pub User, pub Vec<String>);

impl CurrentUser {
    pub fn can(&self, permission: &str) -> bool {
        self.0.role == ADMIN_ROLE || self.1.iter().any(|p| p == permission)
    }

    pub fn require(&self, permission: &str) -> Result<(), AppError> {
        if self.can(permission) { Ok(()) } else { Err(AppError::Forbidden) }
    }

    /// What the client may do, for `/auth/me` (admin gets the full catalogue).
    pub fn permissions(&self) -> Vec<String> {
        if self.0.role == ADMIN_ROLE { permissions::all() } else { self.1.clone() }
    }
}

#[derive(sqlx::FromRow)]
struct SessionRow {
    #[sqlx(flatten)]
    user: User,
    permissions: Vec<String>,
}

impl FromRequestParts<AppState> for CurrentUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let jar = CookieJar::from_headers(&parts.headers);
        let token = jar
            .get(SESSION_COOKIE)
            .map(|c| c.value().to_owned())
            .ok_or(AppError::Unauthorized)?;

        let row = sqlx::query_as::<_, SessionRow>(
            "SELECT u.*, r.permissions FROM sessions s
             JOIN users u ON u.id = s.user_id
             JOIN roles r ON r.key = u.role
             WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status <> 'suspended'",
        )
        .bind(hash_token(&token))
        .fetch_optional(&state.pool)
        .await?
        .ok_or(AppError::Unauthorized)?;

        Ok(CurrentUser(row.user, row.permissions))
    }
}
