use laravel::auth::Auth;
use laravel::model::create;
use laravel::prelude::*;
use laravel::view::Html;

use crate::models::{ContactMessage, Seminar, SiteRedirect, Tenant, User};
use crate::services::renderer::{self, LinkBase, SiteContext};
use crate::services::seminar::{self as seminar_service, RegistrationInput, RegistrationOutcome};
use crate::services::{notifications, settings};

#[laravel::query]
pub struct SiteQuery {
    pub preview: Option<String>,
    /// Override template khusus mode pratinjau (pemilik/Super Admin):
    /// melihat situs dalam template lain tanpa mengubah data.
    pub template: Option<String>,
}

fn html(body: String) -> Response {
    Html::raw(body).into_response()
}

fn text(body: String, content_type: &str) -> Response {
    body.with_header("content-type", content_type)
}

fn icon(bytes: &'static [u8], content_type: &str) -> Response {
    laravel::storage::Bytes::from_static(bytes)
        .with_header("content-type", content_type)
        .with_header("cache-control", "public, max-age=604800")
}

pub async fn favicon_ico() -> Response {
    icon(include_bytes!("../../../../public/favicon.ico"), "image/x-icon")
}

pub async fn favicon_32() -> Response {
    icon(include_bytes!("../../../../public/favicon-32x32.png"), "image/png")
}

pub async fn favicon_16() -> Response {
    icon(include_bytes!("../../../../public/favicon-16x16.png"), "image/png")
}

pub async fn apple_touch_icon() -> Response {
    icon(include_bytes!("../../../../public/apple-touch-icon.png"), "image/png")
}

pub async fn brand_logo_png() -> Response {
    icon(
        include_bytes!("../../../../public/logo-nusantara-bisnis-digital.png"),
        "image/png",
    )
}

pub async fn brand_logo_w96_png() -> Response {
    icon(
        include_bytes!("../../../../public/logo-nusantara-bisnis-digital-w96.png"),
        "image/png",
    )
}

pub async fn brand_logo_w192_png() -> Response {
    icon(
        include_bytes!("../../../../public/logo-nusantara-bisnis-digital-w192.png"),
        "image/png",
    )
}

pub async fn brand_logo_mark_png() -> Response {
    icon(
        include_bytes!("../../../../public/logo-nusantara-bisnis-digital-mark.png"),
        "image/png",
    )
}

pub async fn og_default_png() -> Response {
    icon(include_bytes!("../../../../public/og/og-default.png"), "image/png")
}

pub async fn og_harga_png() -> Response {
    icon(include_bytes!("../../../../public/og/og-harga.png"), "image/png")
}

pub async fn font_inter_400() -> Response {
    icon(include_bytes!("../../../../public/fonts/inter-latin-400-normal.woff2"), "font/woff2")
}

pub async fn font_inter_500() -> Response {
    icon(include_bytes!("../../../../public/fonts/inter-latin-500-normal.woff2"), "font/woff2")
}

pub async fn font_inter_600() -> Response {
    icon(include_bytes!("../../../../public/fonts/inter-latin-600-normal.woff2"), "font/woff2")
}

pub async fn font_inter_700() -> Response {
    icon(include_bytes!("../../../../public/fonts/inter-latin-700-normal.woff2"), "font/woff2")
}

pub async fn font_inter_800() -> Response {
    icon(include_bytes!("../../../../public/fonts/inter-latin-800-normal.woff2"), "font/woff2")
}

