use laravel::auth::Auth;
use laravel::http::{Next, middleware};

use crate::models::User;
use laravel::prelude::*;

use crate::services::menus;

/// Modular-menu enforcement: resolve the request path to its menu and check
/// effective access (per-user override, then role default, else deny).
/// Super admins always bypass. Unguarded paths (public/auth) pass through.
#[middleware]
pub async fn ensure_menu_access(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    let Some(user) = auth.user().await? else {
        return Ok(next.run(request).await);
    };
    // Super admin tidak punya workspace tenant: arahkan ke dashboard SA
    // daripada 404 membingungkan dari handler tenant.
    if user.is_super_admin() && request.path().starts_with("/app/") {
        return Ok(Redirect::to("/superadmin/dashboard").into_response());
    }
    let allowed = menus::can_access_path(&user, request.path()).await?;
    laravel::abort_unless(allowed, 403)?;
    Ok(next.run(request).await)
}
