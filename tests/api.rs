//! End-to-end tests for the JSON API. Each `#[sqlx::test]` gets its own fresh
//! database (created from DATABASE_URL and dropped afterwards) with the
//! migrations applied, so tests never touch development data.

use std::sync::Arc;

use axum::{
    Router,
    body::Body,
    http::{Method, Request, StatusCode, header},
};
use http_body_util::BodyExt;
use rust_dashboard::{config::Config, router, seed, state::AppState};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

const ADMIN_EMAIL: &str = "admin@test.local";
const ADMIN_PASSWORD: &str = "admin-password";

struct TestApp {
    app: Router,
    pool: PgPool,
}

struct Reply {
    status: StatusCode,
    /// The full Set-Cookie header, attributes included.
    set_cookie: Option<String>,
    /// Only "name=value", ready to send back as a Cookie header.
    cookie: Option<String>,
    body: Value,
}

impl TestApp {
    /// App with one seeded admin and, when `demo` is true, the demo users.
    async fn new(pool: PgPool, demo: bool) -> Self {
        let config = Config {
            database_url: String::new(),
            host: "127.0.0.1".into(),
            port: 0,
            cookie_secure: false,
            session_ttl_hours: 1,
            admin_email: Some(ADMIN_EMAIL.into()),
            admin_password: Some(ADMIN_PASSWORD.into()),
            admin_name: "Test Admin".into(),
            seed_demo: demo,
        };
        let state = AppState { pool: pool.clone(), config: Arc::new(config) };
        seed::run(&state).await.expect("seed");
        Self { app: router(state), pool }
    }

    async fn send(&self, method: Method, uri: &str, cookie: Option<&str>, body: Option<Value>) -> Reply {
        let mut req = Request::builder().method(method).uri(uri);
        if let Some(cookie) = cookie {
            req = req.header(header::COOKIE, cookie);
        }
        let req = match body {
            Some(body) => req
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(body.to_string())),
            None => req.body(Body::empty()),
        }
        .unwrap();

        let res = self.app.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let set_cookie = res
            .headers()
            .get(header::SET_COOKIE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_owned);
        let cookie = set_cookie.as_deref().and_then(|v| v.split(';').next()).map(str::to_owned);
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
        Reply { status, set_cookie, cookie, body }
    }

    async fn login(&self, email: &str, password: &str) -> String {
        let reply = self
            .send(Method::POST, "/api/auth/login", None, Some(json!({ "email": email, "password": password })))
            .await;
        assert_eq!(reply.status, StatusCode::OK, "login failed: {}", reply.body);
        reply.cookie.expect("login sets a session cookie")
    }

    async fn login_admin(&self) -> String {
        self.login(ADMIN_EMAIL, ADMIN_PASSWORD).await
    }

    async fn create_user(&self, cookie: &str, email: &str, role: &str) -> Reply {
        let input = json!({
            "name": "Test User", "email": email, "password": "user-password",
            "role": role, "status": "active"
        });
        self.send(Method::POST, "/api/users", Some(cookie), Some(input)).await
    }
}

fn assert_envelope(reply: &Reply, success: bool) {
    assert_eq!(reply.body["success"], json!(success), "body: {}", reply.body);
    assert!(reply.body["message"].is_string(), "body: {}", reply.body);
}

// ── Auth ────────────────────────────────────────────────────────────────────

#[sqlx::test]
async fn health_needs_no_session(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let reply = app.send(Method::GET, "/api/health", None, None).await;
    assert_eq!(reply.status, StatusCode::OK);
}

