use axum::{
    Json,
    extract::{Path, Query, State},
};
use sqlx::{Postgres, QueryBuilder};
use uuid::Uuid;

use super::model::{LOW_STOCK_LEVEL, ListQuery, ProductInput, ProductRow, StockLevel};
use crate::{
    auth::session::CurrentUser,
    error::{ApiResult, AppError, ok, ok_message},
    roles::permissions::{PRODUCTS_CREATE, PRODUCTS_DELETE, PRODUCTS_UPDATE, PRODUCTS_VIEW},
    state::AppState,
    users::model::Page,
};

const MAX_PER_PAGE: i64 = 100;
const MAX_STOCK: i32 = 1_000_000;
/// 100 billion in major units; keeps totals far from i64 overflow.
const MAX_PRICE: i64 = 100_000_000_000 * 100;

/// Products with units sold in the last 30 days; filters and order go after it.
const SELECT_ROWS: &str = "SELECT p.id, p.name, p.sku, p.price, p.stock, p.created_at,
        COALESCE((SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON o.id = oi.order_id
                  WHERE oi.product_id = p.id AND o.status <> 'cancelled'
                    AND o.created_at > now() - interval '30 days'), 0)::bigint AS sold_30d
     FROM products p";

fn push_filters(qb: &mut QueryBuilder<Postgres>, query: &ListQuery) {
    qb.push(" WHERE 1 = 1");
    if let Some(q) = query.q.as_deref().map(str::trim).filter(|q| !q.is_empty()) {
        let pattern = format!("%{}%", q.replace('%', "\\%").replace('_', "\\_"));
        qb.push(" AND (p.name ILIKE ")
            .push_bind(pattern.clone())
            .push(" OR p.sku ILIKE ")
            .push_bind(pattern)
            .push(")");
    }
    match query.stock {
        Some(StockLevel::Out) => {
            qb.push(" AND p.stock = 0");
        }
        Some(StockLevel::Low) => {
            qb.push(" AND p.stock > 0 AND p.stock <= ").push_bind(LOW_STOCK_LEVEL);
        }
        Some(StockLevel::In) => {
            qb.push(" AND p.stock > ").push_bind(LOW_STOCK_LEVEL);
        }
        None => {}
    }
}

pub async fn list(
    State(state): State<AppState>,
    current: CurrentUser,
    Query(query): Query<ListQuery>,
) -> ApiResult<Page<ProductRow>> {
    current.require(PRODUCTS_VIEW)?;
    let per_page = query.per_page.unwrap_or(20).clamp(1, MAX_PER_PAGE);
    let page = query.page.unwrap_or(1).max(1);

    // Column names cannot be bound, so the sort is matched against a fixed list.
    let sort = match query.sort.as_deref() {
        Some("sku") => "sku",
        Some("price") => "price",
        Some("stock") => "stock",
        Some("sold_30d") => "sold_30d",
        Some("created_at") => "created_at",
        _ => "name",
    };
    let dir = match query.dir.as_deref() {
        Some("desc") => "DESC",
        Some("asc") => "ASC",
        // Names read A→Z by default; numbers and dates newest/largest first.
        _ if sort == "name" || sort == "sku" => "ASC",
        _ => "DESC",
    };

    let mut count_qb = QueryBuilder::new("SELECT count(*) FROM products p");
    push_filters(&mut count_qb, &query);
    let total: i64 = count_qb.build_query_scalar().fetch_one(&state.pool).await?;

    // Wrapped so ORDER BY can use the computed sold_30d column.
    let mut qb = QueryBuilder::new(format!("SELECT * FROM ({SELECT_ROWS}"));
    push_filters(&mut qb, &query);
    qb.push(format!(") t ORDER BY {sort} {dir}, name ASC, id ASC LIMIT "))
        .push_bind(per_page)
        .push(" OFFSET ")
        .push_bind((page - 1) * per_page);
    let items: Vec<ProductRow> = qb.build_query_as().fetch_all(&state.pool).await?;

    Ok(ok(Page { items, total, page, per_page }))
}

