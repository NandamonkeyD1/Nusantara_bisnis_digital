use laravel::auth::{Auth, Authenticated};
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateProfile {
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
        unique(User::email, ignore = user).message("Email sudah dipakai akun lain."),
        label = "email"
    )]
    email: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdatePassword {
    #[validate(
        required.message("Password saat ini wajib diisi."),
        current_password.message("Password saat ini tidak cocok."),
        label = "password saat ini"
    )]
    current_password: Password,
    #[validate(
        required.message("Password baru wajib diisi."),
        password.message("Password belum memenuhi syarat keamanan."),
        confirmed.message("Konfirmasi password tidak sama."),
        label = "password"
    )]
    password: Password,
}

#[laravel::input]
#[validate(authenticated)]
pub struct DeleteAccount {
    #[validate(
        required.message("Password wajib diisi."),
        current_password.message("Password tidak cocok."),
        label = "password"
    )]
    password: Password,
}

pub async fn edit(user: Authenticated<User>) -> Page {
    inertia::render(
        "Profile/Edit",
        props! {
            "user" => serde_json::json!({
                "name": user.name,
                "email": user.email,
            }),
        },
    )
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(form): Valid<UpdateProfile>,
) -> laravel::Result<Redirect> {
    let email_changed = user.email != form.email;

    if email_changed {
        update!(user {
            name: &form.name,
            email: &form.email,
            email_verified_at: None,
        })
        .await?;
    } else {
        update!(user {
            name: &form.name,
            email: &form.email,
        })
        .await?;
    }

    Ok(redirect!(edit).with("status", "profile-updated"))
}

pub async fn update_password(auth: Auth<User>, Valid(form): Valid<UpdatePassword>) -> laravel::Result<Redirect> {
    auth.update_password(&form.password).await?;

    Ok(Redirect::back().with("status", "password-updated"))
}

pub async fn destroy(
    auth: Auth<User>,
    Authenticated(user): Authenticated<User>,
    inertia: Inertia,
    Valid(_form): Valid<DeleteAccount>,
) -> laravel::Result<Redirect> {
    auth.logout().await?;

    user.delete().await?;

    inertia.clear_history();

    Ok(Redirect::to("/"))
}
