use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::models::User;

/// Port of the PHP `/dashboard` route: redirect to the role dashboard.
/// (The PHP fallback view for unmatched roles is unreachable with the
/// role enum, exactly as it is unreachable through the PHP app itself.)
#[laravel::auth::page(home)]
pub async fn show(user: Authenticated<User>) -> Redirect {
    Redirect::to(user.home_path())
}

pub async fn app_home(user: Authenticated<User>) -> Redirect {
    Redirect::to(user.home_path())
}

pub async fn superadmin_home(user: Authenticated<User>) -> Redirect {
    Redirect::to(user.home_path())
}

pub async fn content_home() -> Redirect {
    Redirect::to("/app/konten/halaman")
}
