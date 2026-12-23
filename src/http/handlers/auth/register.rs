use laravel::auth::{Auth, EmailVerification};
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::dashboard;
use crate::models::User;
use crate::services::{notifications, provisioning};

#[laravel::input]
#[validate(anyone)]
pub struct Register {
    #[validate(
        required.message("Nama wajib diisi."),
        max_length(255).message("Nama maksimal 255 karakter."),
        label = "nama"
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("Email wajib diisi."),
        email.message("Format email tidak valid."),
        max_length(255).message("Email maksimal 255 karakter."),
        unique(User::email).message("Email sudah terdaftar. Silakan masuk atau gunakan email lain."),
        label = "email"
    )]
    email: String,
    #[validate(
        required.message("Nomor telepon wajib diisi."),
        max_length(30).message("Nomor telepon maksimal 30 karakter."),
        label = "nomor telepon"
    )]
    phone: String,
    #[validate(
        required.message("Nama perusahaan wajib diisi."),
        max_length(160).message("Nama perusahaan maksimal 160 karakter."),
        label = "nama perusahaan"
    )]
    company_name: String,
    #[validate(
        required.message("Password wajib diisi."),
        password.message("Password belum memenuhi syarat keamanan."),
        confirmed.message("Konfirmasi password tidak sama."),
        label = "password"
    )]
    password: Password,
}

pub async fn show() -> Page {
    inertia::render("Auth/Register", props! {})
}

pub async fn store(
    auth: Auth<User>,
    verification: EmailVerification<User>,
    Valid(form): Valid<Register>,
) -> laravel::Result<Redirect> {
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        phone: Some(form.phone.trim().to_owned()),
        password: &form.password,
    })
    .await?;

    // BisnisNusantaraDigital: every registration provisions a tenant with
    // a website, default pages, and a trial subscription.
    let tenant = provisioning::provision_tenant(&user, form.company_name.trim(), Some(form.phone.trim())).await?;

    notifications::notify_tenant(
        &tenant,
        "welcome",
        "Selamat datang di Nusantara Bisnis Digital",
        "Website Anda sudah dibuat. Verifikasi email Anda, lengkapi profil perusahaan, pilih template, lalu publikasikan website Anda.",
        Some("/app/dashboard"),
    )
    .await?;

    // C1: link verifikasi dikirim sejak pendaftaran; workspace dapat
    // dijelajahi sebelum terverifikasi, publish + checkout menunggu.
    verification.send_link(&user).await?;

    auth.login(&user).await?;

    Ok(redirect!(dashboard::show))
}
