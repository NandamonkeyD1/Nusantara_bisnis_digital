use app::models::{
    Addon, ContactMessage, Invoice, InvoiceStatus, Notification, Package, Page, PageType, Product, Section,
    SectionType, Service, SiteRedirect, Subscription, SubscriptionStatus, Tenant, User, UserRole, Website,
};
use app::services::{billing, entitlements, menus, provisioning, settings};
use laravel::http::client::Attachment;
use laravel::model::{create, update};
use laravel::testing::prelude::*;

async fn seed_all() -> laravel::Result<()> {
    app::seeders::bnd::bnd().await?;
    menus::seed_menus().await?;
    Ok(())
}

async fn make_tenant(company: &str) -> laravel::Result<(User, Tenant)> {
    let user = create!(User::factory() { password: "password" }).await?;
    let tenant = provisioning::provision_tenant(&user, company, Some("081200000000")).await?;
    Ok((user, tenant))
}

async fn super_admin() -> laravel::Result<User> {
    create!(User::factory().super_admin() { password: "password" }).await
}

async fn publish(app: &Application, user: &User) {
    app.post("/app/tampilan/publish")
        .acting_as(user)
        .await
        .assert_redirect();
}

async fn create_service(app: &Application, user: &User, name: &str) {
    app.post("/app/konten/layanan")
        .acting_as(user)
        .form([("name", name), ("is_active", "1")])
        .await
        .assert_redirect();
}

async fn service_count(tenant_id: u64) -> laravel::Result<u64> {
    Service::query().filter(Service::tenant_id.eq(tenant_id)).count().await
}

async fn create_product(app: &Application, user: &User, name: &str) {
    app.post("/app/konten/produk")
        .acting_as(user)
        .form([
            ("name", name),
            ("category", "Paket"),
            ("price_label", "Rp50.000"),
            ("is_active", "1"),
        ])
        .await
        .assert_redirect();
}

async fn product_count(tenant_id: u64) -> laravel::Result<u64> {
    Product::query().filter(Product::tenant_id.eq(tenant_id)).count().await
}

async fn checkout_package(app: &Application, user: &User, package_slug: &str, period: i32) -> laravel::Result<Invoice> {
    let package = Package::query()
        .filter(Package::slug.eq(package_slug))
        .first()
        .await?
        .expect("package seeded");

    let response = app
        .post("/app/langganan/checkout")
        .acting_as(user)
        .form([
            ("package_id", package.id.to_string()),
            ("period_months", period.to_string()),
        ])
        .await;
    response.assert_redirect();

    let invoice = Invoice::query()
        .filter(
            Invoice::tenant_id.eq(Tenant::query()
                .filter(Tenant::owner_user_id.eq(user.id))
                .first()
                .await?
                .expect("tenant")
                .id),
        )
        .order_by(Invoice::id.desc())
        .first()
        .await?
        .expect("invoice created");
    Ok(invoice)
}

async fn pay_and_verify(app: &Application, user: &User, sa: &User, invoice: &Invoice) {
    app.post(format!("/app/langganan/invoice/{}/proof", invoice.id))
        .acting_as(user)
        .attach("proof", Attachment::fake_image("bukti.png", 64, 64))
        .await
        .assert_redirect();

    app.post(format!("/superadmin/invoices/{}/verify", invoice.id))
        .acting_as(sa)
        .await
        .assert_redirect();
}