async fn tenant_by_slug(slug: &str) -> laravel::Result<Tenant> {
    Tenant::query()
        .filter(Tenant::slug.eq(slug))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

async fn tenant_by_host(host: &str) -> laravel::Result<Option<Tenant>> {
    let host = host.split(':').next().unwrap_or(host).to_lowercase();
    let tenant = Tenant::query().filter(Tenant::custom_domain.eq(host)).first().await?;
    // Custom domain hanya melayani situs publik setelah diverifikasi
    // Super Admin (spek §9); sebelum itu host diperlakukan sebagai
    // domain platform. Preview pemilik tetap lewat /s/{slug}?preview=1.
    Ok(tenant.filter(|tenant| tenant.domain_verified_at.is_some()))
}

struct PreviewAccess {
    allowed: bool,
    super_admin: bool,
}

async fn preview_access(auth: &Auth<User>, tenant: &Tenant, query: &SiteQuery) -> laravel::Result<PreviewAccess> {
    if query.preview.as_deref() != Some("1") {
        return Ok(PreviewAccess {
            allowed: false,
            super_admin: false,
        });
    }
    let Some(user) = auth.user().await? else {
        return Ok(PreviewAccess {
            allowed: false,
            super_admin: false,
        });
    };
    Ok(PreviewAccess {
        allowed: user.is_super_admin() || user.id == tenant.owner_user_id,
        super_admin: user.is_super_admin(),
    })
}

async fn preview_allowed(auth: &Auth<User>, tenant: &Tenant, query: &SiteQuery) -> laravel::Result<bool> {
    Ok(preview_access(auth, tenant, query).await?.allowed)
}

/// Halaman offline berbrand BND (keputusan B1): konten tenant tidak
/// bocor dan halaman ber-noindex, tetapi statusnya 503 — website ini
/// untuk sementara tidak tersedia, bukan halaman 200 yang terindeks
/// sebagai soft-404. Retry-After satu jam: pemilik dapat menerbitkan
/// atau mengaktifkan kembali websitenya kapan saja.
fn offline(tenant: &Tenant, message: &str, mode: &str) -> Response {
    html(renderer::render_offline(tenant, message, mode))
        .with_status(503)
        .with_header("retry-after", "3600")
}

/// Load a renderable context or the offline page. Draft websites and
/// expired tenants (past grace) are never public; preview sessions of the
/// owner / super admin bypass both gates.
async fn context_or_offline(tenant: Tenant, preview: bool) -> laravel::Result<Result<SiteContext, Response>> {
    context_or_offline_with_template(tenant, preview, None, false).await
}

async fn context_or_offline_with_template(
    tenant: Tenant,
    preview: bool,
    template_override: Option<&str>,
    allow_any_template: bool,
) -> laravel::Result<Result<SiteContext, Response>> {
    let Some(ctx) =
        renderer::load_context_with_template(tenant.clone(), preview, template_override, allow_any_template).await?
    else {
        return Ok(Err(offline(&tenant, "Website ini belum tersedia.", "auto")));
    };

    if preview {
        return Ok(Ok(ctx));
    }

    if !ctx.website.is_published {
        return Ok(Err(offline(
            &tenant,
            "Website ini belum diterbitkan oleh pemiliknya.",
            ctx.website.resolved_theme_mode(),
        )));
    }
    if !ctx.entitlement.state.website_online() {
        return Ok(Err(offline(
            &tenant,
            "Website ini sedang tidak aktif. Silakan hubungi pemilik usaha secara langsung.",
            ctx.website.resolved_theme_mode(),
        )));
    }
    Ok(Ok(ctx))
}

async fn redirect_for(tenant: &Tenant, from_path: &str, base: &LinkBase) -> laravel::Result<Option<Response>> {
    let redirect = SiteRedirect::query()
        .filter(SiteRedirect::tenant_id.eq(tenant.id) & SiteRedirect::from_path.eq(from_path))
        .first()
        .await?;
    Ok(redirect.map(|redirect| {
        let target = if redirect.to_path.is_empty() {
            format!("{}/", base.prefix)
        } else {
            format!("{}/{}", base.prefix, redirect.to_path)
        };
        Redirect::to(target).permanent().into_response()
    }))
}

async fn render_page_for(
    auth: &Auth<User>,
    request: &Request,
    tenant: Tenant,
    page_slug: Option<&str>,
    query: &SiteQuery,
) -> laravel::Result<Response> {
    let access = preview_access(auth, &tenant, query).await?;
    let preview = access.allowed;
    let on_custom_domain = tenant
        .custom_domain
        .as_deref()
        .is_some_and(|domain| domain == request.host().split(':').next().unwrap_or(""));
    let base = LinkBase::for_tenant(&tenant, &request.origin(), on_custom_domain);

    let ctx = match context_or_offline_with_template(
        tenant.clone(),
        preview,
        query.template.as_deref(),
        access.super_admin,
    )
    .await?
    {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };

    let page = match page_slug {
        None => ctx.home_page(),
        Some(slug) => ctx.page_by_slug(slug),
    };
    let Some(page) = page else {
        if let Some(slug) = page_slug {
            if let Some(response) = redirect_for(&tenant, slug, &base).await? {
                return Ok(response);
            }
        }
        return Err(laravel::abort(404));
    };

    Ok(html(renderer::render_page(&ctx, &base, page)))
}

pub async fn home(
    auth: Auth<User>,
    Params(slug): Params<String>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    render_page_for(&auth, &request, tenant, None, &query).await
}

pub async fn page(
    auth: Auth<User>,
    Params((slug, page_slug)): Params<(String, String)>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    render_page_for(&auth, &request, tenant, Some(&page_slug), &query).await
}

pub async fn article(
    auth: Auth<User>,
    Params((slug, page_slug, article_slug)): Params<(String, String, String)>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let access = preview_access(&auth, &tenant, &query).await?;
    let preview = access.allowed;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);

    let ctx = match context_or_offline_with_template(tenant, preview, query.template.as_deref(), access.super_admin).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };

    let Some(page) = ctx.page_by_slug(&page_slug) else {
        return Err(laravel::abort(404));
    };
    let Some(article) = ctx.articles.iter().find(|article| article.slug == article_slug) else {
        return Err(laravel::abort(404));
    };

    Ok(html(renderer::render_article(&ctx, &base, page, article)))
}

