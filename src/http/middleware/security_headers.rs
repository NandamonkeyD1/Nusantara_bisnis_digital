use laravel::http::{Next, middleware};
use laravel::prelude::*;

/// Header keamanan + normalisasi trailing-slash untuk semua respons web.
///
/// - HSTS: paksa HTTPS (produksi selalu di belakang TLS).
/// - Referrer-Policy: jangan bocorkan URL halaman ke situs luar.
/// - CSP: batasi sumber skrip/gaya/gambar; `unsafe-inline` tetap
///   dibutuhkan payload Inertia + gaya inline Astryx/renderer.
/// - GET dengan trailing-slash (selain root) diarahkan 301 ke bentuk
///   kanonik tanpa slash agar tidak ada URL duplikat.
#[middleware]
pub async fn with_security_headers(request: Request, next: Next) -> Response {
    let path = request.path().to_owned();
    let is_get = request.method().as_str() == "GET";
    if is_get && path.len() > 1 && path.ends_with('/') {
        let trimmed = path.trim_end_matches('/');
        let target = match request.uri().query() {
            Some(query) if !query.is_empty() => format!("{trimmed}?{query}"),
            _ => trimmed.to_owned(),
        };
        return Redirect::to(target).permanent().into_response();
    }

    next.run(request)
        .await
        .with_header("strict-transport-security", "max-age=31536000; includeSubDomains")
        .with_header("referrer-policy", "strict-origin-when-cross-origin")
        .with_header(
            "content-security-policy",
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.bunny.net https://fonts.googleapis.com; font-src 'self' https://fonts.bunny.net https://fonts.gstatic.com data:; img-src 'self' data: https:; frame-src 'self' https://www.google.com https://maps.google.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
        )
        .with_header("permissions-policy", "camera=(), microphone=(), geolocation=()")
}
