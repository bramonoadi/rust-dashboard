use axum::{Json, extract::State};
use axum_extra::extract::CookieJar;
use serde::Deserialize;

use super::{
    password::verify_password,
    session::{CurrentUser, SESSION_COOKIE, create_session, delete_session, removal_cookie},
};
use crate::{
    error::{ApiResponse, ApiResult, AppError, ok, ok_message},
    state::AppState,
    users::model::{MeDto, Status, User, UserDto},
};

#[derive(Deserialize)]
pub struct LoginInput {
    pub email: String,
    pub password: String,
}

pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(input): Json<LoginInput>,
) -> Result<(CookieJar, Json<ApiResponse<MeDto>>), AppError> {
    let email = input.email.trim().to_lowercase();
    if email.is_empty() || input.password.is_empty() {
        return Err(AppError::BadRequest("Email and password are required".into()));
    }

    let user = sqlx::query_as::<_, User>("SELECT * FROM users WHERE lower(email) = $1")
        .bind(&email)
        .fetch_optional(&state.pool)
        .await?;

    // Same message for unknown email and wrong password, so accounts cannot be probed.
    let user = match user {
        Some(u) if verify_password(&input.password, &u.password_hash) => u,
        _ => return Err(AppError::BadRequest("Email or password is incorrect".into())),
    };
    if user.status == Status::Suspended {
        return Err(AppError::Forbidden);
    }

    let cookie = create_session(&state, user.id).await?;
    let stored: Vec<String> = sqlx::query_scalar("SELECT permissions FROM roles WHERE key = $1")
        .bind(&user.role)
        .fetch_one(&state.pool)
        .await?;
    let current = CurrentUser(user, stored);
    let me = MeDto { permissions: current.permissions(), user: UserDto::from(current.0) };
    Ok((jar.add(cookie), ok(me)))
}

pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(CookieJar, Json<ApiResponse<()>>), AppError> {
    if let Some(cookie) = jar.get(SESSION_COOKIE) {
        delete_session(&state, cookie.value()).await?;
    }
    Ok((jar.remove(removal_cookie()), ok_message("Signed out")))
}

pub async fn me(current: CurrentUser) -> ApiResult<MeDto> {
    let permissions = current.permissions();
    Ok(ok(MeDto { user: UserDto::from(current.0), permissions }))
}
