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

// ── Orders ──────────────────────────────────────────────────────────────────

/// Id of the newest order with the given status, straight from the database.
async fn order_with_status(app: &TestApp, status: &str) -> String {
    let id: uuid::Uuid =
        sqlx::query_scalar("SELECT id FROM orders WHERE status = $1 ORDER BY created_at DESC LIMIT 1")
            .bind(status)
            .fetch_one(&app.pool)
            .await
            .unwrap();
    id.to_string()
}

#[sqlx::test]
async fn orders_list_filters_searches_and_pages(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;

    let all = app.send(Method::GET, "/api/orders?per_page=10", Some(&cookie), None).await;
    assert_eq!(all.status, StatusCode::OK, "{}", all.body);
    let total = all.body["data"]["total"].as_i64().unwrap();
    assert!(total > 200);
    let items = all.body["data"]["items"].as_array().unwrap();
    assert_eq!(items.len(), 10);
    assert!(items[0]["customer_name"].is_string() && items[0]["items"].as_i64().unwrap() >= 1);

    let delivered = app.send(Method::GET, "/api/orders?status=delivered", Some(&cookie), None).await;
    let rows = delivered.body["data"]["items"].as_array().unwrap();
    assert!(!rows.is_empty() && rows.iter().all(|o| o["status"] == "delivered"));

    let number = items[3]["number"].as_i64().unwrap();
    let by_number = app.send(Method::GET, &format!("/api/orders?q=%23{number}"), Some(&cookie), None).await;
    assert_eq!(by_number.body["data"]["total"], 1);
    assert_eq!(by_number.body["data"]["items"][0]["number"], number);

    let by_customer = app.send(Method::GET, "/api/orders?q=rina", Some(&cookie), None).await;
    let rows = by_customer.body["data"]["items"].as_array().unwrap();
    assert!(!rows.is_empty() && rows.iter().all(|o| o["customer_name"] == "Rina Kusuma"));

    let by_total = app.send(Method::GET, "/api/orders?sort=total&dir=desc&per_page=5", Some(&cookie), None).await;
    let totals: Vec<i64> = by_total.body["data"]["items"].as_array().unwrap().iter().map(|o| o["total"].as_i64().unwrap()).collect();
    assert!(totals.windows(2).all(|w| w[0] >= w[1]), "{totals:?}");

    let bad_status = app.send(Method::GET, "/api/orders?status=lost", Some(&cookie), None).await;
    assert_eq!(bad_status.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test]
async fn order_detail_lists_items_that_add_up_to_the_total(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let id = order_with_status(&app, "pending").await;

    let reply = app.send(Method::GET, &format!("/api/orders/{id}"), Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::OK, "{}", reply.body);
    let data = &reply.body["data"];
    let lines = data["line_items"].as_array().unwrap();
    assert!(!lines.is_empty());
    let sum: i64 = lines.iter().map(|l| l["subtotal"].as_i64().unwrap()).sum();
    assert_eq!(sum, data["total"].as_i64().unwrap());
    assert_eq!(data["next_statuses"], json!(["processing", "cancelled"]));

    let missing = app
        .send(Method::GET, &format!("/api/orders/{}", uuid::Uuid::new_v4()), Some(&cookie), None)
        .await;
    assert_eq!(missing.status, StatusCode::NOT_FOUND);
}

#[sqlx::test]
async fn order_status_moves_forward_only(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let id = order_with_status(&app, "pending").await;
    let uri = format!("/api/orders/{id}/status");

    let skip = app.send(Method::PATCH, &uri, Some(&cookie), Some(json!({ "status": "delivered" }))).await;
    assert_eq!(skip.status, StatusCode::CONFLICT, "pending cannot jump to delivered");

    for (status, next) in [("processing", json!(["shipped", "cancelled"])), ("shipped", json!(["delivered"])), ("delivered", json!([]))] {
        let reply = app.send(Method::PATCH, &uri, Some(&cookie), Some(json!({ "status": status }))).await;
        assert_eq!(reply.status, StatusCode::OK, "{status}: {}", reply.body);
        assert_eq!(reply.body["data"]["status"], status);
        assert_eq!(reply.body["data"]["next_statuses"], next);
    }

    let back = app.send(Method::PATCH, &uri, Some(&cookie), Some(json!({ "status": "cancelled" }))).await;
    assert_eq!(back.status, StatusCode::CONFLICT, "delivered is final");
}

#[sqlx::test]
async fn editors_can_update_orders_but_viewers_cannot(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let admin = app.login_admin().await;
    app.create_user(&admin, "editor@test.local", "editor").await;
    app.create_user(&admin, "viewer@test.local", "viewer").await;
    let editor = app.login("editor@test.local", "user-password").await;
    let viewer = app.login("viewer@test.local", "user-password").await;
    let id = order_with_status(&app, "pending").await;
    let uri = format!("/api/orders/{id}/status");

    let read = app.send(Method::GET, "/api/orders", Some(&viewer), None).await;
    assert_eq!(read.status, StatusCode::OK);
    let denied = app.send(Method::PATCH, &uri, Some(&viewer), Some(json!({ "status": "processing" }))).await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    let allowed = app.send(Method::PATCH, &uri, Some(&editor), Some(json!({ "status": "processing" }))).await;
    assert_eq!(allowed.status, StatusCode::OK, "{}", allowed.body);
}

// ── Products ────────────────────────────────────────────────────────────────

fn product(name: &str, sku: &str, price: i64, stock: i32) -> Value {
    json!({ "name": name, "sku": sku, "price": price, "stock": stock })
}

#[sqlx::test]
async fn products_list_filters_by_stock_and_sorts(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;

    let all = app.send(Method::GET, "/api/products", Some(&cookie), None).await;
    assert_eq!(all.status, StatusCode::OK, "{}", all.body);
    assert_eq!(all.body["data"]["total"], 12);
    let names: Vec<&str> = all.body["data"]["items"].as_array().unwrap().iter().map(|p| p["name"].as_str().unwrap()).collect();
    assert!(names.windows(2).all(|w| w[0] <= w[1]), "names A→Z by default: {names:?}");
    assert!(all.body["data"]["items"].as_array().unwrap().iter().any(|p| p["sold_30d"].as_i64().unwrap() > 0));

    let out = app.send(Method::GET, "/api/products?stock=out", Some(&cookie), None).await;
    assert_eq!(out.body["data"]["items"][0]["name"], "Sandal Kulit");
    assert_eq!(out.body["data"]["total"], 1);

    let low = app.send(Method::GET, "/api/products?stock=low", Some(&cookie), None).await;
    assert!(low.body["data"]["items"].as_array().unwrap().iter().all(|p| {
        let s = p["stock"].as_i64().unwrap();
        s > 0 && s <= 10
    }));

    let sku = app.send(Method::GET, "/api/products?q=acc-", Some(&cookie), None).await;
    assert_eq!(sku.body["data"]["total"], 4);

    let by_price = app.send(Method::GET, "/api/products?sort=price", Some(&cookie), None).await;
    assert_eq!(by_price.body["data"]["items"][0]["name"], "Jam Tangan", "most expensive first");

    let by_sold = app.send(Method::GET, "/api/products?sort=sold_30d", Some(&cookie), None).await;
    let sold: Vec<i64> = by_sold.body["data"]["items"].as_array().unwrap().iter().map(|p| p["sold_30d"].as_i64().unwrap()).collect();
    assert!(sold.windows(2).all(|w| w[0] >= w[1]), "{sold:?}");
}

#[sqlx::test]
async fn product_create_update_and_delete(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;

    let created = app
        .send(Method::POST, "/api/products", Some(&cookie), Some(product("  Syal Rajut ", "acc-009", 15_000_000, 7)))
        .await;
    assert_eq!(created.status, StatusCode::OK, "{}", created.body);
    assert_eq!(created.body["data"]["name"], "Syal Rajut");
    assert_eq!(created.body["data"]["sku"], "ACC-009", "SKU is upper-cased");
    assert_eq!(created.body["data"]["sold_30d"], 0);
    let id = created.body["data"]["id"].as_str().unwrap().to_owned();

    let updated = app
        .send(Method::PUT, &format!("/api/products/{id}"), Some(&cookie), Some(product("Syal Rajut", "ACC-009", 17_500_000, 0)))
        .await;
    assert_eq!(updated.status, StatusCode::OK, "{}", updated.body);
    assert_eq!(updated.body["data"]["price"], 17_500_000);
    assert_eq!(updated.body["data"]["stock"], 0);

    let deleted = app.send(Method::DELETE, &format!("/api/products/{id}"), Some(&cookie), None).await;
    assert_eq!(deleted.status, StatusCode::OK);
    let gone = app.send(Method::GET, &format!("/api/products/{id}"), Some(&cookie), None).await;
    assert_eq!(gone.status, StatusCode::NOT_FOUND);
}

#[sqlx::test]
async fn product_validation_and_unique_sku(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;

    for input in [
        product("", "X-1", 100, 1),
        product("Name", "has space", 100, 1),
        product("Name", "X-1", -1, 1),
        product("Name", "X-1", 100, -5),
    ] {
        let reply = app.send(Method::POST, "/api/products", Some(&cookie), Some(input.clone())).await;
        assert_eq!(reply.status, StatusCode::BAD_REQUEST, "{input}");
    }

    let duplicate = app.send(Method::POST, "/api/products", Some(&cookie), Some(product("Copy", "app-001", 100, 1))).await;
    assert_eq!(duplicate.status, StatusCode::CONFLICT, "SKU match ignores case");
}

#[sqlx::test]
async fn ordered_products_cannot_be_deleted(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let cookie = app.login_admin().await;
    let id: uuid::Uuid = sqlx::query_scalar("SELECT product_id FROM order_items LIMIT 1")
        .fetch_one(&app.pool)
        .await
        .unwrap();
    let reply = app.send(Method::DELETE, &format!("/api/products/{id}"), Some(&cookie), None).await;
    assert_eq!(reply.status, StatusCode::CONFLICT);
    assert_envelope(&reply, false);
}

#[sqlx::test]
async fn editors_edit_products_but_only_admins_delete(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let admin = app.login_admin().await;
    app.create_user(&admin, "editor@test.local", "editor").await;
    app.create_user(&admin, "viewer@test.local", "viewer").await;
    let editor = app.login("editor@test.local", "user-password").await;
    let viewer = app.login("viewer@test.local", "user-password").await;

    let denied = app.send(Method::POST, "/api/products", Some(&viewer), Some(product("V", "V-1", 100, 1))).await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);

    let made = app.send(Method::POST, "/api/products", Some(&editor), Some(product("E", "E-1", 100, 1))).await;
    assert_eq!(made.status, StatusCode::OK, "{}", made.body);
    let id = made.body["data"]["id"].as_str().unwrap();

    let editor_delete = app.send(Method::DELETE, &format!("/api/products/{id}"), Some(&editor), None).await;
    assert_eq!(editor_delete.status, StatusCode::FORBIDDEN);
}