pub async fn get(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
) -> ApiResult<ProductRow> {
    current.require(PRODUCTS_VIEW)?;
    Ok(ok(find(&state, id).await?))
}

pub async fn create(
    State(state): State<AppState>,
    current: CurrentUser,
    Json(input): Json<ProductInput>,
) -> ApiResult<ProductRow> {
    current.require(PRODUCTS_CREATE)?;
    let input = validate(input)?;
    ensure_sku_free(&state, &input.sku, None).await?;

    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO products (id, name, sku, price, stock) VALUES ($1, $2, $3, $4, $5)")
        .bind(id)
        .bind(&input.name)
        .bind(&input.sku)
        .bind(input.price)
        .bind(input.stock)
        .execute(&state.pool)
        .await?;
    Ok(ok(find(&state, id).await?))
}

pub async fn update(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
    Json(input): Json<ProductInput>,
) -> ApiResult<ProductRow> {
    current.require(PRODUCTS_UPDATE)?;
    let input = validate(input)?;
    ensure_sku_free(&state, &input.sku, Some(id)).await?;

    // Past orders keep their own unit_price, so changing the price never rewrites history.
    let result = sqlx::query("UPDATE products SET name = $2, sku = $3, price = $4, stock = $5 WHERE id = $1")
        .bind(id)
        .bind(&input.name)
        .bind(&input.sku)
        .bind(input.price)
        .bind(input.stock)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(not_found());
    }
    Ok(ok(find(&state, id).await?))
}

pub async fn delete(
    State(state): State<AppState>,
    current: CurrentUser,
    Path(id): Path<Uuid>,
) -> ApiResult<()> {
    current.require(PRODUCTS_DELETE)?;
    let ordered: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM order_items WHERE product_id = $1)")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    if ordered {
        return Err(AppError::Conflict(
            "This product appears in orders and cannot be deleted. Set its stock to 0 instead.".into(),
        ));
    }
    let result = sqlx::query("DELETE FROM products WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(not_found());
    }
    Ok(ok_message("Product deleted"))
}

async fn find(state: &AppState, id: Uuid) -> Result<ProductRow, AppError> {
    let mut qb = QueryBuilder::new(SELECT_ROWS);
    qb.push(" WHERE p.id = ").push_bind(id);
    qb.build_query_as()
        .fetch_optional(&state.pool)
        .await?
        .ok_or_else(not_found)
}

/// Trims the text fields, upper-cases the SKU and checks every limit.
fn validate(input: ProductInput) -> Result<ProductInput, AppError> {
    let name = input.name.trim().to_owned();
    let sku = input.sku.trim().to_uppercase();
    if name.is_empty() || name.chars().count() > 120 {
        return Err(AppError::BadRequest("Name must be 1–120 characters".into()));
    }
    let sku_ok = !sku.is_empty()
        && sku.len() <= 40
        && sku.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !sku_ok {
        return Err(AppError::BadRequest(
            "SKU must be 1–40 letters, numbers, dashes or underscores".into(),
        ));
    }
    if !(0..=MAX_PRICE).contains(&input.price) {
        return Err(AppError::BadRequest("Price must be zero or more".into()));
    }
    if !(0..=MAX_STOCK).contains(&input.stock) {
        return Err(AppError::BadRequest(format!("Stock must be between 0 and {MAX_STOCK}")));
    }
    Ok(ProductInput { name, sku, price: input.price, stock: input.stock })
}

async fn ensure_sku_free(state: &AppState, sku: &str, except: Option<Uuid>) -> Result<(), AppError> {
    let taken: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM products WHERE upper(sku) = $1 AND ($2::uuid IS NULL OR id <> $2))",
    )
    .bind(sku)
    .bind(except)
    .fetch_one(&state.pool)
    .await?;
    if taken {
        return Err(AppError::Conflict("Another product already uses this SKU".into()));
    }
    Ok(())
}

fn not_found() -> AppError {
    AppError::NotFound("Product not found".into())
}
