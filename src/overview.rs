use axum::extract::State;
use chrono::NaiveDate;
use serde::Serialize;
use sqlx::FromRow;

use crate::{
    auth::session::CurrentUser,
    error::{ApiResult, ok},
    state::AppState,
    users::model::{User, UserDto},
};

#[derive(Serialize, FromRow)]
pub struct Totals {
    pub total_users: i64,
    pub active_users: i64,
    pub new_users_30d: i64,
    pub active_sessions: i64,
}

#[derive(Serialize, FromRow)]
pub struct DailyCount {
    pub day: NaiveDate,
    pub count: i64,
}

#[derive(Serialize, FromRow)]
pub struct RoleCount {
    pub role: String,
    pub count: i64,
}

#[derive(Serialize)]
pub struct Overview {
    pub totals: Totals,
    pub signups: Vec<DailyCount>,
    pub roles: Vec<RoleCount>,
    pub recent_users: Vec<UserDto>,
}

pub async fn overview(State(state): State<AppState>, _user: CurrentUser) -> ApiResult<Overview> {
    let totals = sqlx::query_as::<_, Totals>(
        "SELECT
            (SELECT count(*) FROM users) AS total_users,
            (SELECT count(*) FROM users WHERE status = 'active') AS active_users,
            (SELECT count(*) FROM users WHERE created_at > now() - interval '30 days') AS new_users_30d,
            (SELECT count(*) FROM sessions WHERE expires_at > now()) AS active_sessions",
    )
    .fetch_one(&state.pool)
    .await?;

    let signups = sqlx::query_as::<_, DailyCount>(
        "SELECT d::date AS day, count(u.id) AS count
         FROM generate_series(current_date - 29, current_date, interval '1 day') AS d
         LEFT JOIN users u ON u.created_at::date = d::date
         GROUP BY d ORDER BY d",
    )
    .fetch_all(&state.pool)
    .await?;

    let roles = sqlx::query_as::<_, RoleCount>(
        "SELECT role, count(*) AS count FROM users GROUP BY role ORDER BY count DESC",
    )
    .fetch_all(&state.pool)
    .await?;

    let recent: Vec<User> =
        sqlx::query_as("SELECT * FROM users ORDER BY created_at DESC LIMIT 6")
            .fetch_all(&state.pool)
            .await?;

    Ok(ok(Overview {
        totals,
        signups,
        roles,
        recent_users: recent.into_iter().map(UserDto::from).collect(),
    }))
}
