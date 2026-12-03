//! E-commerce summary for the Home dashboard. Amounts are in minor units
//! (cents / sen); revenue never counts cancelled orders.

use axum::extract::State;
use chrono::{DateTime, NaiveDate, Utc};
use serde::Serialize;
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::session::CurrentUser,
    error::{ApiResult, ok},
    state::AppState,
};

#[derive(Serialize, FromRow)]
pub struct Totals {
    pub revenue_30d: i64,
    pub revenue_prev_30d: i64,
    pub orders_30d: i64,
    pub orders_prev_30d: i64,
    pub avg_order_value_30d: i64,
    pub customers_total: i64,
    pub new_customers_30d: i64,
}

#[derive(Serialize, FromRow)]
pub struct DailyRevenue {
    pub day: NaiveDate,
    pub revenue: i64,
    pub orders: i64,
}

#[derive(Serialize, FromRow)]
pub struct StatusCount {
    pub status: String,
    pub count: i64,
}

#[derive(Serialize, FromRow)]
pub struct LowStockProduct {
    pub id: Uuid,
    pub name: String,
    pub sku: String,
    pub stock: i32,
}

#[derive(Serialize, FromRow)]
pub struct TopProduct {
    pub id: Uuid,
    pub name: String,
    pub quantity: i64,
    pub revenue: i64,
}

#[derive(Serialize, FromRow)]
pub struct RecentOrder {
    pub id: Uuid,
    pub number: i64,
    pub customer_name: String,
    pub customer_email: String,
    pub status: String,
    pub items: i64,
    pub total: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize)]
pub struct CommerceOverview {
    pub totals: Totals,
    pub daily: Vec<DailyRevenue>,
    pub statuses: Vec<StatusCount>,
    pub low_stock: Vec<LowStockProduct>,
    pub top_products: Vec<TopProduct>,
    pub recent_orders: Vec<RecentOrder>,
}

/// Products at or below this stock level are listed as low stock.
const LOW_STOCK_LEVEL: i32 = 10;

pub async fn overview(State(state): State<AppState>, _user: CurrentUser) -> ApiResult<CommerceOverview> {
    let totals = sqlx::query_as::<_, Totals>(
        "SELECT
            COALESCE(SUM(total) FILTER (WHERE created_at > now() - interval '30 days'
                                         AND status <> 'cancelled'), 0)::bigint AS revenue_30d,
            COALESCE(SUM(total) FILTER (WHERE created_at <= now() - interval '30 days'
                                         AND created_at > now() - interval '60 days'
                                         AND status <> 'cancelled'), 0)::bigint AS revenue_prev_30d,
            count(*) FILTER (WHERE created_at > now() - interval '30 days') AS orders_30d,
            count(*) FILTER (WHERE created_at <= now() - interval '30 days'
                              AND created_at > now() - interval '60 days') AS orders_prev_30d,
            COALESCE(round(AVG(total) FILTER (WHERE created_at > now() - interval '30 days'
                                               AND status <> 'cancelled')), 0)::bigint AS avg_order_value_30d,
            (SELECT count(*) FROM customers) AS customers_total,
            (SELECT count(*) FROM customers WHERE created_at > now() - interval '30 days') AS new_customers_30d
         FROM orders",
    )
    .fetch_one(&state.pool)
    .await?;

    let daily = sqlx::query_as::<_, DailyRevenue>(
        "SELECT d::date AS day,
                COALESCE(SUM(o.total), 0)::bigint AS revenue,
                count(o.id) AS orders
         FROM generate_series(current_date - 29, current_date, interval '1 day') AS d
         LEFT JOIN orders o ON o.created_at::date = d::date AND o.status <> 'cancelled'
         GROUP BY d ORDER BY d",
    )
    .fetch_all(&state.pool)
    .await?;

    let statuses = sqlx::query_as::<_, StatusCount>(
        "SELECT status, count(*) AS count FROM orders
         WHERE created_at > now() - interval '30 days'
         GROUP BY status",
    )
    .fetch_all(&state.pool)
    .await?;

    let low_stock = sqlx::query_as::<_, LowStockProduct>(
        "SELECT id, name, sku, stock FROM products WHERE stock <= $1 ORDER BY stock, name LIMIT 5",
    )
    .bind(LOW_STOCK_LEVEL)
    .fetch_all(&state.pool)
    .await?;

    let top_products = sqlx::query_as::<_, TopProduct>(
        "SELECT p.id, p.name,
                SUM(oi.quantity)::bigint AS quantity,
                SUM(oi.quantity * oi.unit_price)::bigint AS revenue
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN products p ON p.id = oi.product_id
         WHERE o.created_at > now() - interval '30 days' AND o.status <> 'cancelled'
         GROUP BY p.id, p.name
         ORDER BY revenue DESC
         LIMIT 5",
    )
    .fetch_all(&state.pool)
    .await?;

    let recent_orders = sqlx::query_as::<_, RecentOrder>(
        "SELECT o.id, o.number, c.name AS customer_name, c.email AS customer_email, o.status,
                COALESCE((SELECT SUM(quantity) FROM order_items WHERE order_id = o.id), 0)::bigint AS items,
                o.total, o.created_at
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         ORDER BY o.created_at DESC
         LIMIT 8",
    )
    .fetch_all(&state.pool)
    .await?;

    Ok(ok(CommerceOverview { totals, daily, statuses, low_stock, top_products, recent_orders }))
}