pub async fn sitemap(Params(slug): Params<String>, request: Request) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    let ctx = match context_or_offline(tenant, false).await? {
        Ok(ctx) => ctx,
        Err(_) => {
            return Ok(text(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></urlset>".to_owned(),
                "application/xml",
            ));
        }
    };
    // Sitemap adalah fitur paket (Business+); paket tanpa fitur ini
    // tidak melayani sitemap tenant (konsisten dengan sitemap platform).
    if !ctx.entitlement.has_feature("sitemap") {
        return Err(laravel::abort(404));
    }
    Ok(text(renderer::render_sitemap(&ctx, &base), "application/xml"))
}

pub async fn robots(Params(slug): Params<String>, request: Request) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    let ctx = match context_or_offline(tenant, false).await? {
        Ok(ctx) => ctx,
        Err(_) => return Ok(text("User-agent: *\nDisallow: /\n".to_owned(), "text/plain")),
    };
    Ok(text(renderer::render_robots(&ctx, &base), "text/plain"))
}

#[laravel::input]
pub struct ContactInput {
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    email: Option<String>,
    #[serde(default)]
    phone: Option<String>,
    #[serde(default)]
    message: Option<String>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn valid_email(value: &str) -> bool {
    let mut parts = value.split('@');
    match (parts.next(), parts.next(), parts.next()) {
        (Some(local), Some(domain), None) => {
            !local.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.')
        }
        _ => false,
    }
}

/// Validasi manual formulir kontak (Bahasa Indonesia). Mengembalikan
/// (field, pesan) error pertama, atau None bila lolos. Field dipakai
/// renderer untuk aria-invalid + fokus ke isian yang salah.
fn contact_error(input: &ContactInput) -> Option<(&'static str, String)> {
    let name = input.name.as_deref().unwrap_or("").trim();
    if name.is_empty() {
        return Some(("name", "Nama wajib diisi.".to_owned()));
    }
    if name.chars().count() > 120 {
        return Some(("name", "Nama maksimal 120 karakter.".to_owned()));
    }
    if let Some(email) = clean(input.email.clone()) {
        if email.chars().count() > 160 || !valid_email(&email) {
            return Some(("email", "Format email tidak valid.".to_owned()));
        }
    }
    if let Some(phone) = clean(input.phone.clone()) {
        if phone.chars().count() > 32 {
            return Some(("phone", "Nomor telepon maksimal 32 karakter.".to_owned()));
        }
    }
    let message = input.message.as_deref().unwrap_or("").trim();
    if message.is_empty() {
        return Some(("message", "Pesan wajib diisi.".to_owned()));
    }
    if message.chars().count() > 2000 {
        return Some(("message", "Pesan maksimal 2.000 karakter.".to_owned()));
    }
    None
}

async fn store_contact(tenant: Tenant, input: ContactInput, base: &LinkBase) -> laravel::Result<Response> {
    let ctx = match context_or_offline(tenant.clone(), false).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };

