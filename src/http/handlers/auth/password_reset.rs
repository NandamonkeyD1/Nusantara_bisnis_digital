use laravel::auth::Passwords;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::handlers::auth::session;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct ForgotPassword {
    #[validate(
        required.message("Email wajib diisi."),
        email.message("Format email tidak valid."),
        label = "email"
    )]
    email: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct ResetPassword {
    #[validate(required.message("Token reset tidak valid."), label = "token")]
    token: String,
    #[validate(
        required.message("Email wajib diisi."),
        email.message("Format email tidak valid."),
        label = "email"
    )]
    email: String,
    #[validate(
        required.message("Password wajib diisi."),
        password.message("Password belum memenuhi syarat keamanan."),
        confirmed.message("Konfirmasi password tidak sama."),
        label = "password"
    )]
    password: Password,
}

#[laravel::query]
pub struct ResetLink {
    #[default]
    email: String,
}

pub async fn show_forgot() -> Page {
    inertia::render("Auth/ForgotPassword", props! {})
}

pub async fn send_link(passwords: Passwords<User>, Valid(form): Valid<ForgotPassword>) -> laravel::Result<Redirect> {
    passwords.send_reset_link(&form.email).await?;

    Ok(Redirect::back().with("status", "password-reset-link-sent"))
}

#[laravel::auth::page(reset_password)]
pub async fn show_reset(Params(token): Params<String>, Query(ResetLink { email }): Query<ResetLink>) -> Page {
    inertia::render("Auth/ResetPassword", props! { "token" => token, "email" => email })
}

pub async fn reset(passwords: Passwords<User>, Valid(form): Valid<ResetPassword>) -> laravel::Result<Redirect> {
    passwords.reset(&form.email, &form.token, &form.password).await?;

    Ok(redirect!(session::show).with("status", "password-reset"))
}