#[sqlx::test]
async fn protected_routes_reject_missing_session(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    for uri in ["/api/auth/me", "/api/users", "/api/overview"] {
        let reply = app.send(Method::GET, uri, None, None).await;
        assert_eq!(reply.status, StatusCode::UNAUTHORIZED, "{uri}");
        assert_envelope(&reply, false);
    }
    let forged = app.send(Method::GET, "/api/auth/me", Some("session=not-a-real-token"), None).await;
    assert_eq!(forged.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn login_sets_http_only_cookie_and_me_returns_user(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let reply = app
        .send(Method::POST, "/api/auth/login", None, Some(json!({ "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD })))
        .await;
    assert_eq!(reply.status, StatusCode::OK);
    assert_envelope(&reply, true);
    assert!(reply.body["data"].get("password_hash").is_none(), "hash must never be sent");
    let set_cookie = reply.set_cookie.as_deref().unwrap();
    assert!(set_cookie.contains("HttpOnly"), "{set_cookie}");
    assert!(set_cookie.contains("SameSite=Lax"), "{set_cookie}");

    let cookie = reply.cookie.unwrap();
    let me = app.send(Method::GET, "/api/auth/me", Some(&cookie), None).await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.body["data"]["email"], ADMIN_EMAIL);
    assert_eq!(me.body["data"]["role"], "admin");
}

#[sqlx::test]
async fn login_email_is_case_insensitive(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    app.login(&ADMIN_EMAIL.to_uppercase(), ADMIN_PASSWORD).await;
}

#[sqlx::test]
async fn wrong_password_and_unknown_email_give_the_same_error(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let wrong = app
        .send(Method::POST, "/api/auth/login", None, Some(json!({ "email": ADMIN_EMAIL, "password": "nope-nope" })))
        .await;
    let unknown = app
        .send(Method::POST, "/api/auth/login", None, Some(json!({ "email": "ghost@test.local", "password": "nope-nope" })))
        .await;
    assert_eq!(wrong.status, unknown.status);
    assert_eq!(wrong.body["message"], unknown.body["message"]);
    assert!(wrong.cookie.is_none());
}

#[sqlx::test]
async fn logout_ends_the_session(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let reply = app.send(Method::POST, "/api/auth/logout", Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::OK);
    let me = app.send(Method::GET, "/api/auth/me", Some(&cookie), None).await;
    assert_eq!(me.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn suspended_user_cannot_log_in(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    // Seeded demo user with status "suspended".
    let reply = app
        .send(
            Method::POST,
            "/api/auth/login",
            None,
            Some(json!({ "email": "fajar.nugroho@example.com", "password": "demo-password" })),
        )
        .await;
    assert_eq!(reply.status, StatusCode::FORBIDDEN);
}

// ── Users ───────────────────────────────────────────────────────────────────

#[sqlx::test]
async fn admin_can_create_update_and_delete_a_user(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;

    let created = app.create_user(&cookie, "New.User@Test.local", "editor").await;
    assert_eq!(created.status, StatusCode::OK, "{}", created.body);
    assert_eq!(created.body["data"]["email"], "new.user@test.local", "email is stored lowercase");
    let id = created.body["data"]["id"].as_str().unwrap().to_owned();

    // Empty password on update keeps the old one.
    let update = json!({
        "name": "Renamed", "email": "new.user@test.local", "password": "",
        "role": "viewer", "status": "active"
    });
    let updated = app.send(Method::PUT, &format!("/api/users/{id}"), Some(&cookie), Some(update)).await;
    assert_eq!(updated.status, StatusCode::OK, "{}", updated.body);
    assert_eq!(updated.body["data"]["name"], "Renamed");
    assert_eq!(updated.body["data"]["role"], "viewer");
    app.login("new.user@test.local", "user-password").await;

    let fetched = app.send(Method::GET, &format!("/api/users/{id}"), Some(&cookie), None).await;
    assert_eq!(fetched.body["data"]["name"], "Renamed");

    let deleted = app.send(Method::DELETE, &format!("/api/users/{id}"), Some(&cookie), None).await;
    assert_eq!(deleted.status, StatusCode::OK);
    let gone = app.send(Method::GET, &format!("/api/users/{id}"), Some(&cookie), None).await;
    assert_eq!(gone.status, StatusCode::NOT_FOUND);
}

#[sqlx::test]
async fn duplicate_email_is_a_conflict(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let reply = app.create_user(&cookie, &ADMIN_EMAIL.to_uppercase(), "viewer").await;
    assert_eq!(reply.status, StatusCode::CONFLICT);
    assert_envelope(&reply, false);
}

#[sqlx::test]
async fn invalid_input_is_rejected(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let cases = [
        json!({ "name": "", "email": "a@test.local", "password": "long-enough", "role": "viewer", "status": "active" }),
        json!({ "name": "A", "email": "not-an-email", "password": "long-enough", "role": "viewer", "status": "active" }),
        json!({ "name": "A", "email": "a@test.local", "password": "short", "role": "viewer", "status": "active" }),
    ];
    for input in cases {
        let reply = app.send(Method::POST, "/api/users", Some(&cookie), Some(input.clone())).await;
        assert_eq!(reply.status, StatusCode::BAD_REQUEST, "{input}");
    }
}

#[sqlx::test]
async fn non_admin_can_read_but_not_write(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let admin = app.login_admin().await;
    app.create_user(&admin, "editor@test.local", "editor").await;
    let editor = app.login("editor@test.local", "user-password").await;

    let list = app.send(Method::GET, "/api/users", Some(&editor), None).await;
    assert_eq!(list.status, StatusCode::OK);

    let create = app.create_user(&editor, "other@test.local", "viewer").await;
    assert_eq!(create.status, StatusCode::FORBIDDEN);
}

#[sqlx::test]
async fn admin_cannot_delete_themselves(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let me = app.send(Method::GET, "/api/auth/me", Some(&cookie), None).await;
    let id = me.body["data"]["id"].as_str().unwrap();
    let reply = app.send(Method::DELETE, &format!("/api/users/{id}"), Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test]
async fn list_supports_search_filter_sort_and_paging(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;

    let all = app.send(Method::GET, "/api/users?per_page=5", Some(&cookie), None).await;
    assert_eq!(all.body["data"]["total"], 13);
    assert_eq!(all.body["data"]["items"].as_array().unwrap().len(), 5);

    let page3 = app.send(Method::GET, "/api/users?per_page=5&page=3", Some(&cookie), None).await;
    assert_eq!(page3.body["data"]["items"].as_array().unwrap().len(), 3);

    let editors = app.send(Method::GET, "/api/users?role=editor", Some(&cookie), None).await;
    let items = editors.body["data"]["items"].as_array().unwrap();
    assert_eq!(items.len(), 4);
    assert!(items.iter().all(|u| u["role"] == "editor"));

    let search = app.send(Method::GET, "/api/users?q=ayu", Some(&cookie), None).await;
    assert_eq!(search.body["data"]["total"], 1);
    assert_eq!(search.body["data"]["items"][0]["name"], "Ayu Lestari");

    // A LIKE wildcard in the query is matched literally.
    let wildcard = app.send(Method::GET, "/api/users?q=%25", Some(&cookie), None).await;
    assert_eq!(wildcard.body["data"]["total"], 0);

    let sorted = app.send(Method::GET, "/api/users?sort=name&dir=asc&per_page=2", Some(&cookie), None).await;
    assert_eq!(sorted.body["data"]["items"][0]["name"], "Ayu Lestari");
    assert_eq!(sorted.body["data"]["items"][1]["name"], "Budi Santoso");
}

#[sqlx::test]
async fn unknown_sort_column_is_not_used_in_sql(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let reply = app
        .send(Method::GET, "/api/users?sort=password_hash%3BDROP%20TABLE%20users", Some(&cookie), None)
        .await;
    assert!(
        reply.status == StatusCode::OK || reply.status == StatusCode::BAD_REQUEST,
        "status {}",
        reply.status
    );
    let still_there = app.send(Method::GET, "/api/users", Some(&cookie), None).await;
    assert_eq!(still_there.status, StatusCode::OK);
}

// ── Overview & static ───────────────────────────────────────────────────────

#[sqlx::test]
async fn overview_counts_users(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let reply = app.send(Method::GET, "/api/overview", Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    let data = &reply.body["data"];
    assert_eq!(data["totals"]["total_users"], 13);
    assert_eq!(data["signups"].as_array().unwrap().len(), 30);
    assert_eq!(data["recent_users"].as_array().unwrap().len(), 6);
}

#[sqlx::test]
async fn unknown_api_path_is_json_404_not_the_spa(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let reply = app.send(Method::GET, "/api/does-not-exist", None, None).await;
    assert_eq!(reply.status, StatusCode::NOT_FOUND);
}

// ── Commerce ────────────────────────────────────────────────────────────────

#[sqlx::test]
async fn commerce_overview_needs_a_session(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let reply = app.send(Method::GET, "/api/commerce/overview", None, None).await;
    assert_eq!(reply.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test]
async fn commerce_overview_summarises_the_demo_shop(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let reply = app.send(Method::GET, "/api/commerce/overview", Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    let data = &reply.body["data"];

    let totals = &data["totals"];
    assert!(totals["revenue_30d"].as_i64().unwrap() > 0);
    assert!(totals["orders_30d"].as_i64().unwrap() > 0);
    assert!(totals["avg_order_value_30d"].as_i64().unwrap() > 0);
    assert_eq!(totals["customers_total"], 20);

    assert_eq!(data["daily"].as_array().unwrap().len(), 30);

    let status_sum: i64 = data["statuses"].as_array().unwrap().iter().map(|s| s["count"].as_i64().unwrap()).sum();
    assert_eq!(status_sum, totals["orders_30d"].as_i64().unwrap());

    let low = data["low_stock"].as_array().unwrap();
    assert!(!low.is_empty() && low.len() <= 5);
    assert_eq!(low[0]["stock"], 0, "out-of-stock products come first");
    assert!(low.iter().all(|p| p["stock"].as_i64().unwrap() <= 10));

    let recent = data["recent_orders"].as_array().unwrap();
    assert_eq!(recent.len(), 8);
    let numbers: Vec<i64> = recent.iter().map(|o| o["number"].as_i64().unwrap()).collect();
    assert!(numbers.windows(2).all(|w| w[0] > w[1]), "newest order (highest number) first: {numbers:?}");

    assert!(data["top_products"].as_array().unwrap().len() <= 5);
}

#[sqlx::test]
async fn cancelled_orders_do_not_count_as_revenue(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let before = app.send(Method::GET, "/api/commerce/overview", Some(&cookie), None).await;

    sqlx::query(
        "INSERT INTO orders (id, customer_id, status, total)
         SELECT gen_random_uuid(), id, 'cancelled', 999999999 FROM customers LIMIT 1",
    )
    .execute(&app.pool)
    .await
    .unwrap();

    let after = app.send(Method::GET, "/api/commerce/overview", Some(&cookie), None).await;
    assert_eq!(after.body["data"]["totals"]["revenue_30d"], before.body["data"]["totals"]["revenue_30d"]);
    assert_eq!(
        after.body["data"]["totals"]["orders_30d"].as_i64().unwrap(),
        before.body["data"]["totals"]["orders_30d"].as_i64().unwrap() + 1,
        "cancelled orders still count as orders"
    );
}

#[sqlx::test]
async fn shop_is_empty_without_demo_seed(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let cookie = app.login_admin().await;
    let reply = app.send(Method::GET, "/api/commerce/overview", Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    assert_eq!(reply.body["data"]["totals"]["revenue_30d"], 0);
    assert_eq!(reply.body["data"]["daily"].as_array().unwrap().len(), 30);
}