    if let Some((field, error)) = contact_error(&input) {
        // Tampilkan kembali halaman kontak dengan pesan error dan isian
        // sebelumnya (formulir HTML murni tidak membaca flash session).
        let feedback = renderer::ContactFeedback {
            error,
            field: Some(field),
            name: input.name.clone().unwrap_or_default(),
            email: input.email.clone().unwrap_or_default(),
            phone: input.phone.clone().unwrap_or_default(),
            message: input.message.clone().unwrap_or_default(),
        };
        let page = ctx
            .pages
            .iter()
            .find(|page| page.r#type == crate::models::PageType::Contact && page.is_active)
            .or_else(|| ctx.pages.iter().find(|page| page.is_home()));
        return match page {
            Some(page) => Ok(html(renderer::render_page_feedback(&ctx, base, page, Some(&feedback))).with_status(422)),
            None => Ok(html(renderer::render_contact_thanks(&ctx, base)).with_status(422)),
        };
    }

    let name = input.name.clone().unwrap_or_default();
    create!(ContactMessage {
        tenant_id: tenant.id,
        name: name.trim().to_owned(),
        email: clean(input.email.clone()),
        phone: clean(input.phone.clone()),
        message: input.message.clone().unwrap_or_default().trim().to_owned(),
    })
    .await?;

    notifications::notify_tenant(
        &tenant,
        "contact_message",
        "Pesan baru dari website",
        &format!("{} mengirim pesan melalui formulir kontak website Anda.", name.trim()),
        Some("/app/pesan"),
    )
    .await?;

    Ok(html(renderer::render_contact_thanks(&ctx, base)))
}

pub async fn contact(Params(slug): Params<String>, request: Request) -> laravel::Result<Response> {
    // Tenant dicek lebih dulu: slug tidak dikenal harus 404, bukan 422.
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    let input: ContactInput = request.parse()?;
    store_contact(tenant, input, &base).await
}

// ------------------------------------------------------- seminar publik

async fn seminar_cards(tenant: &Tenant) -> laravel::Result<Vec<renderer::SeminarCard>> {
    let mut cards = Vec::new();
    for seminar in seminar_service::open_upcoming(tenant.id).await? {
        let registered_count = seminar_service::registered_count(seminar.id).await?;
        cards.push(renderer::SeminarCard {
            seminar,
            registered_count,
        });
    }
    Ok(cards)
}

async fn render_seminar_list(tenant: Tenant, base: &LinkBase) -> laravel::Result<Response> {
    let ctx = match context_or_offline(tenant.clone(), false).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };
    // Fitur nonaktif: halaman tetap 200 dengan keadaan kosong yang
    // ramah (tautan lama/gelembung tidak menjadi 404 membingungkan).
    let cards = if ctx.website.seminar_enabled {
        seminar_cards(&tenant).await?
    } else {
        Vec::new()
    };
    Ok(html(renderer::render_seminar_list(&ctx, base, &cards)))
}

async fn own_public_seminar(tenant: &Tenant, id: u64) -> laravel::Result<Seminar> {
    Seminar::query()
        .filter(Seminar::id.eq(id) & Seminar::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

fn seminar_closed_message(ctx: &SiteContext, seminar: &Seminar, registered_count: u64) -> Option<&'static str> {
    if !ctx.website.seminar_enabled {
        Some("Pendaftaran seminar sedang tidak dibuka saat ini.")
    } else if !seminar.accepts_registrations() {
        Some("Pendaftaran seminar ini sudah ditutup.")
    } else if seminar.is_full(registered_count) {
        Some("Kuota peserta sudah penuh. Terima kasih atas minat Anda.")
    } else {
        None
    }
}

async fn render_seminar_detail(tenant: Tenant, base: &LinkBase, id: u64) -> laravel::Result<Response> {
    let ctx = match context_or_offline(tenant.clone(), false).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };
    let seminar = own_public_seminar(&tenant, id).await?;
    let registered_count = seminar_service::registered_count(seminar.id).await?;
    let closed = seminar_closed_message(&ctx, &seminar, registered_count);
    Ok(html(renderer::render_seminar_detail(
        &ctx,
        base,
        &seminar,
        registered_count,
        None,
        closed,
    )))
}

