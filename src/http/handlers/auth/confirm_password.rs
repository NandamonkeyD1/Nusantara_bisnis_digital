use laravel::auth::Authenticated;
use laravel::hash::{self, Password};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::dashboard;
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct ConfirmPassword {
    #[validate(
        required.message("Password wajib diisi."),
        current_password.message("Password tidak cocok."),
        label = "password"
    )]
    password: Password,
}

pub async fn show() -> Page {
    inertia::render("Auth/ConfirmPassword", props! {})
}

pub async fn store(
    user: Authenticated<User>,
    session: Session,
    Valid(form): Valid<ConfirmPassword>,
) -> laravel::Result<Redirect> {
    if !hash::check(&form.password, &user.password).await {
        invalid!(password => "Password yang Anda masukkan tidak cocok.");
    }

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |duration| duration.as_secs());

    session.put("auth.password_confirmed_at", now);

    Ok(Redirect::intended(dashboard::show, ()))
}
