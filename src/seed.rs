use chrono::{Duration, Utc};
use uuid::Uuid;

use crate::{auth::password::hash_password, error::AppError, state::AppState};

/// Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when no user exists,
/// and, with SEED_DEMO=true, a handful of demo users to fill the tables.
pub async fn run(state: &AppState) -> Result<(), AppError> {
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM users")
        .fetch_one(&state.pool)
        .await?;
    if count > 0 {
        return Ok(());
    }

    let cfg = &state.config;
    let (Some(email), Some(password)) = (&cfg.admin_email, &cfg.admin_password) else {
        tracing::warn!("users table is empty and ADMIN_EMAIL / ADMIN_PASSWORD are not set");
        return Ok(());
    };

    insert(state, &cfg.admin_name, email, password, "admin", "active", 0).await?;
    tracing::info!(%email, "created first admin user");

    if cfg.seed_demo {
        let demo_hash_source = "demo-password";
        for (i, (name, role, status)) in DEMO_USERS.iter().enumerate() {
            let email = format!(
                "{}@example.com",
                name.to_lowercase().replace(' ', ".")
            );
            insert(state, name, &email, demo_hash_source, role, status, (i as i64 + 1) * 2).await?;
        }
        tracing::info!(count = DEMO_USERS.len(), "inserted demo users");
    }
    Ok(())
}

async fn insert(
    state: &AppState,
    name: &str,
    email: &str,
    password: &str,
    role: &str,
    status: &str,
    days_ago: i64,
) -> Result<(), AppError> {
    sqlx::query(
        "INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)",
    )
    .bind(Uuid::new_v4())
    .bind(name)
    .bind(email.to_lowercase())
    .bind(hash_password(password)?)
    .bind(role)
    .bind(status)
    .bind(Utc::now() - Duration::days(days_ago))
    .execute(&state.pool)
    .await?;
    Ok(())
}

const DEMO_USERS: &[(&str, &str, &str)] = &[
    ("Ayu Lestari", "editor", "active"),
    ("Budi Santoso", "viewer", "active"),
    ("Citra Dewi", "editor", "active"),
    ("Dimas Pratama", "viewer", "invited"),
    ("Eka Putri", "admin", "active"),
    ("Fajar Nugroho", "viewer", "suspended"),
    ("Gita Ramadhani", "editor", "active"),
    ("Hendra Wijaya", "viewer", "active"),
    ("Indah Permata", "viewer", "invited"),
    ("Joko Susilo", "editor", "active"),
    ("Kartika Sari", "viewer", "active"),
    ("Lukman Hakim", "viewer", "active"),
];
