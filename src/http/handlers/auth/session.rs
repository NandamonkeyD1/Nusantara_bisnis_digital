use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::dashboard;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(
        required.message("Email wajib diisi."),
        email.message("Format email tidak valid."),
        label = "email"
    )]
    email: String,
    #[validate(required.message("Password wajib diisi."), label = "password")]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn show() -> Page {
    inertia::render("Auth/Login", props! {})
}

pub async fn store(auth: Auth<User>, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);
    let key = format!("{}|{}", login.email, login.request().ip());

    if let Err(error) = rate_limit::check(&key, limit).await? {
        let seconds = error.retry_after().as_secs().max(1);

        invalid!(email => format!(
            "Terlalu banyak percobaan masuk. Coba lagi dalam {seconds} detik."
        ));
    }

    if auth
        .attempt(&login.email, &login.password)
        .remember(login.remember)
        .await
        .is_err()
    {
        rate_limit::hit(&key, limit).await?;
        invalid!(email => "Email atau password tidak cocok dengan data kami.");
    }

    rate_limit::clear(&key).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;

    inertia.clear_history();

    Ok(Redirect::to("/"))
}
