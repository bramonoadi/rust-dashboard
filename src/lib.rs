//! Library half of the server: modules and the router, so `main.rs` and the
//! integration tests in `tests/` build the app the same way.

pub mod auth;
pub mod commerce;
pub mod config;
pub mod error;
pub mod orders;
pub mod overview;
pub mod products;
pub mod roles;
pub mod seed;
pub mod state;
pub mod static_files;
pub mod users;

use std::time::Duration;

use axum::{
    Router,
    routing::{get, patch, post},
};
use tower_http::trace::TraceLayer;

use crate::state::AppState;

/// All routes: the JSON API under `/api`, everything else served from the embedded SPA.
pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/auth/login", post(auth::handlers::login))
        .route("/auth/logout", post(auth::handlers::logout))
        .route("/auth/me", get(auth::handlers::me))
        .route("/overview", get(overview::overview))
        .route("/commerce/overview", get(commerce::overview))
        .route("/users", get(users::handlers::list).post(users::handlers::create))
        .route(
            "/users/{id}",
            get(users::handlers::get)
                .put(users::handlers::update)
                .delete(users::handlers::delete),
        )
        .route("/users/{id}/role", patch(users::handlers::change_role))
        .route("/permissions", get(roles::handlers::catalogue))
        .route("/roles", get(roles::handlers::list).post(roles::handlers::create))
        .route(
            "/roles/{id}",
            get(roles::handlers::get)
                .put(roles::handlers::update)
                .delete(roles::handlers::delete),
        )
        .route("/orders", get(orders::handlers::list))
        .route("/orders/{id}", get(orders::handlers::get))
        .route("/orders/{id}/status", patch(orders::handlers::update_status))
        .route("/products", get(products::handlers::list).post(products::handlers::create))
        .route(
            "/products/{id}",
            get(products::handlers::get)
                .put(products::handlers::update)
                .delete(products::handlers::delete),
        )
        .route("/health", get(|| async { "ok" }));

    Router::new()
        .nest("/api", api)
        .fallback(static_files::serve)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

/// Removes expired sessions once an hour.
pub fn spawn_session_cleanup(state: AppState) {
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(60 * 60));
        loop {
            tick.tick().await;
            match auth::session::purge_expired(&state).await {
                Ok(n) if n > 0 => tracing::info!(removed = n, "purged expired sessions"),
                Ok(_) => {}
                Err(err) => tracing::warn!(error = %err, "session cleanup failed"),
            }
        }
    });
}