#[laravel::input]
pub struct SeminarInput {
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    business_name: Option<String>,
    #[serde(default)]
    address: Option<String>,
    #[serde(default)]
    whatsapp: Option<String>,
    #[serde(default)]
    email: Option<String>,
}

fn seminar_error(input: &SeminarInput) -> Option<(&'static str, String)> {
    let name = input.name.as_deref().unwrap_or("").trim();
    if name.is_empty() {
        return Some(("name", "Nama lengkap wajib diisi.".to_owned()));
    }
    if name.chars().count() > 120 {
        return Some(("name", "Nama lengkap maksimal 120 karakter.".to_owned()));
    }
    let business_name = input.business_name.as_deref().unwrap_or("").trim();
    if business_name.is_empty() {
        return Some(("business_name", "Nama usaha wajib diisi.".to_owned()));
    }
    if business_name.chars().count() > 160 {
        return Some(("business_name", "Nama usaha maksimal 160 karakter.".to_owned()));
    }
    let address = input.address.as_deref().unwrap_or("").trim();
    if address.is_empty() {
        return Some(("address", "Alamat wajib diisi.".to_owned()));
    }
    if address.chars().count() > 500 {
        return Some(("address", "Alamat maksimal 500 karakter.".to_owned()));
    }
    let whatsapp = input.whatsapp.as_deref().unwrap_or("").trim();
    if whatsapp.is_empty() {
        return Some(("whatsapp", "Nomor WhatsApp wajib diisi.".to_owned()));
    }
    if whatsapp.chars().count() > 32 || !seminar_service::valid_whatsapp(whatsapp) {
        return Some((
            "whatsapp",
            "Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx.".to_owned(),
        ));
    }
    let email = input.email.as_deref().unwrap_or("").trim();
    if email.is_empty() {
        return Some(("email", "Email wajib diisi.".to_owned()));
    }
    if email.chars().count() > 160 || !valid_email(email) {
        return Some(("email", "Format email tidak valid.".to_owned()));
    }
    None
}

fn seminar_feedback(input: &SeminarInput, field: Option<&'static str>, error: String) -> renderer::SeminarFeedback {
    renderer::SeminarFeedback {
        error,
        field,
        name: input.name.clone().unwrap_or_default(),
        business_name: input.business_name.clone().unwrap_or_default(),
        address: input.address.clone().unwrap_or_default(),
        whatsapp: input.whatsapp.clone().unwrap_or_default(),
        email: input.email.clone().unwrap_or_default(),
    }
}

