use chrono::{Duration, Utc};
use uuid::Uuid;

use crate::{auth::password::hash_password, error::AppError, state::AppState};

/// Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when no user exists,
/// and, with SEED_DEMO=true, a handful of demo users to fill the tables.
pub async fn run(state: &AppState) -> Result<(), AppError> {
    seed_users(state).await?;
    if state.config.seed_demo {
        seed_commerce(state).await?;
    }
    Ok(())
}

async fn seed_users(state: &AppState) -> Result<(), AppError> {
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

/// Small deterministic generator so the demo shop looks the same on every machine.
struct Lcg(u64);

impl Lcg {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        self.0 >> 33
    }
    /// Uniform-ish integer in `0..n`.
    fn below(&mut self, n: u64) -> u64 {
        self.next() % n
    }
}

/// Demo products, customers and ~60 days of orders, once, when the shop is empty.
async fn seed_commerce(state: &AppState) -> Result<(), AppError> {
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM products")
        .fetch_one(&state.pool)
        .await?;
    if count > 0 {
        return Ok(());
    }

    let mut tx = state.pool.begin().await?;
    let mut rng = Lcg(42);
    let now = Utc::now();

    let mut products = Vec::with_capacity(DEMO_PRODUCTS.len());
    for (name, sku, price, stock) in DEMO_PRODUCTS {
        let id = Uuid::new_v4();
        let price = price * 100; // rupiah -> sen
        sqlx::query("INSERT INTO products (id, name, sku, price, stock, created_at) VALUES ($1, $2, $3, $4, $5, $6)")
            .bind(id)
            .bind(name)
            .bind(sku)
            .bind(price)
            .bind(stock)
            .bind(now - Duration::days(90))
            .execute(&mut *tx)
            .await?;
        products.push((id, price));
    }

    let mut customers = Vec::with_capacity(DEMO_CUSTOMERS.len());
    for (i, (name, city)) in DEMO_CUSTOMERS.iter().enumerate() {
        let id = Uuid::new_v4();
        let email = format!("{}@mail.example", name.to_lowercase().replace(' ', "."));
        // Spread sign-ups over ~75 days so some count as new this month.
        let created = now - Duration::days(75 - (i as i64 * 75 / DEMO_CUSTOMERS.len() as i64));
        sqlx::query("INSERT INTO customers (id, name, email, city, created_at) VALUES ($1, $2, $3, $4, $5)")
            .bind(id)
            .bind(name)
            .bind(email)
            .bind(city)
            .bind(created)
            .execute(&mut *tx)
            .await?;
        customers.push((id, created));
    }

    // Oldest first, so order numbers (an identity column) follow the order dates.
    let mut ages: Vec<i64> = (0..DEMO_ORDER_COUNT).map(|_| rng.below(60 * 24 * 60) as i64).collect();
    ages.sort_unstable_by(|a, b| b.cmp(a));

    for minutes_ago in ages {
        let created = now - Duration::minutes(minutes_ago);
        // Only customers who existed when the order was placed.
        let eligible: Vec<_> = customers.iter().filter(|(_, c)| *c <= created).collect();
        let Some(&&(customer_id, _)) = eligible.get(rng.below(eligible.len().max(1) as u64) as usize) else {
            continue;
        };

        let days_ago = minutes_ago / (60 * 24);
        let roll = rng.below(100);
        let status = match days_ago {
            _ if roll < 5 => "cancelled",
            0 => ["pending", "pending", "processing"][rng.below(3) as usize],
            1..=2 => ["pending", "processing", "shipped"][rng.below(3) as usize],
            3..=6 => ["processing", "shipped", "shipped", "delivered"][rng.below(4) as usize],
            _ => "delivered",
        };

        let order_id = Uuid::new_v4();
        let mut lines: Vec<(Uuid, i64, i64)> = Vec::new();
        for _ in 0..=rng.below(3) {
            let (product_id, price) = products[rng.below(products.len() as u64) as usize];
            if lines.iter().any(|(p, _, _)| *p == product_id) {
                continue;
            }
            lines.push((product_id, 1 + rng.below(2) as i64, price));
        }
        let total: i64 = lines.iter().map(|(_, q, p)| q * p).sum();

        sqlx::query("INSERT INTO orders (id, customer_id, status, total, created_at) VALUES ($1, $2, $3, $4, $5)")
            .bind(order_id)
            .bind(customer_id)
            .bind(status)
            .bind(total)
            .bind(created)
            .execute(&mut *tx)
            .await?;
        for (product_id, quantity, unit_price) in lines {
            sqlx::query("INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1, $2, $3, $4)")
                .bind(order_id)
                .bind(product_id)
                .bind(quantity as i32)
                .bind(unit_price)
                .execute(&mut *tx)
                .await?;
        }
    }

    tx.commit().await?;
    tracing::info!(orders = DEMO_ORDER_COUNT, "inserted demo shop data");
    Ok(())
}

const DEMO_ORDER_COUNT: usize = 260;

/// (name, sku, price in rupiah, stock)
const DEMO_PRODUCTS: &[(&str, &str, i64, i32)] = &[
    ("Kemeja Linen", "APP-001", 289_000, 42),
    ("Kaos Katun Basic", "APP-002", 99_000, 120),
    ("Celana Chino", "APP-003", 349_000, 8),
    ("Jaket Denim", "APP-004", 559_000, 3),
    ("Sneakers Kanvas", "SHO-001", 429_000, 25),
    ("Sandal Kulit", "SHO-002", 259_000, 0),
    ("Tas Ransel", "BAG-001", 499_000, 17),
    ("Tote Bag", "BAG-002", 129_000, 6),
    ("Topi Baseball", "ACC-001", 89_000, 64),
    ("Jam Tangan", "ACC-002", 899_000, 9),
    ("Kacamata Hitam", "ACC-003", 219_000, 31),
    ("Dompet Kulit", "ACC-004", 199_000, 2),
];

const DEMO_CUSTOMERS: &[(&str, &str)] = &[
    ("Rina Kusuma", "Jakarta"),
    ("Agus Salim", "Bandung"),
    ("Wulan Sari", "Surabaya"),
    ("Taufik Hidayat", "Medan"),
    ("Nadia Putri", "Yogyakarta"),
    ("Bayu Saputra", "Semarang"),
    ("Sinta Maharani", "Denpasar"),
    ("Rizky Ananda", "Makassar"),
    ("Dewi Anggraini", "Malang"),
    ("Yoga Pratama", "Bogor"),
    ("Putri Ayu", "Bekasi"),
    ("Hadi Gunawan", "Tangerang"),
    ("Laras Wati", "Solo"),
    ("Arif Rahman", "Palembang"),
    ("Mega Lestari", "Depok"),
    ("Fikri Maulana", "Balikpapan"),
    ("Intan Permata", "Pekanbaru"),
    ("Galih Prasetyo", "Batam"),
    ("Sari Utami", "Padang"),
    ("Rudi Hartono", "Manado"),
];
