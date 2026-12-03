use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Products at or below this stock level count as low stock (Home and the Products filter).
pub const LOW_STOCK_LEVEL: i32 = 10;

/// A product as listed, with units sold in the last 30 days (cancelled orders excluded).
/// `price` is in minor units (cents / sen).
#[derive(Serialize, FromRow)]
pub struct ProductRow {
    pub id: Uuid,
    pub name: String,
    pub sku: String,
    pub price: i64,
    pub stock: i32,
    pub sold_30d: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum StockLevel {
    /// stock = 0
    Out,
    /// 0 < stock <= LOW_STOCK_LEVEL
    Low,
    /// stock > LOW_STOCK_LEVEL
    In,
}

#[derive(Deserialize)]
pub struct ListQuery {
    pub q: Option<String>,
    pub stock: Option<StockLevel>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub sort: Option<String>,
    pub dir: Option<String>,
}

#[derive(Deserialize)]
pub struct ProductInput {
    pub name: String,
    pub sku: String,
    /// Minor units (cents / sen).
    pub price: i64,
    pub stock: i32,
}