async fn store_seminar_registration(
    tenant: Tenant,
    base: &LinkBase,
    id: u64,
    input: SeminarInput,
) -> laravel::Result<Response> {
    let ctx = match context_or_offline(tenant.clone(), false).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };
    let seminar = own_public_seminar(&tenant, id).await?;
    let registered_count = seminar_service::registered_count(seminar.id).await?;

    let reject = |field: Option<&'static str>, error: String| {
        let feedback = seminar_feedback(&input, field, error);
        html(renderer::render_seminar_detail(
            &ctx,
            base,
            &seminar,
            registered_count,
            Some(&feedback),
            None,
        ))
        .with_status(422)
    };

    if let Some((field, error)) = seminar_error(&input) {
        return Ok(reject(Some(field), error));
    }
    if !ctx.website.seminar_enabled {
        return Ok(reject(
            None,
            "Pendaftaran seminar sedang tidak dibuka saat ini.".to_owned(),
        ));
    }

    let registration_input = RegistrationInput {
        name: input.name.clone().unwrap_or_default().trim().to_owned(),
        business_name: input.business_name.clone().unwrap_or_default().trim().to_owned(),
        address: input.address.clone().unwrap_or_default().trim().to_owned(),
        whatsapp: input.whatsapp.clone().unwrap_or_default().trim().to_owned(),
        email: input
            .email
            .clone()
            .unwrap_or_default()
            .trim()
            .to_lowercase(),
    };
    let participant_name = registration_input.name.clone();
    let participant_email = registration_input.email.clone();

    let registration = match seminar_service::register(&tenant, seminar.id, registration_input).await? {
        RegistrationOutcome::Created(registration) => registration,
        RegistrationOutcome::Closed => {
            return Ok(reject(None, "Pendaftaran seminar ini sudah ditutup.".to_owned()));
        }
        RegistrationOutcome::Full => {
            return Ok(reject(None, "Kuota peserta sudah penuh.".to_owned()));
        }
        RegistrationOutcome::Duplicate => {
            return Ok(reject(
                Some("email"),
                "Email atau nomor WhatsApp ini sudah terdaftar sebagai peserta seminar ini.".to_owned(),
            ));
        }
    };

    notifications::notify_tenant(
        &tenant,
        "seminar_registration",
        "Pendaftaran seminar baru",
        &format!(
            "{} ({}) mendaftar seminar \"{}\".",
            registration.name, registration.business_name, seminar.title
        ),
        Some(&format!("/app/seminar/{}/peserta", seminar.id)),
    )
    .await?;

    // Email konfirmasi hanya bila transport benar-benar mengirim;
    // kegagalan kirim tidak menggagalkan pendaftaran yang sudah sah.
    let mut email_sent = false;
    if settings::email_delivery_configured() {
        let location = seminar
            .location
            .as_deref()
            .filter(|value| !value.trim().is_empty())
            .map(|value| format!("\nLokasi: {value}"))
            .unwrap_or_default();
        let body = format!(
            "Halo {participant_name},\n\nPendaftaran Anda sebagai peserta seminar berikut sudah kami terima:\n\nSeminar: {}\nWaktu: {}{location}\nPenyelenggara: {}\n\nSimpan email ini sebagai bukti pendaftaran. Sampai jumpa di seminar!\n",
            seminar.title,
            seminar_service::format_datetime_id(&seminar.starts_at),
            tenant.company_name,
        );
        use laravel::mail::{self, Message};
        match mail::to(participant_email.as_str())
            .send(
                Message::new()
                    .subject(format!("Pendaftaran Seminar: {}", seminar.title))
                    .text(body),
            )
            .await
        {
            Ok(_) => email_sent = true,
            Err(error) => {
                tracing::error!(%error, seminar_id = seminar.id, "email konfirmasi seminar gagal dikirim");
            }
        }
    }

    Ok(html(renderer::render_seminar_thanks(
        &ctx,
        base,
        &seminar,
        email_sent,
    )))
}

pub async fn seminar_list(Params(slug): Params<String>, request: Request) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    render_seminar_list(tenant, &base).await
}

pub async fn seminar_detail(
    Params((slug, id)): Params<(String, u64)>,
    request: Request,
) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    render_seminar_detail(tenant, &base, id).await
}

pub async fn seminar_register(
    Params((slug, id)): Params<(String, u64)>,
    request: Request,
) -> laravel::Result<Response> {
    let tenant = tenant_by_slug(&slug).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), false);
    let input: SeminarInput = request.parse()?;
    store_seminar_registration(tenant, &base, id, input).await
}

pub async fn domain_seminar_list(request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    render_seminar_list(tenant, &base).await
}

pub async fn domain_seminar_detail(Params(id): Params<u64>, request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    render_seminar_detail(tenant, &base, id).await
}

pub async fn domain_seminar_register(Params(id): Params<u64>, request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    let input: SeminarInput = request.parse()?;
    store_seminar_registration(tenant, &base, id, input).await
}

/// Root dispatch: tenant custom domains render the tenant home page,
/// the platform host renders the BND landing page.
pub async fn root(auth: Auth<User>, Query(query): Query<SiteQuery>, request: Request) -> laravel::Result<Response> {
    if let Some(tenant) = tenant_by_host(&request.host()).await? {
        return render_page_for(&auth, &request, tenant, None, &query).await;
    }
    super::landing::index().await
}

// ---------------------------------------------------------- custom domains

/// Fallback for hosts that are not the platform domain: resolve the
/// tenant by verified custom domain and render at the root path space.
pub async fn domain_home(
    auth: Auth<User>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    render_page_for(&auth, &request, tenant, None, &query).await
}

pub async fn domain_page(
    auth: Auth<User>,
    Params(page_slug): Params<String>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    render_page_for(&auth, &request, tenant, Some(&page_slug), &query).await
}