// ---------- roles & permissions

fn role(name: &str, permissions: &[&str]) -> Value {
    json!({ "name": name, "description": "Test role", "color": "violet", "permissions": permissions })
}

#[sqlx::test]
async fn me_lists_the_permissions_of_the_role(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let admin = app.login_admin().await;
    let me = app.send(Method::GET, "/api/auth/me", Some(&admin), None).await;
    assert!(me.body["data"]["permissions"].as_array().unwrap().iter().any(|p| p == "roles.manage"));

    app.create_user(&admin, "viewer@test.local", "viewer").await;
    let viewer = app.login("viewer@test.local", "user-password").await;
    let me = app.send(Method::GET, "/api/auth/me", Some(&viewer), None).await;
    let perms = me.body["data"]["permissions"].as_array().unwrap();
    assert!(perms.iter().any(|p| p == "orders.view"));
    assert!(!perms.iter().any(|p| p == "orders.update"));
}

#[sqlx::test]
async fn roles_list_has_builtins_with_user_counts_and_the_catalogue(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let admin = app.login_admin().await;
    let roles = app.send(Method::GET, "/api/roles", Some(&admin), None).await;
    assert_envelope(&roles, true);
    let items = roles.body["data"].as_array().unwrap();
    let keys: Vec<&str> = items.iter().map(|r| r["key"].as_str().unwrap()).collect();
    assert_eq!(&keys[..3], ["admin", "editor", "viewer"]);
    assert!(items[0]["user_count"].as_i64().unwrap() >= 1);
    assert_eq!(items[0]["is_system"], true);

    let catalogue = app.send(Method::GET, "/api/permissions", Some(&admin), None).await;
    let modules: Vec<&str> =
        catalogue.body["data"].as_array().unwrap().iter().map(|g| g["module"].as_str().unwrap()).collect();
    assert_eq!(modules, ["dashboard", "orders", "products", "users", "roles"]);
}

