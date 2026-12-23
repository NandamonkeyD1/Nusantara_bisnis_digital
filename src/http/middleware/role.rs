use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::models::{User, UserRole};

/// Port of PHP `role:x` middleware: super_admin passes every role check.
#[middleware]
pub async fn ensure_role(auth: Auth<User>, request: Request, next: Next, role: UserRole) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(user.is_some_and(|user| user.is_super_admin() || user.role == role), 403)?;

    Ok(next.run(request).await)
}

/// Port of PHP `role.any:a,b` middleware: super_admin passes every role check.
#[middleware]
pub async fn ensure_any_role(
    auth: Auth<User>,
    request: Request,
    next: Next,
    roles: &'static [UserRole],
) -> laravel::Result<Response> {
    let user = auth.user().await?;

    laravel::abort_unless(
        user.is_some_and(|user| user.is_super_admin() || roles.contains(&user.role)),
        403,
    )?;

    Ok(next.run(request).await)
}
