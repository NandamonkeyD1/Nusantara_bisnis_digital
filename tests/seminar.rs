use app::models::{Notification, Seminar, SeminarRegistration, Tenant, User};
use app::services::{menus, provisioning};
use laravel::mail::{self, Message};
use laravel::model::create;
use laravel::testing::prelude::*;
use laravel::time::{Dates, ToSpan};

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

async fn publish(app: &Application, user: &User) {
    app.post("/app/tampilan/publish")
        .acting_as(user)
        .await
        .assert_redirect();
}

fn future_iso(days: i64) -> String {
    app::services::seminar::iso(&laravel::now().plus(days.days()).timestamp())
}

async fn create_seminar(app: &Application, user: &User, tenant: &Tenant, title: &str, quota: i32) -> Seminar {
    app.post("/app/seminar")
        .acting_as(user)
        .form([
            ("title", title.to_owned()),
            ("description", "Pelatihan untuk pelaku usaha.".to_owned()),
            ("location", "Aula Kecamatan".to_owned()),
            ("starts_at", future_iso(7)),
            ("quota", quota.to_string()),
            ("is_open", "1".to_owned()),
        ])
        .await
        .assert_redirect();
    Seminar::query()
        .filter(Seminar::tenant_id.eq(tenant.id) & Seminar::title.eq(title))
        .first()
        .await
        .expect("query seminar")
        .expect("seminar created")
}

