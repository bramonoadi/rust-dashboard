# Rust Dashboard — UI Template

Template awal untuk dashboard proyek apapun : **Rust (Axum + SQLx) + PostgreSQL** di backend,
**React + Vite + TypeScript + Tailwind CSS v4 + shadcn/ui** di frontend. Layout mengikuti desain
app shell gelap: sidebar, top bar dengan pencarian ⌘K, panel terpisah, dan kartu tabel ala spreadsheet.

![Home — mode gelap](docs/screenshots/home-dark.webp)

<table>
  <tr>
    <td><img src="docs/screenshots/home-light.webp" alt="Home — mode terang"></td>
    <td><img src="docs/screenshots/orders.webp" alt="Halaman Orders"></td>
  </tr>
  <tr>
    <td align="center">Home, mode terang</td>
    <td align="center">Orders</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/order-detail.webp" alt="Dialog detail pesanan dengan tombol ubah status"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">Detail pesanan dan ubah status</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/roles.webp" alt="Halaman Roles dengan matriks izin"></td>
  </tr>
  <tr>
    <td colspan="2" align="center">Roles: role dinamis dan matriks izin per modul</td>
  </tr>
</table>

Sudah termasuk:

- Login/logout (password argon2, session cookie HttpOnly, token disimpan sebagai hash SHA-256)
- Layout dashboard: sidebar dengan grup menu dropdown (Toko, Akses; status buka/tutup diingat), bisa diciutkan jadi rail ikon (grup jadi menu flyout), jadi drawer di mobile, top bar, mode gelap/terang/sistem
- Halaman **Home** (contoh e-commerce): pendapatan, pesanan, rata-rata nilai pesanan, pelanggan,
  grafik pendapatan 30 hari, alur status pesanan, stok menipis, produk terlaris, tabel pesanan terbaru