pub async fn domain_article(
    auth: Auth<User>,
    Params((page_slug, article_slug)): Params<(String, String)>,
    Query(query): Query<SiteQuery>,
    request: Request,
) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let preview = preview_allowed(&auth, &tenant, &query).await?;
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    let ctx = match context_or_offline(tenant, preview).await? {
        Ok(ctx) => ctx,
        Err(response) => return Ok(response),
    };
    let Some(page) = ctx.page_by_slug(&page_slug) else {
        return Err(laravel::abort(404));
    };
    let Some(article) = ctx.articles.iter().find(|article| article.slug == article_slug) else {
        return Err(laravel::abort(404));
    };
    Ok(html(renderer::render_article(&ctx, &base, page, article)))
}

pub async fn domain_sitemap(request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    let ctx = match context_or_offline(tenant, false).await? {
        Ok(ctx) => ctx,
        Err(_) => {
            return Ok(text(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></urlset>".to_owned(),
                "application/xml",
            ));
        }
    };
    if !ctx.entitlement.has_feature("sitemap") {
        return Err(laravel::abort(404));
    }
    Ok(text(renderer::render_sitemap(&ctx, &base), "application/xml"))
}

pub async fn domain_robots(request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    let ctx = match context_or_offline(tenant, false).await? {
        Ok(ctx) => ctx,
        Err(_) => return Ok(text("User-agent: *\nDisallow: /\n".to_owned(), "text/plain")),
    };
    Ok(text(renderer::render_robots(&ctx, &base), "text/plain"))
}

pub async fn domain_contact(request: Request) -> laravel::Result<Response> {
    let Some(tenant) = tenant_by_host(&request.host()).await? else {
        return Err(laravel::abort(404));
    };
    let base = LinkBase::for_tenant(&tenant, &request.origin(), true);
    let input: ContactInput = request.parse()?;
    store_contact(tenant, input, &base).await
}

// ------------------------------------------------------------ legacy URLs

pub async fn legacy_catalog() -> laravel::Result<Redirect> {
    Ok(Redirect::to("/").permanent())
}

pub async fn legacy_umkm(Params(slug): Params<String>) -> laravel::Result<Redirect> {
    Ok(Redirect::to(format!("/s/{slug}")).permanent())
}

// ------------------------------------------------------- platform SEO files

pub async fn platform_sitemap(request: Request) -> laravel::Result<Response> {
    // On a tenant custom domain, /sitemap.xml belongs to the tenant.
    if tenant_by_host(&request.host()).await?.is_some() {
        return domain_sitemap(request).await;
    }

    let origin = request.origin();
    // Sitemapindex yang valid: hanya berisi entri <sitemap> ke berkas
    // sitemap lain (halaman platform + sitemap tenant berfitur sitemap).
    let mut entries = format!("<sitemap><loc>{origin}/sitemap-platform.xml</loc></sitemap>\n");

    let tenants = Tenant::query()
        .filter(Tenant::status.eq(crate::models::TenantStatus::Active))
        .get()
        .await?;
    for tenant in tenants {
        if let Ok(Ok(ctx)) = context_or_offline(tenant.clone(), false).await {
            if ctx.entitlement.has_feature("sitemap") {
                entries.push_str(&format!(
                    "<sitemap><loc>{}{}/sitemap.xml</loc></sitemap>\n",
                    origin,
                    tenant.site_path()
                ));
            }
        }
    }

    Ok(text(
        format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n{entries}</sitemapindex>"
        ),
        "application/xml",
    ))
}

/// URL set halaman platform sendiri (anak dari sitemapindex platform).
pub async fn platform_pages_sitemap(request: Request) -> laravel::Result<Response> {
    if tenant_by_host(&request.host()).await?.is_some() {
        return Err(laravel::abort(404));
    }
    let origin = request.origin();
    let mut urls = String::new();
    for path in ["/", "/harga"] {
        urls.push_str(&format!("<url><loc>{origin}{path}</loc></url>\n"));
    }
    Ok(text(
        format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n{urls}</urlset>"
        ),
        "application/xml",
    ))
}

pub async fn platform_robots(request: Request) -> laravel::Result<Response> {
    if tenant_by_host(&request.host()).await?.is_some() {
        return domain_robots(request).await;
    }
    let origin = request.origin();
    Ok(text(
        format!("User-agent: *\nAllow: /\nDisallow: /app/\nDisallow: /superadmin/\nSitemap: {origin}/sitemap.xml\n"),
        "text/plain",
    ))
}
