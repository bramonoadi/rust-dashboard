use axum::{
    Json,
    extract::{Path, Query, State},
};
use sqlx::{Postgres, QueryBuilder};
use uuid::Uuid;

use super::model::{ListQuery, OrderDetail, OrderItem, OrderRow, OrderStatus, UpdateStatusInput};
use crate::{
    auth::session::CurrentUser,
    error::{ApiResult, AppError, ok},
    roles::permissions::{ORDERS_UPDATE, ORDERS_VIEW},
    state::AppState,
    users::model::Page,
};

const MAX_PER_PAGE: i64 = 100;

/// Orders joined with their customer and item count; filters and order go after it.
const SELECT_ROWS: &str = "SELECT o.id, o.number, c.name AS customer_name, c.email AS customer_email,
        o.status, o.total, o.created_at,
        COALESCE((SELECT SUM(quantity) FROM order_items WHERE order_id = o.id), 0)::bigint AS items
     FROM orders o JOIN customers c ON c.id = o.customer_id";

fn push_filters(qb: &mut QueryBuilder<Postgres>, query: &ListQuery) {
    qb.push(" WHERE 1 = 1");
    if let Some(q) = query.q.as_deref().map(str::trim).filter(|q| !q.is_empty()) {
        let pattern = format!("%{}%", q.replace('%', "\\%").replace('_', "\\_"));
        qb.push(" AND (c.name ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR c.email ILIKE ")
            .push_bind(pattern);
        // "#1042" or "1042" also finds the order by number.
        if let Ok(number) = q.trim_start_matches('#').parse::<i64>() {
            qb.push(" OR o.number = ").push_bind(number);
        }
        qb.push(")");
    }
    if let Some(status) = query.status {
        qb.push(" AND o.status = ").push_bind(status);
    }
}

pub async fn list(
    State(state): State<AppState>,
    current: CurrentUser,
    Query(query): Query<ListQuery>,
) -> ApiResult<Page<OrderRow>> {
    current.require(ORDERS_VIEW)?;
    let per_page = query.per_page.unwrap_or(20).clamp(1, MAX_PER_PAGE);
    let page = query.page.unwrap_or(1).max(1);

    // Column names cannot be bound, so the sort is matched against a fixed list.
    let sort = match query.sort.as_deref() {
        Some("number") => "o.number",
        Some("customer") => "c.name",
        Some("status") => "o.status",
        Some("total") => "o.total",
        _ => "o.created_at",
    };
    let dir = if query.dir.as_deref() == Some("asc") { "ASC" } else { "DESC" };

    let mut count_qb =
        QueryBuilder::new("SELECT count(*) FROM orders o JOIN customers c ON c.id = o.customer_id");
    push_filters(&mut count_qb, &query);
    let total: i64 = count_qb.build_query_scalar().fetch_one(&state.pool).await?;

    let mut qb = QueryBuilder::new(SELECT_ROWS);
    push_filters(&mut qb, &query);
    qb.push(format!(" ORDER BY {sort} {dir}, o.number DESC LIMIT "))
        .push_bind(per_page)
        .push(" OFFSET ")
        .push_bind((page - 1) * per_page);
    let items: Vec<OrderRow> = qb.build_query_as().fetch_all(&state.pool).await?;

    Ok(ok(Page { items, total, page, per_page }))
}

pub async fn get(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
) -> ApiResult<OrderDetail> {
    current.require(ORDERS_VIEW)?;
    Ok(ok(detail(&state, id).await?))
}

pub async fn update_status(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Json(input): Json<UpdateStatusInput>,
) -> ApiResult<OrderDetail> {
    current.require(ORDERS_UPDATE)?;

    // Lock the row so two people cannot move the same order at once.
    let mut tx = state.pool.begin().await?;
    let current_status: OrderStatus = sqlx::query_scalar("SELECT status FROM orders WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or_else(not_found)?;

    if !current_status.can_move_to(input.status) {
        return Err(AppError::Conflict(format!(
            "An order that is {} cannot be marked {}",
            label(current_status),
            label(input.status)
        )));
    }

    sqlx::query("UPDATE orders SET status = $2 WHERE id = $1")
        .bind(id)
        .bind(input.status)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(ok(detail(&state, id).await?))
}

async fn detail(state: &AppState, id: Uuid) -> Result<OrderDetail, AppError> {
    let mut qb = QueryBuilder::new(SELECT_ROWS);
    qb.push(" WHERE o.id = ").push_bind(id);
    let order: OrderRow = qb
        .build_query_as()
        .fetch_optional(&state.pool)
        .await?
        .ok_or_else(not_found)?;

    let customer_city: Option<String> =
        sqlx::query_scalar("SELECT c.city FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = $1")
            .bind(id)
            .fetch_one(&state.pool)
            .await?;

    let line_items = sqlx::query_as::<_, OrderItem>(
        "SELECT p.id AS product_id, p.name, p.sku, oi.quantity, oi.unit_price,
                (oi.quantity * oi.unit_price)::bigint AS subtotal
         FROM order_items oi JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = $1
         ORDER BY p.name",
    )
    .bind(id)
    .fetch_all(&state.pool)
    .await?;

    Ok(OrderDetail { next_statuses: order.status.next(), order, customer_city, line_items })
}

fn not_found() -> AppError {
    AppError::NotFound("Order not found".into())
}

fn label(status: OrderStatus) -> &'static str {
    match status {
        OrderStatus::Pending => "pending",
        OrderStatus::Processing => "processing",
        OrderStatus::Shipped => "shipped",
        OrderStatus::Delivered => "delivered",
        OrderStatus::Cancelled => "cancelled",
    }
}