#[laravel::test]
async fn registration_provisions_tenant_with_trial(app: Application) -> laravel::Result<()> {
    seed_all().await?;

    app.post("/register")
        .form([
            ("name", "Pemilik Baru"),
            ("email", "pemilik@contoh.id"),
            ("phone", "081298765432"),
            ("company_name", "PT Nusantara Uji"),
            ("password", "password"),
            ("password_confirmation", "password"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    let user = User::query()
        .filter(User::email.eq("pemilik@contoh.id"))
        .first()
        .await?
        .expect("user created");
    let tenant = Tenant::query()
        .filter(Tenant::owner_user_id.eq(user.id))
        .first()
        .await?
        .expect("tenant provisioned");
    assert_eq!(tenant.slug, "pt-nusantara-uji");

    let entitlement = entitlements::entitlement(&tenant).await?;
    assert!(matches!(entitlement.state, entitlements::AccessState::Trial { .. }));
    assert_eq!(entitlement.package.as_ref().map(|p| p.slug.as_str()), Some("starter"));

    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website created");
    assert!(!website.is_published);

    // Draft website is not public yet: offline page with a 503.
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_status(503)
        .assert_see("belum diterbitkan");

    // Dashboard renders, but publishing waits for email verification.
    app.get("/app/dashboard").acting_as(&user).await.assert_ok();
    app.post("/app/tampilan/publish")
        .acting_as(&user)
        .await
        .assert_redirect_to("/verify-email");
    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website created");
    assert!(!website.is_published);

    // After verification, publish makes the site public.
    let mut user = user;
    update!(user {
        email_verified_at: Some(laravel::now().timestamp())
    })
    .await?;
    publish(&app, &user).await;
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_see("PT Nusantara Uji");

    Ok(())
}

#[laravel::test]
async fn tenant_isolation_blocks_cross_tenant_access(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user_a, tenant_a) = make_tenant("PT Alpha").await?;
    let (user_b, _tenant_b) = make_tenant("PT Beta").await?;

    create_service(&app, &user_a, "Layanan Alpha").await;
    let service = Service::query()
        .filter(Service::tenant_id.eq(tenant_a.id))
        .first()
        .await?
        .expect("service exists");

    // Tenant B cannot update or delete tenant A's service.
    app.post(format!("/app/konten/layanan/{}", service.id))
        .acting_as(&user_b)
        .form([("name", "Dibajak"), ("is_active", "1")])
        .await
        .assert_not_found();
    app.delete(format!("/app/konten/layanan/{}", service.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();

    let untouched = Service::find_or_fail(service.id).await?;
    assert_eq!(untouched.name, "Layanan Alpha");

    // Tenant B cannot open tenant A's invoice.
    let invoice = checkout_package(&app, &user_a, "business", 1).await?;
    app.get(format!("/app/langganan/invoice/{}", invoice.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();
    app.get(format!("/app/langganan/invoice/{}", invoice.id))
        .acting_as(&user_a)
        .await
        .assert_ok();

    // Tenant B cannot edit tenant A's pages.
    let page = Page::query()
        .filter(Page::tenant_id.eq(tenant_a.id))
        .first()
        .await?
        .expect("page exists");
    app.post(format!("/app/konten/halaman/{}", page.id))
        .acting_as(&user_b)
        .form([
            ("type", "custom"),
            ("title", "Dibajak"),
            ("is_active", "1"),
            ("is_indexable", "1"),
        ])
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn starter_quota_blocks_and_addon_raises_it_after_verification(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, tenant) = make_tenant("PT Kuota").await?;

    // Starter allows 5 services.
    for i in 1..=5 {
        create_service(&app, &user, &format!("Layanan {i}")).await;
    }
    assert_eq!(service_count(tenant.id).await?, 5);

    // The 6th is blocked with the quota message.
    app.post("/app/konten/layanan")
        .acting_as(&user)
        .from("/app/konten/layanan")
        .form([("name", "Layanan 6"), ("is_active", "1")])
        .await
        .assert_redirect_to("/app/konten/layanan");
    assert_eq!(service_count(tenant.id).await?, 5);
    let blocked = entitlements::guard_create(&tenant, "services").await?;
    assert_eq!(
        blocked.err().as_deref(),
        Some("Kuota layanan sudah penuh (5 dari 5). Upgrade paket atau beli add-on untuk menambah kuota.")
    );

    // Buy Extra Service (+10). Before verification the quota must not move.
    let addon = Addon::query()
        .filter(Addon::slug.eq("extra-service"))
        .first()
        .await?
        .expect("addon seeded");
    app.post("/app/langganan/checkout")
        .acting_as(&user)
        .form([
            ("addon_ids[]", addon.id.to_string()),
            ("addon_periods[]", "1".to_string()),
        ])
        .await
        .assert_redirect();

    let invoice = Invoice::query()
        .filter(Invoice::tenant_id.eq(tenant.id))
        .order_by(Invoice::id.desc())
        .first()
        .await?
        .expect("invoice created");
    assert_eq!(invoice.status, InvoiceStatus::PendingPayment);

    app.post("/app/konten/layanan")
        .acting_as(&user)
        .from("/app/konten/layanan")
        .form([("name", "Layanan 6"), ("is_active", "1")])
        .await
        .assert_redirect_to("/app/konten/layanan");
    assert_eq!(service_count(tenant.id).await?, 5);
    let blocked = entitlements::guard_create(&tenant, "services").await?;
    assert_eq!(
        blocked.err().as_deref(),
        Some("Kuota layanan sudah penuh (5 dari 5). Upgrade paket atau beli add-on untuk menambah kuota.")
    );

    // Pay + verify: quota becomes 15.
    pay_and_verify(&app, &user, &sa, &invoice).await;

    let verified = Invoice::find_or_fail(invoice.id).await?;
    assert_eq!(verified.status, InvoiceStatus::Verified);

    for i in 6..=15 {
        create_service(&app, &user, &format!("Layanan {i}")).await;
    }
    assert_eq!(service_count(tenant.id).await?, 15);

    app.post("/app/konten/layanan")
        .acting_as(&user)
        .from("/app/konten/layanan")
        .form([("name", "Layanan 16"), ("is_active", "1")])
        .await
        .assert_redirect_to("/app/konten/layanan");
    assert_eq!(service_count(tenant.id).await?, 15);
    let blocked = entitlements::guard_create(&tenant, "services").await?;
    assert_eq!(
        blocked.err().as_deref(),
        Some("Kuota layanan sudah penuh (15 dari 15). Upgrade paket atau beli add-on untuk menambah kuota.")
    );

    Ok(())
}

#[laravel::test]
async fn unverified_invoice_does_not_activate_and_verification_extends(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, tenant) = make_tenant("PT Aktivasi").await?;

    // Trial = Starter. Buying Business must not activate before verification.
    let invoice = checkout_package(&app, &user, "business", 1).await?;
    let entitlement = entitlements::entitlement(&tenant).await?;
    assert_eq!(entitlement.package.as_ref().map(|p| p.slug.as_str()), Some("starter"));
    assert!(matches!(entitlement.state, entitlements::AccessState::Trial { .. }));

    pay_and_verify(&app, &user, &sa, &invoice).await;

    let entitlement = entitlements::entitlement(&tenant).await?;
    assert_eq!(entitlement.package.as_ref().map(|p| p.slug.as_str()), Some("business"));
    assert!(matches!(entitlement.state, entitlements::AccessState::Active { .. }));
    let first_ends_at = entitlement.subscription.expect("subscription").ends_at;

    // Renewal extends from the current end date, not from today.
    let renewal = checkout_package(&app, &user, "business", 1).await?;
    pay_and_verify(&app, &user, &sa, &renewal).await;

    let entitlement = entitlements::entitlement(&tenant).await?;
    let second_ends_at = entitlement.subscription.expect("subscription").ends_at;
    assert!(second_ends_at > first_ends_at);
    let added_days = second_ends_at.diff_in_days(&first_ends_at).abs();
    assert!(
        (27..=32).contains(&added_days),
        "renewal should add ~1 month, added {added_days} days"
    );

    Ok(())
}

#[laravel::test]
async fn rejected_proof_can_be_reuploaded(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, tenant) = make_tenant("PT Tolak").await?;

    let invoice = checkout_package(&app, &user, "business", 1).await?;
    app.post(format!("/app/langganan/invoice/{}/proof", invoice.id))
        .acting_as(&user)
        .attach("proof", Attachment::fake_image("bukti.png", 64, 64))
        .await
        .assert_redirect();

    app.post(format!("/superadmin/invoices/{}/reject", invoice.id))
        .acting_as(&sa)
        .form([("reason", "Bukti tidak terbaca")])
        .await
        .assert_redirect();

    let rejected = Invoice::find_or_fail(invoice.id).await?;
    assert_eq!(rejected.status, InvoiceStatus::Rejected);
    assert_eq!(rejected.rejection_reason.as_deref(), Some("Bukti tidak terbaca"));

    // Still not activated.
    let entitlement = entitlements::entitlement(&tenant).await?;
    assert_eq!(entitlement.package.as_ref().map(|p| p.slug.as_str()), Some("starter"));

    // Re-upload works and verification then activates.
    pay_and_verify(&app, &user, &sa, &invoice).await;
    let entitlement = entitlements::entitlement(&tenant).await?;
    assert_eq!(entitlement.package.as_ref().map(|p| p.slug.as_str()), Some("business"));

    Ok(())
}

#[laravel::test]
async fn payment_proof_is_private_to_owner_and_super_admin(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, _tenant) = make_tenant("PT Bukti Privat").await?;
    let (other, _other_tenant) = make_tenant("PT Bukti Lain").await?;

    let invoice = checkout_package(&app, &user, "business", 1).await?;
    app.post(format!("/app/langganan/invoice/{}/proof", invoice.id))
        .acting_as(&user)
        .attach("proof", Attachment::fake_image("bukti.png", 64, 64))
        .await
        .assert_redirect();

    let proof_path = Invoice::find_or_fail(invoice.id)
        .await?
        .proof_path
        .expect("proof stored");

    // The file lives on the private disk, not the public one.
    assert!(
        laravel::storage::disk("local")?.exists(&proof_path).await?,
        "proof must be stored on the private disk"
    );
    assert!(
        !laravel::storage::disk("public")?.exists(&proof_path).await?,
        "proof must not be on the public disk"
    );

    // Owner and super admin can read it; another tenant and guests cannot.
    app.get(format!("/proofs/invoice/{}", invoice.id))
        .acting_as(&user)
        .await
        .assert_ok();
    app.get(format!("/proofs/invoice/{}", invoice.id))
        .acting_as(&sa)
        .await
        .assert_ok();
    app.get(format!("/proofs/invoice/{}", invoice.id))
        .acting_as(&other)
        .await
        .assert_not_found();
    app.get(format!("/proofs/invoice/{}", invoice.id))
        .await
        .assert_redirect();

    Ok(())
}

#[laravel::test]
async fn trial_expiry_uses_grace_then_goes_offline(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Tenggang").await?;
    publish(&app, &user).await;

    let mut subscription = Subscription::query()
        .filter(Subscription::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("trial subscription");
    assert_eq!(subscription.status, SubscriptionStatus::Trial);

    // Trial ended yesterday: inside the 7-day grace window the site stays
    // online but the editor locks.
    let now = laravel::now().timestamp();
    update!(subscription {
        ends_at: now.clone().minus(1.days()),
        trial_ends_at: Some(now.clone().minus(1.days())),
    })
    .await?;

    let entitlement = entitlements::entitlement(&tenant).await?;
    assert!(matches!(entitlement.state, entitlements::AccessState::Grace { .. }));
    assert!(!entitlement.state.can_edit());
    assert!(entitlement.state.website_online());

    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_see("PT Tenggang");
    // The editor is locked with an explanatory flash, not a bare error.
    app.post("/app/konten/layanan")
        .acting_as(&user)
        .from("/app/konten/layanan")
        .form([("name", "Tidak Bisa"), ("is_active", "1")])
        .await
        .assert_redirect_to("/app/konten/layanan");
    assert_eq!(service_count(tenant.id).await?, 0);
    let blocked = entitlements::guard_create(&tenant, "services").await?;
    assert_eq!(
        blocked.err().as_deref(),
        Some("Langganan Anda tidak aktif. Perpanjang paket untuk kembali mengedit konten.")
    );

    // Billing stays reachable while locked.
    app.get("/app/langganan").acting_as(&user).await.assert_ok();

    // Past grace: the public site goes offline.
    update!(subscription {
        ends_at: now.clone().minus(10.days()),
        trial_ends_at: Some(now.minus(10.days())),
    })
    .await?;

    let entitlement = entitlements::entitlement(&tenant).await?;
    assert!(matches!(entitlement.state, entitlements::AccessState::Expired));
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_status(503)
        .assert_see("sedang tidak aktif");

    Ok(())
}

#[laravel::test]
async fn renderer_serves_only_published_with_seo_files(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT SEO Uji").await?;

    // Set website meta, then publish.
    app.post("/app/seo")
        .acting_as(&user)
        .form([
            ("meta_title", "PT SEO Uji — Jasa Uji"),
            ("meta_description", "Deskripsi SEO PT SEO Uji"),
        ])
        .await
        .assert_redirect();
    publish(&app, &user).await;

    let home = app.get(format!("/s/{}", tenant.slug)).await;
    home.assert_ok()
        .assert_see("PT SEO Uji — Jasa Uji")
        .assert_see("Deskripsi SEO PT SEO Uji")
        .assert_see("application/ld+json");

    // Active pages render; inactive pages 404.
    app.get(format!("/s/{}/tentang-kami", tenant.slug)).await.assert_ok();
    app.get(format!("/s/{}/artikel", tenant.slug)).await.assert_not_found();
    app.get(format!("/s/{}/tidak-ada", tenant.slug))
        .await
        .assert_not_found();

    // Sitemap is a Business+ feature: the Starter trial gets a 404 and
    // robots must not reference a sitemap that does not exist.
    app.get(format!("/s/{}/sitemap.xml", tenant.slug))
        .await
        .assert_not_found();
    let robots = app.get(format!("/s/{}/robots.txt", tenant.slug)).await;
    robots.assert_ok();
    assert!(!robots.text().contains("Sitemap:"));

    // After upgrading to Business, the sitemap lists indexable pages
    // only and robots points at it.
    let sa = super_admin().await?;
    let invoice = checkout_package(&app, &user, "business", 1).await?;
    pay_and_verify(&app, &user, &sa, &invoice).await;

    let sitemap = app.get(format!("/s/{}/sitemap.xml", tenant.slug)).await;
    sitemap.assert_ok().assert_see("tentang-kami");
    assert!(!sitemap.text().contains("/artikel<"));

    app.get(format!("/s/{}/robots.txt", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Sitemap:");

    // Preview requires the owner session.
    app.post("/app/tampilan/publish")
        .acting_as(&user)
        .await
        .assert_redirect();
    app.get(format!("/s/{}?preview=1", tenant.slug))
        .await
        .assert_see("belum diterbitkan");
    app.get(format!("/s/{}?preview=1", tenant.slug))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("PT SEO Uji");

    Ok(())
}

#[laravel::test]
async fn slug_change_creates_a_301_redirect(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Slug").await?;
    publish(&app, &user).await;

    let about = Page::query()
        .filter(Page::tenant_id.eq(tenant.id) & Page::slug.eq("tentang-kami"))
        .first()
        .await?
        .expect("about page");

    app.post(format!("/app/konten/halaman/{}", about.id))
        .acting_as(&user)
        .form([
            ("type", "about"),
            ("title", "Tentang Kami"),
            ("slug", "profil-perusahaan"),
            ("is_active", "1"),
            ("is_indexable", "1"),
        ])
        .await
        .assert_redirect();

    let redirect = SiteRedirect::query()
        .filter(SiteRedirect::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("redirect stored");
    assert_eq!(redirect.from_path, "tentang-kami");
    assert_eq!(redirect.to_path, "profil-perusahaan");

    app.get(format!("/s/{}/tentang-kami", tenant.slug))
        .await
        .assert_redirect_to(format!("/s/{}/profil-perusahaan", tenant.slug));
    app.get(format!("/s/{}/profil-perusahaan", tenant.slug))
        .await
        .assert_ok();

    Ok(())
}

#[laravel::test]
async fn price_change_applies_to_new_invoices_only(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, _tenant) = make_tenant("PT Harga").await?;

    let before = checkout_package(&app, &user, "business", 1).await?;
    assert_eq!(before.total, 119_000);

    // Super Admin raises the Business monthly price.
    let business = Package::query()
        .filter(Package::slug.eq("business"))
        .first()
        .await?
        .expect("business package");
    app.post(format!("/superadmin/packages/{}", business.id))
        .acting_as(&sa)
        .form([
            ("name", "Business"),
            ("tagline", "Website lebih lengkap"),
            ("price_1m", "129000"),
            ("price_3m", "319000"),
            ("price_6m", "599000"),
            ("price_12m", "1190000"),
            ("max_pages", "10"),
            ("max_services", "15"),
            ("max_products", "15"),
            ("max_portfolios", "15"),
            ("max_galleries", "30"),
            ("max_testimonials", "10"),
            ("max_articles", "10"),
            ("max_sections", "12"),
            ("custom_color", "1"),
            ("custom_font", "1"),
            ("custom_domain", "1"),
            ("per_page_seo", "1"),
            ("open_graph", "1"),
            ("sitemap", "1"),
            ("page_slug", "1"),
            ("custom_banner", "1"),
            ("premium_hero", "1"),
            ("template_tier", "business"),
            ("is_active", "1"),
            ("sort_order", "20"),
        ])
        .await
        .assert_redirect();

    let after = checkout_package(&app, &user, "business", 1).await?;
    assert_eq!(after.total, 129_000);

    // The earlier invoice keeps its snapshot.
    let before_again = Invoice::find_or_fail(before.id).await?;
    assert_eq!(before_again.total, 119_000);

    // Landing renders with the new catalog.
    app.get("/").await.assert_ok();
    app.get("/harga").await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn login_meta_is_unique_vs_home(app: Application) -> laravel::Result<()> {
    seed_all().await?;

    // Jury7: /login mewarisi judul+deskripsi beranda verbatim.
    let home = app.get("/").await;
    home.assert_ok();
    let login = app.get("/login").await;
    login.assert_ok();
    let html = login.text();
    assert!(
        html.contains("<title>Masuk — Nusantara Bisnis Digital</title>"),
        "judul login unik bermerek saat ini"
    );
    assert!(
        html.contains("Masuk ke dashboard Nusantara Bisnis Digital"),
        "deskripsi login unik"
    );
    assert!(
        !html.contains("Website Company Profile untuk Bisnis Indonesia</title>"),
        "judul beranda tidak lagi dipakai login"
    );

    Ok(())
}

#[laravel::test]
async fn legacy_catalog_urls_redirect(app: Application) -> laravel::Result<()> {
    seed_all().await?;

    app.get("/katalog").await.assert_redirect_to("/");
    app.get("/katalog/kategori").await.assert_redirect_to("/");
    app.get("/peta-umkm").await.assert_redirect_to("/");
    app.get("/umkm/warung-makan-bu-siti")
        .await
        .assert_redirect_to("/s/warung-makan-bu-siti");

    Ok(())
}

#[laravel::test]
async fn contact_form_stores_message_and_notifies_tenant(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Kontak").await?;
    publish(&app, &user).await;

    app.post(format!("/s/{}/contact", tenant.slug))
        .form([
            ("name", "Calon Pelanggan"),
            ("email", "calon@example.com"),
            ("phone", "081234567890"),
            ("message", "Halo, saya tertarik dengan layanan Anda."),
        ])
        .await
        .assert_ok()
        .assert_see("Terima Kasih");

    let message = ContactMessage::query()
        .filter(ContactMessage::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("message stored");
    assert_eq!(message.name, "Calon Pelanggan");
    assert!(!message.is_read);

    app.get("/app/pesan").acting_as(&user).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn contact_form_validation_shows_error_and_keeps_input(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Kontak Gagal").await?;
    publish(&app, &user).await;

    // Email tidak valid: halaman kontak tampil lagi dengan pesan error
    // Bahasa Indonesia dan isian sebelumnya, tanpa menyimpan pesan.
    app.post(format!("/s/{}/contact", tenant.slug))
        .form([
            ("name", "Calon Pelanggan"),
            ("email", "bukan-email"),
            ("message", "Isi pesan saya jangan hilang."),
        ])
        .await
        .assert_status(422)
        .assert_see("Format email tidak valid.")
        .assert_see("Isi pesan saya jangan hilang.");

    assert_eq!(
        ContactMessage::query()
            .filter(ContactMessage::tenant_id.eq(tenant.id))
            .count()
            .await?,
        0,
        "invalid submission must not store a message"
    );

    // Slug tidak dikenal: 404 lebih dulu daripada validasi.
    app.post("/s/slug-tidak-ada/contact")
        .form([("email", "bukan-email")])
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn suspended_legacy_admin_is_signed_out(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let mut admin = create!(User::factory().admin() { password: "password" }).await?;
    update!(admin {
        suspended_at: Some(laravel::now().timestamp())
    })
    .await?;

    app.get("/dashboard")
        .acting_as(&admin)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn billing_service_rejects_expired_invoice_proof(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (_user, tenant) = make_tenant("PT Kedaluwarsa").await?;

    let business = Package::query()
        .filter(Package::slug.eq("business"))
        .first()
        .await?
        .expect("business package");
    let invoice = billing::create_invoice(
        &tenant,
        &[billing::CartItem {
            kind: app::models::InvoiceItemKind::Package,
            ref_id: business.id,
            period_months: 1,
            qty: 1,
        }],
    )
    .await?
    .expect("invoice created");

    let mut invoice = invoice;
    update!(invoice {
        due_at: Some(laravel::now().timestamp().minus(1.days()))
    })
    .await?;

    let result = billing::upload_proof(&mut invoice, "proofs/x.png".to_owned()).await?;
    assert!(result.is_err(), "expired invoice must reject proof upload");

    Ok(())
}

#[laravel::test]
async fn products_crud_quota_isolation_and_public_page(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Produk").await?;
    let (user_b, _tenant_b) = make_tenant("PT Produk Lain").await?;

    app.get("/app/konten/produk").acting_as(&user).await.assert_ok();

    for i in 1..=5 {
        create_product(&app, &user, &format!("Produk {i}")).await;
    }
    assert_eq!(product_count(tenant.id).await?, 5);

    app.post("/app/konten/produk")
        .acting_as(&user)
        .form([("name", "Produk Keenam"), ("is_active", "1")])
        .await
        .assert_redirect();
    assert_eq!(product_count(tenant.id).await?, 5);

    let mut products = Product::query()
        .filter(Product::tenant_id.eq(tenant.id))
        .order_by(Product::sort_order)
        .get()
        .await?;
    let first = products.remove(0);
    let second = products.remove(0);

    app.post(format!("/app/konten/produk/{}", first.id))
        .acting_as(&user)
        .form([
            ("name", "Produk Unggulan"),
            ("category", "Paket"),
            ("price_label", "Rp99.000"),
            ("is_active", "1"),
        ])
        .await
        .assert_redirect();
    let updated = Product::find_or_fail(first.id).await?;
    assert_eq!(updated.name, "Produk Unggulan");
    assert_eq!(updated.price_label.as_deref(), Some("Rp99.000"));

    app.post(format!("/app/konten/produk/{}", first.id))
        .acting_as(&user_b)
        .form([("name", "Dibajak"), ("is_active", "1")])
        .await
        .assert_not_found();
    app.delete(format!("/app/konten/produk/{}", first.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();

    app.post(format!("/app/konten/produk/{}/move", second.id))
        .acting_as(&user)
        .form([("direction", "up")])
        .await
        .assert_redirect();
    let reordered = Product::query()
        .filter(Product::tenant_id.eq(tenant.id))
        .order_by(Product::sort_order)
        .get()
        .await?;
    assert_eq!(reordered.first().map(|product| product.id), Some(second.id));

    let products_page = Page::query()
        .filter(Page::tenant_id.eq(tenant.id) & Page::r#type.eq(PageType::Products))
        .first()
        .await?
        .expect("products page provisioned");
    assert!(!products_page.is_active);

    // The Starter trial already uses its 5 active-page quota, so the
    // tenant frees a slot by deactivating the Gallery page first.
    let gallery_page = Page::query()
        .filter(Page::tenant_id.eq(tenant.id) & Page::r#type.eq(PageType::Gallery))
        .first()
        .await?
        .expect("gallery page provisioned");
    app.post(format!("/app/konten/halaman/{}", gallery_page.id))
        .acting_as(&user)
        .form([
            ("type", "gallery"),
            ("title", "Galeri"),
            ("slug", "galeri"),
            ("is_active", "0"),
            ("is_indexable", "1"),
        ])
        .await
        .assert_redirect();
    app.post(format!("/app/konten/halaman/{}", products_page.id))
        .acting_as(&user)
        .form([
            ("type", "products"),
            ("title", "Produk"),
            ("slug", "produk"),
            ("is_active", "1"),
            ("is_indexable", "1"),
        ])
        .await
        .assert_redirect();

    publish(&app, &user).await;
    app.get(format!("/s/{}/produk", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Produk Unggulan")
        .assert_see("Rp99.000");

    Ok(())
}

#[laravel::test]
async fn super_admin_notifications_are_reachable_and_markable(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (tenant_user, _tenant) = make_tenant("PT Notifikasi SA").await?;

    let notification = create!(Notification {
        tenant_id: None,
        user_id: Some(sa.id),
        r#type: "billing".to_owned(),
        title: "Invoice menunggu verifikasi".to_owned(),
        body: Some("Ada bukti pembayaran baru.".to_owned()),
        link: Some("/superadmin/invoices".to_owned()),
        is_read: false,
    })
    .await?;

    app.get("/superadmin/notifikasi")
        .acting_as(&sa)
        .await
        .assert_ok()
        .assert_see("Invoice menunggu verifikasi");
    app.get("/superadmin/notifikasi")
        .acting_as(&tenant_user)
        .await
        .assert_forbidden();
    app.get("/app/notifikasi")
        .acting_as(&sa)
        .await
        .assert_redirect_to("/superadmin/dashboard");

    app.post(format!("/superadmin/notifikasi/{}/read", notification.id))
        .acting_as(&sa)
        .await
        .assert_redirect();
    assert!(Notification::find_or_fail(notification.id).await?.is_read);

    let second = create!(Notification {
        tenant_id: None,
        user_id: Some(sa.id),
        r#type: "billing".to_owned(),
        title: "Notifikasi kedua".to_owned(),
        body: Some("Isi kedua.".to_owned()),
        link: None,
        is_read: false,
    })
    .await?;
    app.post("/superadmin/notifikasi/read-all")
        .acting_as(&sa)
        .await
        .assert_redirect();
    assert!(Notification::find_or_fail(second.id).await?.is_read);

    Ok(())
}

#[laravel::test]
async fn super_admin_created_tenant_user_is_provisioned(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;

    app.post("/superadmin/users")
        .acting_as(&sa)
        .form([
            ("name", "Admin Buatan SA"),
            ("email", "buatan-sa@example.com"),
            ("password", "password123"),
            ("role", "umkm"),
            ("company_name", "PT Buatan SA"),
            ("phone", "081298765432"),
        ])
        .await
        .assert_redirect();

    let created = User::query()
        .filter(User::email.eq("buatan-sa@example.com"))
        .first()
        .await?
        .expect("user created by SA");
    assert_eq!(created.role, UserRole::Umkm);
    let tenant = Tenant::query()
        .filter(Tenant::owner_user_id.eq(created.id))
        .first()
        .await?
        .expect("tenant provisioned for SA-created user");
    assert_eq!(tenant.slug, "pt-buatan-sa");
    assert!(
        Website::query()
            .filter(Website::tenant_id.eq(tenant.id))
            .first()
            .await?
            .is_some()
    );
    assert!(
        Page::query()
            .filter(Page::tenant_id.eq(tenant.id) & Page::r#type.eq(PageType::Products))
            .first()
            .await?
            .is_some()
    );
    app.get("/app/dashboard").acting_as(&created).await.assert_ok();

    app.post("/superadmin/users")
        .acting_as(&sa)
        .from("/superadmin/users/create")
        .form([
            ("name", "Tanpa Perusahaan"),
            ("email", "tanpa-perusahaan@example.com"),
            ("password", "password123"),
            ("role", "umkm"),
        ])
        .await
        .assert_redirect();
    assert!(
        User::query()
            .filter(User::email.eq("tanpa-perusahaan@example.com"))
            .first()
            .await?
            .is_none()
    );

    let promoted = create!(User::factory().super_admin() { password: "password" }).await?;
    app.put(format!("/superadmin/users/{}", promoted.id))
        .acting_as(&sa)
        .form([
            ("name", promoted.name.clone()),
            ("email", promoted.email.clone()),
            ("role", "umkm".to_string()),
            ("company_name", "PT Promosi Tenant".to_string()),
        ])
        .await
        .assert_redirect();
    assert!(
        Tenant::query()
            .filter(Tenant::owner_user_id.eq(promoted.id))
            .first()
            .await?
            .is_some()
    );

    Ok(())
}

#[laravel::test]
async fn unverified_custom_domain_does_not_serve_tenant_site(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, mut tenant) = make_tenant("PT Domain Uji").await?;
    publish(&app, &user).await;

    update!(tenant {
        custom_domain: Some("domain-uji.example.com".to_owned()),
        domain_verified_at: None,
    })
    .await?;

    app.get("/")
        .header("host", "domain-uji.example.com")
        .await
        .assert_ok()
        .assert_see("Nusantara Bisnis Digital")
        .assert_dont_see("PT Domain Uji");

    update!(tenant {
        domain_verified_at: Some(laravel::now().timestamp()),
    })
    .await?;

    app.get("/")
        .header("host", "domain-uji.example.com")
        .await
        .assert_ok()
        .assert_see("PT Domain Uji");

    Ok(())
}

#[laravel::test]
async fn bare_workspace_paths_redirect_to_role_dashboards(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (tenant_user, _tenant) = make_tenant("PT Path Uji").await?;

    app.get("/app")
        .acting_as(&tenant_user)
        .await
        .assert_redirect_to("/app/dashboard");
    app.get("/superadmin")
        .acting_as(&sa)
        .await
        .assert_redirect_to("/superadmin/dashboard");
    app.get("/app/konten")
        .acting_as(&tenant_user)
        .await
        .assert_redirect_to("/app/konten/halaman");

    let home_section = Section::query()
        .filter(Section::tenant_id.eq(_tenant.id))
        .first()
        .await?
        .expect("home section exists");
    app.post(format!("/app/konten/section/{}", home_section.id))
        .acting_as(&tenant_user)
        .form([("type", "text"), ("title", "Section Uji"), ("is_active", "1")])
        .await
        .assert_redirect();

    Ok(())
}

#[laravel::test]
async fn trial_upgrade_converts_remaining_trial_days_to_credit(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = super_admin().await?;
    let (user, tenant) = make_tenant("PT Kredit Trial").await?;

    // Simulate day 3 of a 7-day trial: 4 whole days (and half a day) remain.
    let mut trial = Subscription::query()
        .filter(Subscription::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("trial subscription");
    assert_eq!(trial.status, SubscriptionStatus::Trial);
    let now = laravel::now().timestamp();
    update!(trial {
        ends_at: now.clone().plus(4.days()).plus(12.hours()),
        trial_ends_at: Some(now.clone().plus(4.days()).plus(12.hours())),
    })
    .await?;

    // The invoice previews the credit; verification applies it.
    let invoice = checkout_package(&app, &user, "business", 1).await?;
    assert_eq!(invoice.trial_credit_days, 4);
    pay_and_verify(&app, &user, &sa, &invoice).await;

    let subscription = entitlements::current_subscription(tenant.id)
        .await?
        .expect("paid subscription");
    assert_eq!(subscription.status, SubscriptionStatus::Active);
    assert_eq!(subscription.trial_credit_days, 4);
    let expected = now.clone().plus(1.months()).plus(4.days());
    let drift = subscription.ends_at.diff_in_days(&expected).abs();
    assert!(
        drift <= 1,
        "paid period should end 1 month + 4 credit days out, drift {drift} days"
    );

    let invoice = Invoice::query()
        .filter(Invoice::id.eq(invoice.id))
        .first()
        .await?
        .expect("invoice");
    assert_eq!(invoice.trial_credit_days, 4);

    // An already-expired trial earns no credit.
    let (user2, tenant2) = make_tenant("PT Trial Habis").await?;
    let mut trial2 = Subscription::query()
        .filter(Subscription::tenant_id.eq(tenant2.id))
        .first()
        .await?
        .expect("trial subscription");
    update!(trial2 {
        ends_at: now.clone().minus(1.days()),
        trial_ends_at: Some(now.clone().minus(1.days())),
    })
    .await?;

    let invoice2 = checkout_package(&app, &user2, "business", 1).await?;
    assert_eq!(invoice2.trial_credit_days, 0);
    pay_and_verify(&app, &user2, &sa, &invoice2).await;

    let subscription2 = entitlements::current_subscription(tenant2.id)
        .await?
        .expect("paid subscription");
    assert_eq!(subscription2.trial_credit_days, 0);
    let expected2 = now.plus(1.months());
    let drift2 = subscription2.ends_at.diff_in_days(&expected2).abs();
    assert!(drift2 <= 1, "no credit expected, drift {drift2} days");

    Ok(())
}

#[laravel::test]
async fn unpublished_site_answers_503_with_offline_page(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Belum Terbit").await?;

    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_status(503)
        .assert_header("retry-after", "3600")
        .assert_see("belum diterbitkan")
        .assert_see("noindex");

    // Sitemap and robots keep their existing unpublished behavior.
    app.get(format!("/s/{}/robots.txt", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Disallow: /");

    publish(&app, &user).await;
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_see("PT Belum Terbit");

    Ok(())
}

#[laravel::test]
async fn unverified_email_blocks_publish_and_checkout_until_verified(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let user = create!(User::factory().unverified() { password: "password" }).await?;
    let tenant = provisioning::provision_tenant(&user, "PT Belum Verifikasi", Some("081200000000")).await?;

    // The workspace stays explorable and content can be prepared; the
    // shared props carry the verification state for the banner.
    app.get("/app/dashboard")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("email_verified");
    create_service(&app, &user, "Layanan Uji").await;
    assert_eq!(service_count(tenant.id).await?, 1);

    // Publishing is blocked with a path to verification, not a silent error.
    app.post("/app/tampilan/publish")
        .acting_as(&user)
        .await
        .assert_redirect_to("/verify-email");
    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website");
    assert!(!website.is_published);

    // Checkout is blocked and creates no invoice.
    let package = Package::query()
        .filter(Package::slug.eq("business"))
        .first()
        .await?
        .expect("package seeded");
    app.post("/app/langganan/checkout")
        .acting_as(&user)
        .form([
            ("package_id", package.id.to_string()),
            ("period_months", "1".to_string()),
        ])
        .await
        .assert_redirect_to("/verify-email");
    assert_eq!(
        Invoice::query()
            .filter(Invoice::tenant_id.eq(tenant.id))
            .count()
            .await?,
        0
    );

    // After verification both flows open.
    let mut user = user;
    update!(user {
        email_verified_at: Some(laravel::now().timestamp())
    })
    .await?;
    publish(&app, &user).await;
    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website");
    assert!(website.is_published);
    let _invoice = checkout_package(&app, &user, "business", 1).await?;

    Ok(())
}

#[laravel::test]
async fn super_admin_can_relax_email_verification_requirement(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    settings::set("require_email_verification", "0").await?;

    let user = create!(User::factory().unverified() { password: "password" }).await?;
    let tenant = provisioning::provision_tenant(&user, "PT Longgar Verifikasi", Some("081200000000")).await?;

    publish(&app, &user).await;
    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website");
    assert!(website.is_published);

    Ok(())
}

/// Semantik Open Graph: pratinjau dasar (judul/deskripsi otomatis +
/// gambar hero/logo) berlaku untuk semua paket; teks OG kustom per
/// halaman dan gambar OG kustom hanya dengan fitur open_graph.
/// Sekaligus membuktikan seksi Testimonials/Stats kosong tidak
/// diterbitkan, halaman koleksi kosong tidak ditautkan di navigasi,
/// dan email example.com tidak pernah tampil.
#[laravel::test]
async fn og_basic_for_all_custom_only_with_open_graph_feature(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT OG Uji").await?;

    let mut tenant = tenant;
    update!(tenant { email: Some("halo@example.com".to_owned()) }).await?;

    let mut website = Website::query()
        .filter(Website::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("website");
    update!(website { og_image_path: Some("tenants/uji/og-kustom.jpg".to_owned()) }).await?;

    let pages = Page::query().filter(Page::tenant_id.eq(tenant.id)).get().await?;
    let mut home_page = pages.iter().find(|page| page.is_home()).expect("home page").clone();
    update!(home_page {
        og_title: Some("Judul OG Kustom Uji".to_owned()),
        og_description: Some("Ringkasan OG kustom uji".to_owned()),
    })
    .await?;
    let services_slug = pages
        .iter()
        .find(|page| page.r#type == PageType::Services)
        .expect("services page")
        .slug
        .clone();

    create!(Section {
        tenant_id: tenant.id,
        page_id: home_page.id,
        r#type: SectionType::Stats,
        title: Some("Angka Uji".to_owned()),
        sort_order: 90,
        is_active: true,
    })
    .await?;

    publish(&app, &user).await;

    // Starter (trial): OG kustom diabaikan; tanpa gambar dasar tidak
    // ada og:image dan kartu Twitter memakai "summary".
    let home = app.get(format!("/s/{}", tenant.slug)).await;
    home.assert_ok();
    let html = home.text();
    assert!(html.contains("property=\"og:title\""), "OG dasar tetap dirender");
    assert!(!html.contains("Judul OG Kustom Uji"), "og_title kustom diabaikan di Starter");
    assert!(!html.contains("og-kustom.jpg"), "gambar OG kustom diabaikan di Starter");
    assert!(!html.contains("property=\"og:image\""), "belum ada gambar dasar");
    assert!(html.contains("twitter:card\" content=\"summary\""), "kartu summary tanpa gambar");
    assert!(!html.contains("Testimoni Pelanggan"), "seksi Testimonials kosong tidak diterbitkan");
    assert!(!html.contains("Angka Uji"), "seksi Stats serba nol tidak diterbitkan");
    assert!(!html.contains("example.com"), "email example.com tidak tampil di body/JSON-LD");
    assert!(
        !html.contains(&format!("/{services_slug}\"")),
        "halaman Layanan kosong tidak ditautkan di navigasi"
    );

    // Kunjungan langsung ke halaman koleksi kosong menampilkan
    // penjelasan + CTA, bukan halaman kosong.
    let layanan = app.get(format!("/s/{}/{services_slug}", tenant.slug)).await;
    layanan.assert_ok().assert_see("sedang kami siapkan");

    // Gambar hero menjadi gambar OG dasar untuk semua paket.
    update!(website { hero_image_path: Some("tenants/uji/hero.jpg".to_owned()) }).await?;
    let home = app.get(format!("/s/{}", tenant.slug)).await;
    let html = home.text();
    assert!(html.contains("property=\"og:image\"") && html.contains("hero.jpg"), "OG dasar memakai gambar hero");
    assert!(!html.contains("og-kustom.jpg"), "gambar kustom tetap diabaikan di Starter");
    assert!(
        html.contains("twitter:card\" content=\"summary_large_image\""),
        "kartu besar saat gambar tersedia"
    );

    // Satu layanan nyata menghidupkan Stats dan tautan navigasi Layanan.
    create_service(&app, &user, "Layanan Uji").await;
    let home = app.get(format!("/s/{}", tenant.slug)).await;
    let html = home.text();
    assert!(html.contains("Angka Uji"), "Stats tampil setelah ada angka nyata");
    assert!(html.contains(&format!("/{services_slug}\"")), "Layanan ditautkan setelah terisi");

    // Business (open_graph): teks dan gambar OG kustom dihormati.
    let sa = super_admin().await?;
    let invoice = checkout_package(&app, &user, "business", 1).await?;
    pay_and_verify(&app, &user, &sa, &invoice).await;

    let home = app.get(format!("/s/{}", tenant.slug)).await;
    let html = home.text();
    assert!(html.contains("Judul OG Kustom Uji"), "og_title kustom dihormati di Business");
    assert!(html.contains("og-kustom.jpg"), "gambar OG kustom dihormati di Business");
    assert!(!html.contains("example.com"), "email example.com tetap tersembunyi di Business");

    Ok(())
}
