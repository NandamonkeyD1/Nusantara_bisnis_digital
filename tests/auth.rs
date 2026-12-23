use app::models::User;
use laravel::db;
use laravel::model::create;
use laravel::testing::prelude::*;

/// A bcrypt hash of "password" generated with PHP's password_hash
/// (PASSWORD_BCRYPT, cost 12) — the exact format production PHP rows hold.
const PHP_BCRYPT_HASH: &str = "$2y$12$afOFlhvph60dJ8hJQZxmE.Z78erssdbhdh5sjkQ97S3btBdQtqLfO";

#[laravel::test]
async fn a_php_bcrypt_2y_hash_can_log_in(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "irrelevant" }).await?;

    // Simulate a row migrated from the PHP database.
    let hash = PHP_BCRYPT_HASH;
    let id = user.id;
    db::query!("UPDATE users SET password = {hash} WHERE id = {id}")
        .update()
        .await?;

    let response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    response.assert_redirect_to("/dashboard").assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn a_wrong_password_is_rejected(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_redirect()
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn users_can_register_and_land_on_the_dashboard(app: Application) -> laravel::Result<()> {
    app::seeders::bnd::bnd().await?;

    let response = app
        .post("/register")
        .form([
            ("name", "Pengguna Uji"),
            ("email", "uji@example.com"),
            ("phone", "081234567890"),
            ("company_name", "PT Uji Sejahtera"),
            ("password", "password"),
            ("password_confirmation", "password"),
        ])
        .await;

    response.assert_redirect_to("/dashboard").assert_authenticated();

    Ok(())
}

#[laravel::test]
async fn the_dashboard_redirects_by_role(app: Application) -> laravel::Result<()> {
    let umkm = create!(User::factory() { password: "password" }).await?;
    let admin = create!(User::factory().admin() { password: "password" }).await?;
    let super_admin = create!(User::factory().super_admin() { password: "password" }).await?;

    app.get("/dashboard")
        .acting_as(&umkm)
        .await
        .assert_redirect_to("/app/dashboard");
    app.get("/dashboard")
        .acting_as(&admin)
        .await
        .assert_redirect_to("/");
    app.get("/dashboard")
        .acting_as(&super_admin)
        .await
        .assert_redirect_to("/superadmin/dashboard");

    Ok(())
}

#[laravel::test]
async fn guests_are_redirected_to_login(app: Application) -> laravel::Result<()> {
    app.get("/dashboard").await.assert_redirect_to("/login");
    app.get("/profile").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn users_can_update_their_profile_and_password(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.patch("/profile")
        .acting_as(&user)
        .form([("name", "Nama Baru"), ("email", "baru@example.com")])
        .await
        .assert_redirect_to("/profile");

    let updated = User::find_or_fail(user.id).await?;
    assert_eq!(updated.name, "Nama Baru");
    assert_eq!(updated.email, "baru@example.com");
    assert!(updated.email_verified_at.is_none());

    app.put("/password")
        .acting_as(&updated)
        .form([
            ("current_password", "password"),
            ("password", "new-password"),
            ("password_confirmation", "new-password"),
        ])
        .await
        .assert_redirect();

    app.post("/login")
        .form([("email", "baru@example.com"), ("password", "new-password")])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    Ok(())
}

#[laravel::test]
async fn account_deletion_requires_the_password(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.delete("/profile")
        .acting_as(&user)
        .form([("password", "wrong-password")])
        .await
        .assert_redirect();

    assert!(User::find(user.id).await?.is_some());

    app.delete("/profile")
        .acting_as(&user)
        .form([("password", "password")])
        .await
        .assert_redirect_to("/");

    assert!(User::find(user.id).await?.is_none());

    Ok(())
}
