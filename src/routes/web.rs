use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::head::{Head, OgImage};
use laravel::http::middleware::{PreventRequestForgery, Throttle};
use laravel::prelude::*;

use crate::http::handlers::{account, app, auth, dashboard, public, superadmin};
use crate::http::middleware::{ensure_active_account, ensure_menu_access, ensure_role};
use crate::models::UserRole;

pub fn routes(route: &mut Router) {
    // Public platform routes. "/" and the SEO files are host-aware: on a
    // tenant custom domain they serve the tenant site instead.
    route.get("/", public::site::root);
    route
        .get("/harga", public::landing::pricing)
        .with_head(
            Head::new()
                .exact_title("Harga Paket Website Company Profile — Nusantara Bisnis Digital")
                .description("Bandingkan paket Starter, Business, dan Professional: harga jelas tanpa biaya tersembunyi, uji coba gratis 7 hari, editor tanpa coding, dan add-on fleksibel.")
                .og_image(OgImage::new("/og/og-harga.png").alt("Harga paket Nusantara Bisnis Digital")),
        );
    route.get("/sitemap.xml", public::site::platform_sitemap);
    route.get("/sitemap-platform.xml", public::site::platform_pages_sitemap);
    route.get("/robots.txt", public::site::platform_robots);

    // Ikon situs (berkas di public/ tidak dilayani otomatis di produksi).
    route.get("/favicon.ico", public::site::favicon_ico);
    route.get("/favicon-32x32.png", public::site::favicon_32);
    route.get("/favicon-16x16.png", public::site::favicon_16);
    route.get("/apple-touch-icon.png", public::site::apple_touch_icon);
    route.get(
        "/logo-nusantara-bisnis-digital.png",
        public::site::brand_logo_png,
    );
    route.get(
        "/logo-nusantara-bisnis-digital-w96.png",
        public::site::brand_logo_w96_png,
    );
    route.get(
        "/logo-nusantara-bisnis-digital-w192.png",
        public::site::brand_logo_w192_png,
    );
    route.get(
        "/logo-nusantara-bisnis-digital-mark.png",
        public::site::brand_logo_mark_png,
    );
    route.get("/og/og-default.png", public::site::og_default_png);
    route.get("/og/og-harga.png", public::site::og_harga_png);
    route.get("/fonts/inter-latin-400-normal.woff2", public::site::font_inter_400);
    route.get("/fonts/inter-latin-500-normal.woff2", public::site::font_inter_500);
    route.get("/fonts/inter-latin-600-normal.woff2", public::site::font_inter_600);
    route.get("/fonts/inter-latin-700-normal.woff2", public::site::font_inter_700);
    route.get("/fonts/inter-latin-800-normal.woff2", public::site::font_inter_800);

    // Legacy NovaDex catalog URLs (pivot redirects, spec: archive kept).
    route.get("/katalog", public::site::legacy_catalog);
    route.get("/katalog/kategori", public::site::legacy_catalog);
    route.get("/peta-umkm", public::site::legacy_catalog);
    route.get("/umkm/{slug}", public::site::legacy_umkm);

    // Tenant websites on the platform domain.
    route.get("/s/{slug}", public::site::home);
    route.get("/s/{slug}/sitemap.xml", public::site::sitemap);
    route.get("/s/{slug}/robots.txt", public::site::robots);
    route.post("/s/{slug}/contact", public::site::contact);
    route.get("/s/{slug}/seminar", public::site::seminar_list);
    route.get("/s/{slug}/seminar/{id}", public::site::seminar_detail);
    route
        .post("/s/{slug}/seminar/{id}", public::site::seminar_register)
        .middleware(Throttle::per_minute(10).bucket("seminar-register"));
    route.get("/s/{slug}/{page}", public::site::page);
    route.get("/s/{slug}/{page}/{article}", public::site::article);

    // Guest routes
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/register", auth::register::show);
        route.post("/register", auth::register::store);
        // Meta unik: tanpa ini /login mewarisi judul+deskripsi
        // beranda verbatim (jury7). Merek mengikuti pola /harga
        // (nama platform saat ini, sama dengan default app.rs).
        route
            .get("/login", auth::session::show)
            .with_head(
                Head::new()
                    .exact_title("Masuk — Nusantara Bisnis Digital")
                    .description("Masuk ke dashboard Nusantara Bisnis Digital untuk mengelola website bisnis Anda: konten, template, domain, dan langganan.")
                    .og_image(OgImage::new("/og/og-default.png").alt("Masuk — Nusantara Bisnis Digital")),
            );
        route.post("/login", auth::session::store);
        route.get("/forgot-password", auth::password_reset::show_forgot);
        route.post("/forgot-password", auth::password_reset::send_link);
        route.get("/reset-password/{token}", auth::password_reset::show_reset);
        route.post("/reset-password", auth::password_reset::reset);
    });

    // Authenticated routes
    route.middleware((Authenticate, ensure_active_account)).group(|route| {
        route.get("/verify-email", auth::verification::notice);
        route
            .get("/verify-email/{id}/{hash}", auth::verification::verify)
            .middleware(Throttle::per_minute(6).bucket("verification-verify"));
        route
            .post("/email/verification-notification", auth::verification::resend)
            .middleware(Throttle::per_minute(6).bucket("verification-resend"));
        route.get("/confirm-password", auth::confirm_password::show);
        route.post("/confirm-password", auth::confirm_password::store);
        route.put("/password", account::update_password);
        route.post("/logout", auth::session::destroy);
        // Bukti pembayaran: hanya pemilik tenant atau Super Admin.
        route.get("/proofs/invoice/{id}", app::billing::proof_file);

        route.get("/dashboard", dashboard::show);
        route.get("/app", dashboard::app_home);
        route.get("/superadmin", dashboard::superadmin_home);
        route.get("/app/konten", dashboard::content_home);
        route.get("/profile", account::edit).middleware(ensure_menu_access);
        route.patch("/profile", account::update).middleware(ensure_menu_access);
        route
            .delete("/profile", account::destroy)
            .middleware(ensure_menu_access);
    });

    // Tenant Admin workspace (BND). Menu-gated; seeded defaults give the
    // legacy `umkm` role (tenant Admin) access, super admin bypasses.
    route
        .prefix("/app")
        .middleware((Authenticate, ensure_active_account, ensure_menu_access))
        .group(|route| {
            route.get("/dashboard", app::dashboard::show);
            route.get("/profil", app::profile::show);
            route.post("/profil", app::profile::update);
            route.get("/tampilan", app::appearance::show);
            route.post("/tampilan", app::appearance::update);
            route.post("/tampilan/publish", app::appearance::toggle_publish);

            route.get("/konten/halaman", app::pages::index);
            route.post("/konten/halaman", app::pages::store_page);
            route.post("/konten/halaman/{id}", app::pages::update_page);
            route.delete("/konten/halaman/{id}", app::pages::destroy_page);
            route.post("/konten/halaman/{id}/move", app::pages::move_page);
            route.post("/konten/halaman/{id}/section", app::pages::store_section);
            route.post("/konten/section/{id}", app::pages::update_section);
            route.delete("/konten/section/{id}", app::pages::destroy_section);
            route.post("/konten/section/{id}/move", app::pages::move_section);

            route.get("/konten/layanan", app::content::services_index);
            route.post("/konten/layanan", app::content::services_store);
            route.post("/konten/layanan/{id}", app::content::services_update);
            route.delete("/konten/layanan/{id}", app::content::services_destroy);
            route.post("/konten/layanan/{id}/move", app::content::services_move);

            route.get("/konten/produk", app::content::products_index);
            route.post("/konten/produk", app::content::products_store);
            route.post("/konten/produk/{id}", app::content::products_update);
            route.delete("/konten/produk/{id}", app::content::products_destroy);
            route.post("/konten/produk/{id}/move", app::content::products_move);

            route.get("/konten/portofolio", app::content::portfolios_index);
            route.post("/konten/portofolio", app::content::portfolios_store);
            route.post("/konten/portofolio/{id}", app::content::portfolios_update);
            route.delete("/konten/portofolio/{id}", app::content::portfolios_destroy);
            route.post("/konten/portofolio/{id}/move", app::content::portfolios_move);

            route.get("/konten/galeri", app::content::galleries_index);
            route.post("/konten/galeri", app::content::galleries_store);
            route.post("/konten/galeri/{id}", app::content::galleries_update);
            route.delete("/konten/galeri/{id}", app::content::galleries_destroy);
            route.post("/konten/galeri/{id}/move", app::content::galleries_move);

            route.get("/konten/testimoni", app::content::testimonials_index);
            route.post("/konten/testimoni", app::content::testimonials_store);
            route.post("/konten/testimoni/{id}", app::content::testimonials_update);
            route.delete("/konten/testimoni/{id}", app::content::testimonials_destroy);
            route.post("/konten/testimoni/{id}/move", app::content::testimonials_move);

            route.get("/konten/artikel", app::content::articles_index);
            route.post("/konten/artikel", app::content::articles_store);
            route.post("/konten/artikel/{id}", app::content::articles_update);
            route.delete("/konten/artikel/{id}", app::content::articles_destroy);

            route.get("/seo", app::seo::show);
            route.post("/seo", app::seo::update);
            route.get("/domain", app::domain::show);
            route.post("/domain/slug", app::domain::update_slug);
            route.post("/domain", app::domain::update_domain);
            route.get("/pratinjau", app::preview::show);
            route.get("/pesan", app::messages::index);
            route.post("/pesan/{id}/read", app::messages::mark_read);
            route.delete("/pesan/{id}", app::messages::destroy);

            route.get("/seminar", app::seminar::index);
            route.post("/seminar", app::seminar::store);
            route.post("/seminar/pengaturan", app::seminar::update_settings);
            route.post("/seminar/{id}", app::seminar::update);
            route.delete("/seminar/{id}", app::seminar::destroy);
            route.get("/seminar/{id}/peserta", app::seminar::peserta);
            route.get("/seminar/{id}/export", app::seminar::export);

            route.get("/langganan", app::billing::index);
            route.post("/langganan/checkout", app::billing::checkout);
            route.get("/langganan/invoice/{id}", app::billing::invoice_show);
            route.post("/langganan/invoice/{id}/proof", app::billing::upload_proof);

            route.get("/layanan-profesional", app::services_pro::index);
            route.post("/layanan-profesional/order", app::services_pro::order);

            route.get("/notifikasi", app::notifications::index);
            route.post("/notifikasi/{id}/read", app::notifications::mark_read);
            route.post("/notifikasi/read-all", app::notifications::mark_all_read);
        });

    // Super Admin platform operations. Menu management itself stays
    // super_admin-only regardless of toggles.
    route
        .prefix("/superadmin")
        .middleware((Authenticate, ensure_active_account, ensure_menu_access))
        .group(|route| {
            route.get("/dashboard", superadmin::dashboard::show);
            route.get("/tenants", superadmin::tenants::index);
            route.get("/tenants/{id}", superadmin::tenants::show);
            route.post("/tenants/{id}/status", superadmin::tenants::update_status);
            route.post("/tenants/{id}/verify-domain", superadmin::tenants::verify_domain);

            route.get("/packages", superadmin::packages::index);
            route.post("/packages", superadmin::packages::store);
            route.post("/packages/{id}", superadmin::packages::update);
            route.delete("/packages/{id}", superadmin::packages::destroy);

            route.get("/addons", superadmin::addons::index);
            route.post("/addons", superadmin::addons::store);
            route.post("/addons/{id}", superadmin::addons::update);
            route.delete("/addons/{id}", superadmin::addons::destroy);

            route.get("/invoices", superadmin::invoices::index);
            route.get("/invoices/{id}", superadmin::invoices::show);
            route.post("/invoices/{id}/verify", superadmin::invoices::verify);
            route.post("/invoices/{id}/reject", superadmin::invoices::reject);
            route.post("/invoices/{id}/refund", superadmin::invoices::refund);

            route.get("/templates", superadmin::templates::index);
            route.post("/templates", superadmin::templates::store);
            route.post("/templates/{id}", superadmin::templates::update);
            route.delete("/templates/{id}", superadmin::templates::destroy);

            route.get("/services", superadmin::services::index);
            route.post("/services", superadmin::services::store);
            route.post("/services/{id}", superadmin::services::update);
            route.delete("/services/{id}", superadmin::services::destroy);
            route.post("/services/orders/{id}", superadmin::services::update_order);

            route.get("/users", superadmin::users::index);
            route.get("/users/create", superadmin::users::create);
            route.post("/users", superadmin::users::store);
            route.get("/users/{user}/edit", superadmin::users::edit);
            route.put("/users/{user}", superadmin::users::update);
            route.delete("/users/{user}", superadmin::users::destroy);

            route.get("/settings", superadmin::settings::show);
            route.post("/settings", superadmin::settings::update);
            route.get("/reports", superadmin::reports::show);
            route.get("/notifikasi", superadmin::notifications::index);
            route.post("/notifikasi/{id}/read", superadmin::notifications::mark_read);
            route.post("/notifikasi/read-all", superadmin::notifications::mark_all_read);

            route.middleware(ensure_role(UserRole::SuperAdmin)).group(|route| {
                route.get("/menus", superadmin::menus::index);
                route.post("/menus", superadmin::menus::store);
                route.put("/menus/{menu}", superadmin::menus::update);
                route.delete("/menus/{menu}", superadmin::menus::destroy);
                route.post("/menus/{menu}/role-access", superadmin::menus::role_access);
                route.post("/menus/{menu}/user-access", superadmin::menus::user_access);
            });
        });

    // Tenant custom-domain catch-alls (registered last; they 404 on the
    // platform host because no tenant owns it).
    route.post("/contact", public::site::domain_contact);
    route.get("/seminar", public::site::domain_seminar_list);
    route.get("/seminar/{id}", public::site::domain_seminar_detail);
    route
        .post("/seminar/{id}", public::site::domain_seminar_register)
        .middleware(Throttle::per_minute(10).bucket("seminar-register"));
    route.get("/{page}", public::site::domain_page);
    route.get("/{page}/{article}", public::site::domain_article);

    route
        .fallback(async || laravel::abort(404))
        .without_middleware::<PreventRequestForgery>();
}