#[sqlx::test]
async fn custom_role_grants_exactly_its_permissions(pool: PgPool) {
    let app = TestApp::new(pool, true).await;
    let admin = app.login_admin().await;
    let created = app
        .send(Method::POST, "/api/roles", Some(&admin), Some(role("Support Lead", &["orders.view", "orders.update"])))
        .await;
    assert_eq!(created.status, StatusCode::OK, "{}", created.body);
    assert_eq!(created.body["data"]["key"], "support-lead");

    app.create_user(&admin, "support@test.local", "support-lead").await;
    let support = app.login("support@test.local", "user-password").await;
    assert_eq!(app.send(Method::GET, "/api/orders", Some(&support), None).await.status, StatusCode::OK);
    assert_eq!(app.send(Method::GET, "/api/products", Some(&support), None).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.send(Method::GET, "/api/commerce/overview", Some(&support), None).await.status, StatusCode::FORBIDDEN);

    // Granting products.view takes effect on the next request.
    let id = created.body["data"]["id"].as_str().unwrap();
    let updated = app
        .send(
            Method::PUT,
            &format!("/api/roles/{id}"),
            Some(&admin),
            Some(role("Support Lead", &["orders.view", "orders.update", "products.view"])),
        )
        .await;
    assert_eq!(updated.status, StatusCode::OK);
    assert_eq!(app.send(Method::GET, "/api/products", Some(&support), None).await.status, StatusCode::OK);
}

