# CLAUDE.md — Rust Dashboard template

## Overview
Master template for dashboard projects: Rust (Axum 0.8 + SQLx 0.9) API with PostgreSQL, and a
React SPA (Vite, TypeScript, Tailwind v4, shadcn/ui on Base UI) that is embedded into the binary
for production. Layout follows a dark app-shell design: sidebar, top bar, split panels, and a
spreadsheet-style data card.

## Commands
```bash
cargo run                      # API on :3000, runs migrations + seed on start
cd web && bun run dev          # Vite on :5173, proxies /api to :3000
cd web && bun run build        # type-check + build to web/dist
cd web && bun run lint         # oxlint
cargo build --release          # binary with web/dist embedded
cargo test                     # API integration tests (fresh DB per test via #[sqlx::test])
cd web && bun run test         # Vitest + Testing Library (jsdom)
```
Use **bun** for the frontend (pnpm is broken on this machine). No Docker; Postgres runs from Homebrew.

## Backend rules
- Every response is `{ success, data, message }` via `error::ok`, `ok_message`, and `AppError`.
- Errors: return `AppError`; database/internal details are logged, never sent to the client.
- Queries use runtime `sqlx::query_as` with `FromRow` (no compile-time macros, so no DB needed to build).
- New table → new file in `migrations/` (`000N_name.sql`). Never edit an applied migration.
- Protected handlers take `CurrentUser` and call `current.require(permissions::X)?`. Roles live in the
  `roles` table (dynamic); the permission catalogue is code in `src/roles/permissions.rs` (`module.action`).
  A new permission = add it to `CATALOGUE` + the dictionaries (`roles.actions`/`modules`). `admin` always has all.
- Sort columns are matched against a fixed list; never interpolate user input into SQL.

- Routes live in `src/lib.rs` (`router`); `main.rs` only boots. New endpoints get a test in `tests/`.

## Frontend rules
- Colours, radius: only theme tokens from `web/src/index.css` (`bg-card`, `text-muted-foreground`,
  `bg-primary`, `bg-sidebar`, `text-success`…). No hex values in components.
- Data fetching: TanStack Query via `web/src/services/*`; never fetch in `useEffect`.
- A page = `<Page title icon actions>` + content; lists use `DataSheet` (+ `PanelTabs`).
- Hide actions the user may not do with `useCan()("module.action")` from `services/auth`; role names
  and colours come from `useRoleDirectory()`.
- Forms: react-hook-form + zod; field errors under the field, server errors as `toast.error`.
- Base UI triggers use `render={<Button …/>}` (not `asChild`).
- UI text goes through `useT()` from `@/lib/i18n` (`en.ts` + `id.ts`, same shape); never hard-code
  user-facing strings. Numbers/dates/money via `lib/format.ts`, which follows the chosen language.
- List filters live in the URL (`validateSearch` with zod); list search boxes use `useSheetSearch`.
- Imports: external, `@/…`, relative, then types. Named exports everywhere.
- Tests: `*.test.ts(x)` next to the file; mock the API with `mockFetchJson`, routes with
  `renderWithRouter` from `@/test/utils`. Names read "should … when …".

## Do not
- Commit `.env`. Add packages without asking. Create new top-level folders without asking.
