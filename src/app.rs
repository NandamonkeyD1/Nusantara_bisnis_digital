use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, OgImage, OgType, TwitterCard};
use laravel::{Application, inertia, model};

use crate::http::middleware::{HandleInertiaRequests, with_security_headers};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_middleware(|middleware, _| {
            // Di belakang nginx (TLS termination) di VPS yang sama: percaya
            // X-Forwarded-* dari jaringan privat agar URL absolut https dan
            // IP klien benar. Port aplikasi hanya terikat 127.0.0.1.
            middleware.trust_proxies(["127.0.0.1", "172.16.0.0/12", "10.0.0.0/8", "192.168.0.0/16"]);
            // No trust_hosts allowlist: tenant custom domains must reach
            // the app so host->tenant resolution can serve their sites.
            // The host is only used for tenant lookup and canonical URLs.
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(with_security_headers);
            });
        })
        .with_head(|head, _| {
            head.defaults(
                Head::new()
                    .title("Nusantara Bisnis Digital — Website Company Profile untuk Bisnis Indonesia")
                    .description(
                        "Buat website company profile profesional tanpa coding: pilih template, isi profil perusahaan, publikasikan. Mulai Rp59.000/bulan dengan uji coba gratis 7 hari.",
                    )
                    .canonical()
                    .og_type(OgType::Website)
                    .og_site_name("Nusantara Bisnis Digital")
                    .og_locale("id_ID")
                    .og_image(
                        OgImage::new("/og/og-default.png")
                            .alt("Nusantara Bisnis Digital — website company profile tanpa coding"),
                    )
                    .twitter_card(TwitterCard::SummaryLargeImage),
            );
        })
}

pub fn create() -> Application {
    configure().create()
}