#[sqlx::test]
async fn role_validation_and_unique_names(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let admin = app.login_admin().await;
    let bad_perm = app.send(Method::POST, "/api/roles", Some(&admin), Some(role("X", &["orders.fly"]))).await;
    assert_eq!(bad_perm.status, StatusCode::BAD_REQUEST);
    let bad_color = json!({ "name": "X", "color": "pink", "permissions": [] });
    assert_eq!(app.send(Method::POST, "/api/roles", Some(&admin), Some(bad_color)).await.status, StatusCode::BAD_REQUEST);
    let taken = app.send(Method::POST, "/api/roles", Some(&admin), Some(role("editor", &[]))).await;
    assert_eq!(taken.status, StatusCode::CONFLICT);
}

#[sqlx::test]
async fn admin_role_keeps_every_permission_and_builtins_cannot_be_deleted(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let admin = app.login_admin().await;
    let roles = app.send(Method::GET, "/api/roles", Some(&admin), None).await;
    let admin_id = roles.body["data"][0]["id"].as_str().unwrap().to_owned();

    let updated = app
        .send(Method::PUT, &format!("/api/roles/{admin_id}"), Some(&admin), Some(role("Admin", &["orders.view"])))
        .await;
    assert_eq!(updated.body["data"]["permissions"].as_array().unwrap().len(), 13);

    let deleted = app.send(Method::DELETE, &format!("/api/roles/{admin_id}"), Some(&admin), None).await;
    assert_eq!(deleted.status, StatusCode::BAD_REQUEST);
}

#[sqlx::test]
async fn deleting_a_role_in_use_needs_a_role_to_move_users_to(pool: PgPool) {
    let app = TestApp::new(pool.clone(), false).await;
    let admin = app.login_admin().await;
    let created = app.send(Method::POST, "/api/roles", Some(&admin), Some(role("Temp", &["orders.view"]))).await;
    let id = created.body["data"]["id"].as_str().unwrap().to_owned();
    app.create_user(&admin, "temp@test.local", "temp").await;

    let refused = app.send(Method::DELETE, &format!("/api/roles/{id}"), Some(&admin), None).await;
    assert_eq!(refused.status, StatusCode::CONFLICT);

    let moved = app.send(Method::DELETE, &format!("/api/roles/{id}?reassign_to=viewer"), Some(&admin), None).await;
    assert_eq!(moved.status, StatusCode::OK, "{}", moved.body);
    let role_now: String = sqlx::query_scalar("SELECT role FROM users WHERE email = 'temp@test.local'")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(role_now, "viewer");
}

#[sqlx::test]
async fn role_changes_need_permission_and_not_on_yourself(pool: PgPool) {
    let app = TestApp::new(pool, false).await;
    let admin = app.login_admin().await;
    let viewer_id = app.create_user(&admin, "v@test.local", "viewer").await.body["data"]["id"]
        .as_str()
        .unwrap()
        .to_owned();
    app.create_user(&admin, "e@test.local", "editor").await;

    let changed = app
        .send(Method::PATCH, &format!("/api/users/{viewer_id}/role"), Some(&admin), Some(json!({ "role": "editor" })))
        .await;
    assert_eq!(changed.body["data"]["role"], "editor");
    let unknown = app
        .send(Method::PATCH, &format!("/api/users/{viewer_id}/role"), Some(&admin), Some(json!({ "role": "ghost" })))
        .await;
    assert_eq!(unknown.status, StatusCode::BAD_REQUEST);

    let editor = app.login("e@test.local", "user-password").await;
    let forbidden = app
        .send(Method::PATCH, &format!("/api/users/{viewer_id}/role"), Some(&editor), Some(json!({ "role": "admin" })))
        .await;
    assert_eq!(forbidden.status, StatusCode::FORBIDDEN);
    assert_eq!(app.send(Method::POST, "/api/roles", Some(&editor), Some(role("Nope", &[]))).await.status, StatusCode::FORBIDDEN);

    let me = app.send(Method::GET, "/api/auth/me", Some(&admin), None).await;
    let admin_id = me.body["data"]["id"].as_str().unwrap();
    let self_change = app
        .send(Method::PATCH, &format!("/api/users/{admin_id}/role"), Some(&admin), Some(json!({ "role": "viewer" })))
        .await;
    assert_eq!(self_change.status, StatusCode::BAD_REQUEST);
}
