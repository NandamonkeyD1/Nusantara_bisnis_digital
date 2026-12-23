# Novadex Rewrite: Laravel PHP → Laravel Rust

Branch: `rewrite/laravel-rust` · Started 6 Dec 2026 · Production PHP stays live on `main` until cutover is approved.

## Why
Novadex is expected to serve many users. Laravel Rust (official Laravel team framework, beta since 1 Dec 2026, Axum + Tokio) compiles the whole app into one binary with far lower CPU/memory per request than PHP-FPM — important on the small VPS (2 vCPU / 3.6 GB).

## Parity rules
1. **Same URLs, same flows.** Every route in the PHP `routes/web.php` exists with the same path, method, and role gating.
2. **Same database schema.** Table and column names identical to the PHP migrations, so production data can move without transformation. MySQL stays the production database (`database-mysql` feature).
3. **New design system, same information architecture.** Views are Inertia + React + TypeScript built on Meta's Astryx design system (MIT, Beta) with the `neutral` theme (@astryxdesign/theme-neutral, user's pick 6 Dec 2026) — Astryx components/tokens own the visual identity (colors, typography, component look); Tailwind only fills layout-spacing gaps Astryx doesn't cover. What stays identical to the PHP app: URLs/flows/role gating, Indonesian UI text content, and what data each page shows (same form fields). The Leaflet map stays Leaflet.
4. **Passwords keep working.** PHP bcrypt hashes (`$2y$…`) must verify in Rust so existing users log in unchanged. Verified by test before cutover.
5. **No feature loss.** Geocoding (Nominatim, 7-day cache, 1 req/s, Salatiga bounds), Leaflet map + routing, CSV export (privacy note: no WhatsApp/email columns), profile completion score, SEO fields, activity logs, profile flags, sitemap.xml, photo/logo uploads + reorder.

## Scope map (PHP → Rust)
- Models: User (role enum umkm/admin/super_admin), Category, District, UmkmProfile, ActivityLog, ProfileFlag
- Public: `/`, `/katalog`, `/katalog/kategori`, `/peta-umkm`, `/umkm/{slug}`, `/sitemap.xml`
- Auth: login, register, forgot/reset password, email verification, confirm password (Breeze-equivalent flows)
- UMKM role: dashboard, profile edit, toggle-publish, logo/photo upload+delete+reorder, location save/delete, geocode
- Admin (+super_admin): dashboard, UMKM list/create/show/export/moderate-publish, content review + content map, flags create/resolve/dismiss, categories CRUD
- Super admin: dashboard, UMKM CRUD+export+toggle-publish, users CRUD, districts CRUD, categories CRUD
- Account: profile edit/update/delete

## New feature: modular menus + admin-controlled page access
Beyond PHP parity, the superadmin decides which pages each user may access (demo_pt3 pattern). Fully dynamic and DB-backed — granting/revoking access never needs a code change.

- **Tables:** `menus` (key, Indonesian label, guarded path prefix, icon, group_label, sort_order, is_active), `role_menu_access` (role × menu → can_access, unique pair), `user_menu_access` (user × menu → can_access override, unique pair).
- **Seeded defaults preserve current behavior:** 15 menus (umkm.dashboard/profile, admin.dashboard/umkm/content/content_map/flags/categories, superadmin.dashboard/umkm/users/districts/categories/menus, account.profile) with a full 45-row role matrix reproducing the PHP gating (umkm→UMKM pages, admin→admin pages, super_admin→everything, account pages for all).
- **Enforcement:** `ensure_menu_access` middleware runs after auth on the UMKM/admin/superadmin groups and `/profile`. It resolves the request path to the longest-prefix menu and checks effective access = per-user override ?? role default ?? deny. Denied → 403. Public and auth routes are not gated. Super admins always bypass (cannot be locked out), and `/superadmin/menus` itself is hard-gated to super_admin regardless of toggles. Before seeding, built-in definitions decide, so gating is correct from the first request. Access is read from the DB per request — changes apply immediately.
- **Navigation:** the Astryx sidebar renders only the menus the current user can access (and that are active), ordered by sort_order and grouped by group_label, via the shared `menus` Inertia prop.
- **Superadmin UI (`/superadmin/menus`):** menu list with active toggle, sort, label/group editing, create/delete; role×menu access matrix; per-user override editor showing role default, override, and effective access.
- **Tests:** `tests/menus.rs` covers seeded-default gating, override deny beating role allow, override allow beating role deny, super_admin bypass, inactive menu denied + hidden from nav, nav props containing only accessible menus, and immediate effect of matrix changes.

## Phases (each ends green: cargo build + tests + commit)
1. Schema + models + seeders (port 14 PHP migrations; seed categories/districts/demo data)
2. Public site (home, catalog, categories, detail, map, sitemap)
3. Auth + role middleware + account profile
4. UMKM dashboard + profile management (uploads, location, geocode)
5. Admin (UMKM moderation, content review, flags, categories, export)
6. Super admin (users, districts, categories, UMKM CRUD)
7. Hardening: feature tests per role, bcrypt $2y$ login test, release build, load smoke test

## Dev environment
- Rust 1.100.1, Laravel CLI 0.5.1, `CARGO_BUILD_JOBS=2` (VM RAM is tight)
- Dev DB: MariaDB 127.0.0.1:3307, database `novadex` (see `.env`, not committed)
- Framework docs: https://laravel.com/rust/docs — version-matched docs ship in `.agents/skills/`

## Cutover (later, separate decision)
Build release binary + frontend assets, run beside PHP on a spare port against a copied database, verify with real data, then swap the nginx upstream. Rollback = point nginx back to the PHP container.
