//! The permissions the code checks. Roles store any subset of these keys.

use serde::Serialize;

/// Each module and the actions it supports; the key is `module.action`.
pub const CATALOGUE: &[(&str, &[&str])] = &[
    ("dashboard", &["view"]),
    ("orders", &["view", "update"]),
    ("products", &["view", "create", "update", "delete"]),
    ("users", &["view", "create", "update", "delete"]),
    ("roles", &["view", "manage"]),
];

/// The built-in role that always has every permission, so the app can never lock everyone out.
pub const ADMIN_ROLE: &str = "admin";

pub const DASHBOARD_VIEW: &str = "dashboard.view";
pub const ORDERS_VIEW: &str = "orders.view";
pub const ORDERS_UPDATE: &str = "orders.update";
pub const PRODUCTS_VIEW: &str = "products.view";
pub const PRODUCTS_CREATE: &str = "products.create";
pub const PRODUCTS_UPDATE: &str = "products.update";
pub const PRODUCTS_DELETE: &str = "products.delete";
pub const USERS_VIEW: &str = "users.view";
pub const USERS_CREATE: &str = "users.create";
pub const USERS_UPDATE: &str = "users.update";
pub const USERS_DELETE: &str = "users.delete";
pub const ROLES_VIEW: &str = "roles.view";
pub const ROLES_MANAGE: &str = "roles.manage";

pub fn all() -> Vec<String> {
    CATALOGUE
        .iter()
        .flat_map(|(module, actions)| actions.iter().map(move |a| format!("{module}.{a}")))
        .collect()
}

pub fn is_known(key: &str) -> bool {
    key.split_once('.')
        .is_some_and(|(m, a)| CATALOGUE.iter().any(|(module, actions)| *module == m && actions.contains(&a)))
}

#[derive(Serialize)]
pub struct PermissionGroup {
    pub module: &'static str,
    pub permissions: Vec<PermissionItem>,
}

#[derive(Serialize)]
pub struct PermissionItem {
    pub key: String,
    pub action: &'static str,
}

pub fn groups() -> Vec<PermissionGroup> {
    CATALOGUE
        .iter()
        .map(|(module, actions)| PermissionGroup {
            module,
            permissions: actions
                .iter()
                .map(|action| PermissionItem { key: format!("{module}.{action}"), action })
                .collect(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_catalogue_keys_only() {
        assert!(is_known("orders.update"));
        assert!(!is_known("orders.delete"));
        assert!(!is_known("orders"));
        assert_eq!(all().len(), 13);
    }
}
