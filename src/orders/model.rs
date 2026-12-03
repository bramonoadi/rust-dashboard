use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "lowercase")]
#[serde(rename_all = "lowercase")]
pub enum OrderStatus {
    Pending,
    Processing,
    Shipped,
    Delivered,
    Cancelled,
}

impl OrderStatus {
    /// The statuses an order may move to next. Delivered and cancelled are final.
    pub fn next(self) -> &'static [OrderStatus] {
        use OrderStatus::*;
        match self {
            Pending => &[Processing, Cancelled],
            Processing => &[Shipped, Cancelled],
            Shipped => &[Delivered],
            Delivered | Cancelled => &[],
        }
    }

    pub fn can_move_to(self, to: OrderStatus) -> bool {
        self.next().contains(&to)
    }
}

/// An order as shown in lists: customer and item count joined in.
#[derive(Serialize, FromRow)]
pub struct OrderRow {
    pub id: Uuid,
    pub number: i64,
    pub customer_name: String,
    pub customer_email: String,
    pub status: OrderStatus,
    pub items: i64,
    pub total: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
pub struct OrderItem {
    pub product_id: Uuid,
    pub name: String,
    pub sku: String,
    pub quantity: i32,
    pub unit_price: i64,
    pub subtotal: i64,
}

#[derive(Serialize)]
pub struct OrderDetail {
    #[serde(flatten)]
    pub order: OrderRow,
    pub customer_city: Option<String>,
    pub line_items: Vec<OrderItem>,
    /// Statuses this order may be moved to, for the UI's buttons.
    pub next_statuses: &'static [OrderStatus],
}

#[derive(Deserialize)]
pub struct ListQuery {
    pub q: Option<String>,
    pub status: Option<OrderStatus>,
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub sort: Option<String>,
    pub dir: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateStatusInput {
    pub status: OrderStatus,
}

#[cfg(test)]
mod tests {
    use super::OrderStatus::*;

    #[test]
    fn orders_move_forward_or_get_cancelled_before_shipping() {
        assert!(Pending.can_move_to(Processing));
        assert!(Pending.can_move_to(Cancelled));
        assert!(Processing.can_move_to(Shipped));
        assert!(Shipped.can_move_to(Delivered));
        assert!(!Shipped.can_move_to(Cancelled));
        assert!(!Pending.can_move_to(Delivered));
        assert!(!Processing.can_move_to(Pending));
    }

    #[test]
    fn delivered_and_cancelled_are_final() {
        assert!(Delivered.next().is_empty());
        assert!(Cancelled.next().is_empty());
    }
}