- Halaman **Orders**: daftar pesanan (cari #nomor/pelanggan, filter status, sort, paginasi, CSV),
  dialog detail berisi item, dan tombol ubah status (Pending → Processing → Shipped → Delivered,
  atau Cancelled sebelum dikirim) untuk role dengan izin `orders.update`
- Halaman **Products**: katalog (cari nama/SKU, filter stok habis/menipis/aman, sort termasuk terjual
  30 hari, CSV), tambah/edit/hapus sesuai izin role (hapus ditolak jika produk pernah dipesan)
- Sidebar: kartu **Sales target** (pendapatan 30 hari vs `SALES_TARGET_30D`) dan jumlah pesanan pending
- Halaman **Users**: CRUD lengkap, cari, filter role, sort, paginasi, ekspor CSV, dialog tambah/edit/hapus
- Halaman **Roles**: role & permission dinamis (tersimpan di database). Buat/ubah/duplikat/hapus role,
  matriks izin per modul (Lihat/Buat/Ubah/Hapus/Kelola), daftar anggota + pindah role, tambah anggota,
  dan tabel perbandingan semua role. Role bawaan: Admin (selalu semua izin), Editor, Viewer.
  Menu dan tombol menyesuaikan izin user yang login
- Halaman **Settings**: profil dan pilihan tema
- Notifikasi di top bar (pesanan baru, stok habis/menipis) dan pilihan bahasa **English / Indonesia**
  (ikon bendera; teks, angka, tanggal, dan mata uang ikut bahasa; tersimpan di browser)
- Format API seragam: `{ success, data, message }`
- Saat production, frontend di-embed ke binary Rust, jadi deploy cukup satu file

## Login demo

| | |
|---|---|
| Email | `admin@mail.com` |
| Password | `12345678` |

Akun ini dibuat otomatis dari `ADMIN_EMAIL` / `ADMIN_PASSWORD` di `.env` saat tabel `users` masih kosong.
User contoh lain memakai password `demo-password`.
**Ganti email dan password ini sebelum dipakai di production.**

## Kebutuhan

- Rust (stable) dan Cargo
- PostgreSQL 14 ke atas
- Bun (atau Node + npm/pnpm)

## Menjalankan untuk development

```bash
createdb rust_dashboard
cp .env.example .env        # sesuaikan DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
cd web && bun install && cd ..
```

Terminal 1, backend di http://127.0.0.1:3000 (migrasi jalan otomatis saat start):

```bash
cargo run
```

Terminal 2, frontend dengan hot reload di http://localhost:5173 (request `/api` diteruskan ke :3000):

```bash
cd web && bun run dev
```

Saat pertama kali jalan dengan tabel `users` kosong, admin dibuat dari `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Dengan `SEED_DEMO=true`, ditambahkan juga 12 user contoh (password `demo-password`) dan toko contoh
(12 produk, 20 pelanggan, ±260 pesanan dalam 60 hari) selama tabel `products` masih kosong.
Uang disimpan sebagai `BIGINT` dalam satuan terkecil (sen); mata uang tampilan diatur di `CURRENCY`
pada `web/src/config/app.ts` (target penjualan di `SALES_TARGET_30D`).

## Test

```bash
cargo test                  # test integrasi API (butuh PostgreSQL)
cd web && bun run test      # test unit & komponen (Vitest + Testing Library)
```

- `tests/api.rs`: setiap test `#[sqlx::test]` membuat database sementara dari `DATABASE_URL`
  (dibaca dari `.env`), menjalankan migrasi, lalu menghapusnya. Data development tidak tersentuh.
  User di `DATABASE_URL` harus boleh membuat database (`CREATEDB`).
- Frontend: file `*.test.ts(x)` diletakkan di samping file yang diuji; helper bersama ada di
  `web/src/test/` (`mockFetchJson`, `renderWithRouter`). `bun run test:watch` untuk mode watch.

## Build production

```bash
cd web && bun run build && cd ..
cargo build --release
./target/release/rust-dashboard      # membaca .env / environment variable
```

Binary sudah berisi frontend. Di belakang HTTPS, set `COOKIE_SECURE=true`.

## Struktur

```
docs/screenshots/      # gambar untuk README
migrations/            # migrasi SQL (sqlx), jalan otomatis saat start
src/
  main.rs              # startup: env, database, migrasi, seed, listen
  lib.rs               # router + modul (dipakai main.rs dan tests/)
  config.rs            # baca environment
  error.rs             # AppError + format { success, data, message }
  auth/                # login/logout/me, session, hash password
  users/               # model + handler CRUD
  orders/              # daftar, detail, ubah status pesanan
  products/            # katalog produk (CRUD)
  roles/               # role dinamis + katalog permission (permissions.rs)
  overview.rs          # ringkasan user (sidebar, kuota seats)
  commerce.rs          # ringkasan toko untuk halaman Home
  seed.rs              # admin pertama + data demo
  static_files.rs      # sajikan web/dist (SPA fallback)
tests/api.rs           # test integrasi API
web/src/
  config/app.ts        # nama aplikasi, menu sidebar (+ izin per menu)  ← ubah ini dulu
  index.css            # token tema (warna, radius) gelap & terang
  lib/api.ts           # fetch wrapper
  lib/i18n/            # kamus en.ts / id.ts + provider useT()
  services/            # query & mutation TanStack Query per domain
  components/layout/   # AppShell, Sidebar, Page (top bar), UsageCard
  components/sheet/    # DataSheet (tabel ala spreadsheet), PanelTabs
  components/common/   # NameAvatar, Pill, kolom tabel user
  components/ui/       # komponen shadcn/ui
  pages/               # halaman (Login, Overview, Orders, Products, Users, Roles, Settings)
  router.tsx           # route + proteksi login
  test/                # setup Vitest + helper test
```

## Memulai proyek baru dari template ini

1. Salin folder ini, lalu ganti `name` di `Cargo.toml` dan `APP_NAME` di `web/src/config/app.ts` (target penjualan di `SALES_TARGET_30D`).
2. Buat database baru dan sesuaikan `.env`.
3. Tambah modul baru dengan pola yang sama dengan `users`:
   migrasi di `migrations/`, handler di `src/<modul>/`, route di `src/lib.rs`, izin baru di
   `src/roles/permissions.rs` (cek dengan `current.require(...)`),
   service di `web/src/services/`, halaman di `web/src/pages/` memakai `Page` + `DataSheet`,
   dan link di `PRIMARY_NAV` (link biasa, atau masukkan ke `children` sebuah grup agar jadi
   menu dropdown seperti Toko / Akses). Tambahkan test API-nya di `tests/` dengan pola yang sama.

## API

| Method | Path | Keterangan |
|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` → set cookie session |
| POST | `/api/auth/logout` | hapus session |
| GET | `/api/auth/me` | user yang sedang login + daftar `permissions` |
| GET | `/api/overview` | ringkasan user (dipakai sidebar) |
| GET | `/api/commerce/overview` | ringkasan toko untuk Home (jumlah uang dalam sen) |
| GET | `/api/users?q=&role=&page=&per_page=&sort=&dir=` | daftar user |
| POST | `/api/users` | tambah user (`users.create`) |
| GET/PUT/DELETE | `/api/users/{id}` | detail / ubah (`users.update`) / hapus (`users.delete`) |
| PATCH | `/api/users/{id}/role` | `{ role }` pindah role (`users.update`, bukan diri sendiri) |
| GET | `/api/permissions` | katalog izin per modul |
| GET | `/api/roles?q=` | daftar role + jumlah user (`roles.view`) |
| POST | `/api/roles` | `{ name, description, color, permissions }` buat role (`roles.manage`) |
| GET/PUT | `/api/roles/{id}` | detail / ubah role (`roles.manage`) |
| DELETE | `/api/roles/{id}?reassign_to=` | hapus role custom; user dipindah ke `reassign_to` (wajib jika ada user) |
| GET | `/api/orders?q=&status=&page=&per_page=&sort=&dir=` | daftar pesanan |
| GET | `/api/orders/{id}` | detail pesanan + item + status berikutnya yang boleh |
| PATCH | `/api/orders/{id}/status` | `{ status }` ubah status (`orders.update`) |
| GET | `/api/products?q=&stock=out\|low\|in&page=&per_page=&sort=&dir=` | daftar produk + terjual 30 hari |
| POST | `/api/products` | tambah produk (`products.create`); harga dalam sen |
| GET/PUT/DELETE | `/api/products/{id}` | detail / ubah (`products.update`) / hapus (`products.delete`) |
| GET | `/api/health` | cek server |
