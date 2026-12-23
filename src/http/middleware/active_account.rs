use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::inertia;
use laravel::prelude::*;

use crate::models::User;

/// Suspended accounts (e.g. legacy dinas admins after the BND pivot) are
/// signed out with an explanation instead of reaching any workspace.
#[middleware]
pub async fn ensure_active_account(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth.user().await? {
        if user.is_suspended() {
            auth.logout().await?;
            inertia::flash(
                "error",
                "Akun Anda dinonaktifkan. Hubungi tim Nusantara Bisnis Digital untuk informasi lebih lanjut.",
            )?;
            return Ok(Redirect::to("/login").into_response());
        }
    }
    Ok(next.run(request).await)
}