fn registration_form(name: &str, whatsapp: &str, email: &str) -> [(&'static str, String); 5] {
    [
        ("name", name.to_owned()),
        ("business_name", "Usaha Berkah".to_owned()),
        ("address", "Jl. Merdeka No. 1, Salatiga".to_owned()),
        ("whatsapp", whatsapp.to_owned()),
        ("email", email.to_owned()),
    ]
}

async fn registration_count(seminar_id: u64) -> u64 {
    SeminarRegistration::query()
        .filter(SeminarRegistration::seminar_id.eq(seminar_id))
        .count()
        .await
        .expect("count registrations")
}

#[laravel::test]
async fn admin_creates_seminar_and_public_registration_happy_path(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Seminar").await?;
    publish(&app, &user).await;

    let seminar = create_seminar(&app, &user, &tenant, "Seminar Digital Marketing", 10).await;
    assert!(seminar.is_open);

    app.get("/app/seminar")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Seminar Digital Marketing");

    app.get(format!("/s/{}/seminar", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Seminar Digital Marketing")
        .assert_see(&format!("/s/{}/seminar/{}", tenant.slug, seminar.id));

    app.get(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .await
        .assert_ok()
        .assert_see("Nama Lengkap")
        .assert_see("Nama Usaha")
        .assert_see("Alamat")
        .assert_see("Nomor WhatsApp")
        .assert_see("Email");

    // Mailer pengujian = log: tidak ada email yang benar-benar terkirim,
    // dan halaman terima kasih tidak boleh mengklaim sebaliknya.
    let mail = mail::fake();
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Budi Santoso", "081234567890", "Budi@Example.COM"))
        .await
        .assert_ok()
        .assert_see("Pendaftaran Berhasil")
        .assert_dont_see("Konfirmasi pendaftaran juga kami kirim");
    mail.assert_nothing_sent();

    let registration = SeminarRegistration::query()
        .filter(SeminarRegistration::seminar_id.eq(seminar.id))
        .first()
        .await?
        .expect("registration stored");
    assert_eq!(registration.tenant_id, tenant.id);
    assert_eq!(registration.name, "Budi Santoso");
    assert_eq!(registration.email, "budi@example.com", "email disimpan lowercase");

    let notification = Notification::query()
        .filter(Notification::tenant_id.eq(tenant.id) & Notification::r#type.eq("seminar_registration"))
        .first()
        .await?
        .expect("tenant notified");
    assert_eq!(
        notification.link.as_deref(),
        Some(format!("/app/seminar/{}/peserta", seminar.id).as_str())
    );

    app.get(format!("/app/seminar/{}/peserta", seminar.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Budi Santoso");

    Ok(())
}

#[laravel::test]
async fn confirmation_email_sent_only_when_mailer_delivers(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Seminar Email").await?;
    publish(&app, &user).await;
    let seminar = create_seminar(&app, &user, &tenant, "Seminar Email", 10).await;

    // email_delivery_configured() membaca MAIL_MAILER proses.
    unsafe { std::env::set_var("MAIL_MAILER", "resend") };
    let mail = mail::fake();
    let response = app
        .post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Sari Dewi", "081298765432", "sari@example.com"))
        .await;
    unsafe { std::env::remove_var("MAIL_MAILER") };

    response
        .assert_ok()
        .assert_see("Konfirmasi pendaftaran juga kami kirim ke email Anda.");
    mail.assert_sent_where::<Message>(|sent| {
        sent.has_to("sari@example.com") && sent.subject() == "Pendaftaran Seminar: Seminar Email"
    });

    Ok(())
}

#[laravel::test]
async fn quota_full_and_duplicate_registrations_rejected(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Kuota").await?;
    publish(&app, &user).await;

    let seminar = create_seminar(&app, &user, &tenant, "Seminar Kuota Satu", 1).await;
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Peserta Satu", "081200000001", "satu@example.com"))
        .await
        .assert_ok();

    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Peserta Dua", "081200000002", "dua@example.com"))
        .await
        .assert_status(422)
        .assert_see("Kuota peserta sudah penuh");
    assert_eq!(registration_count(seminar.id).await, 1);

    // Detail seminar penuh: formulir diganti pesan kuota penuh.
    app.get(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .await
        .assert_ok()
        .assert_see("Kuota peserta sudah penuh")
        .assert_dont_see("Nama Lengkap");

    let seminar = create_seminar(&app, &user, &tenant, "Seminar Duplikat", 10).await;
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Peserta Awal", "081234567890", "awal@example.com"))
        .await
        .assert_ok();

    // Email sama (beda kapitalisasi) ditolak.
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Orang Lain", "089988877766", "AWAL@example.com"))
        .await
        .assert_status(422)
        .assert_see("sudah terdaftar sebagai peserta seminar ini");

    // WhatsApp sama dalam format internasional ditolak.
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Orang Lain", "+62 812-3456-7890", "lain@example.com"))
        .await
        .assert_status(422)
        .assert_see("sudah terdaftar sebagai peserta seminar ini");

    assert_eq!(registration_count(seminar.id).await, 1);
    Ok(())
}

#[laravel::test]
async fn closed_seminar_rejects_registration(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Tutup").await?;
    publish(&app, &user).await;

    // is_open tidak dikirim = ditutup.
    app.post("/app/seminar")
        .acting_as(&user)
        .form([
            ("title", "Seminar Ditutup"),
            ("starts_at", future_iso(7).as_str()),
            ("quota", "10"),
        ])
        .await
        .assert_redirect();
    let seminar = Seminar::query()
        .filter(Seminar::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("seminar created");
    assert!(!seminar.is_open);

    app.get(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .await
        .assert_ok()
        .assert_see("Pendaftaran seminar ini sudah ditutup.")
        .assert_dont_see("Nama Lengkap");

    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Terlambat", "081234567890", "telat@example.com"))
        .await
        .assert_status(422)
        .assert_see("sudah ditutup");
    assert_eq!(registration_count(seminar.id).await, 0);

    // Seminar yang sudah mulai juga tertutup walau is_open.
    let past = create!(Seminar {
        tenant_id: tenant.id,
        title: "Seminar Kemarin".to_owned(),
        starts_at: laravel::now().minus(1.days()).timestamp(),
        quota: 10,
        is_open: true,
    })
    .await?;
    app.get(format!("/s/{}/seminar/{}", tenant.slug, past.id))
        .await
        .assert_ok()
        .assert_see("sudah ditutup");
    app.post(format!("/s/{}/seminar/{}", tenant.slug, past.id))
        .form(registration_form("Terlambat", "081234567890", "telat@example.com"))
        .await
        .assert_status(422);
    assert_eq!(registration_count(past.id).await, 0);

    Ok(())
}

#[laravel::test]
async fn tenant_isolation_and_csv_export(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user_a, tenant_a) = make_tenant("PT Pemilik Seminar").await?;
    let (user_b, _tenant_b) = make_tenant("PT Tenant Lain").await?;
    publish(&app, &user_a).await;

    let seminar = create_seminar(&app, &user_a, &tenant_a, "Seminar Rahasia A", 10).await;
    app.post(format!("/s/{}/seminar/{}", tenant_a.slug, seminar.id))
        .form(registration_form("Peserta A", "081234567890", "peserta-a@example.com"))
        .await
        .assert_ok();

    // Tenant lain tidak bisa melihat/mengubah/mengekspor seminar A.
    app.get(format!("/app/seminar/{}/peserta", seminar.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();
    app.get(format!("/app/seminar/{}/export", seminar.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();
    app.post(format!("/app/seminar/{}", seminar.id))
        .acting_as(&user_b)
        .form([
            ("title", "Dibajak"),
            ("starts_at", future_iso(7).as_str()),
            ("quota", "5"),
            ("is_open", "1"),
        ])
        .await
        .assert_not_found();
    app.delete(format!("/app/seminar/{}", seminar.id))
        .acting_as(&user_b)
        .await
        .assert_not_found();
    app.get("/app/seminar")
        .acting_as(&user_b)
        .await
        .assert_ok()
        .assert_dont_see("Seminar Rahasia A");

    // Pemilik bisa ekspor CSV berisi header + peserta.
    let export = app
        .get(format!("/app/seminar/{}/export", seminar.id))
        .acting_as(&user_a)
        .await;
    export
        .assert_ok()
        .assert_download(&format!("peserta-seminar-{}.csv", seminar.id));
    let csv = export.text();
    assert!(csv.starts_with('\u{feff}'), "CSV diawali BOM UTF-8");
    assert!(csv.contains("Nama,Usaha,Alamat,WhatsApp,Email,Terdaftar"));
    assert!(csv.contains("Peserta A"));
    assert!(csv.contains("peserta-a@example.com"));

    Ok(())
}

#[laravel::test]
async fn bubble_visibility_and_settings_toggle(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Gelembung").await?;
    publish(&app, &user).await;

    // Belum ada seminar terbuka: gelembung tidak tampil, daftar kosong ramah.
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_dont_see("class=\"seminar-float\"");
    app.get(format!("/s/{}/seminar", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Belum ada seminar yang dibuka");

    let seminar = create_seminar(&app, &user, &tenant, "Seminar Gelembung", 10).await;
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_see("class=\"seminar-float\"")
        .assert_see("Pendaftaran peserta")
        .assert_see(&format!("/s/{}/seminar\"", tenant.slug));

    // Label kustom + gelembung tetap tampil.
    app.post("/app/seminar/pengaturan")
        .acting_as(&user)
        .form([
            ("seminar_enabled", "1"),
            ("seminar_bubble_enabled", "1"),
            ("seminar_bubble_label", "Daftar Pelatihan"),
        ])
        .await
        .assert_redirect();
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Daftar Pelatihan");

    // Gelembung dimatikan: hilang dari beranda, halaman daftar tetap jalan.
    app.post("/app/seminar/pengaturan")
        .acting_as(&user)
        .form([("seminar_enabled", "1"), ("seminar_bubble_label", "Daftar Pelatihan")])
        .await
        .assert_redirect();
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_dont_see("class=\"seminar-float\"");
    app.get(format!("/s/{}/seminar", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Seminar Gelembung");

    // Fitur dimatikan: gelembung hilang, daftar kosong, formulir tertutup.
    app.post("/app/seminar/pengaturan")
        .acting_as(&user)
        .form([
            ("seminar_bubble_enabled", "1"),
            ("seminar_bubble_label", "Daftar Pelatihan"),
        ])
        .await
        .assert_redirect();
    app.get(format!("/s/{}", tenant.slug))
        .await
        .assert_ok()
        .assert_dont_see("class=\"seminar-float\"");
    app.get(format!("/s/{}/seminar", tenant.slug))
        .await
        .assert_ok()
        .assert_see("Belum ada seminar yang dibuka")
        .assert_dont_see("Seminar Gelembung");
    app.get(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .await
        .assert_ok()
        .assert_see("Pendaftaran seminar sedang tidak dibuka")
        .assert_dont_see("Nama Lengkap");
    app.post(format!("/s/{}/seminar/{}", tenant.slug, seminar.id))
        .form(registration_form("Peserta", "081234567890", "peserta@example.com"))
        .await
        .assert_status(422);
    assert_eq!(registration_count(seminar.id).await, 0);

    Ok(())
}

#[laravel::test]
async fn admin_seminar_validation(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (user, tenant) = make_tenant("PT Validasi").await?;

    app.post("/app/seminar")
        .acting_as(&user)
        .form([
            ("title", "Kuota Nol"),
            ("starts_at", future_iso(7).as_str()),
            ("quota", "0"),
        ])
        .await
        .assert_invalid(&["quota"]);

    app.post("/app/seminar")
        .acting_as(&user)
        .form([("starts_at", future_iso(7).as_str()), ("quota", "10")])
        .await
        .assert_invalid(&["title"]);

    // Waktu selesai sebelum mulai ditolak dengan pesan flash.
    app.post("/app/seminar")
        .acting_as(&user)
        .form([
            ("title", "Waktu Terbalik"),
            ("starts_at", future_iso(7).as_str()),
            ("ends_at", future_iso(6).as_str()),
            ("quota", "10"),
            ("is_open", "1"),
        ])
        .await
        .assert_redirect();

    assert_eq!(
        Seminar::query()
            .filter(Seminar::tenant_id.eq(tenant.id))
            .count()
            .await?,
        0,
        "seminar tidak valid tidak boleh tersimpan"
    );

    Ok(())
}
