use app::models::{Menu, Section, Tenant, User, UserMenuAccess};
use app::services::{menus, provisioning};
use laravel::model::{create, update};
use laravel::testing::prelude::*;

async fn menu_by_key(key: &str) -> laravel::Result<Menu> {
    Ok(Menu::query()
        .filter(Menu::key.eq(key))
        .first()
        .await?
        .expect("menu seeded"))
}

async fn seed_all() -> laravel::Result<()> {
    app::seeders::bnd::bnd().await?;
    menus::seed_menus().await?;
    Ok(())
}

async fn tenant_admin() -> laravel::Result<(User, Tenant)> {
    let user = create!(User::factory() {}).await?;
    let tenant = provisioning::provision_tenant(&user, "PT Menu Uji", Some("081200000000")).await?;
    Ok((user, tenant))
}

#[laravel::test]
async fn seeded_defaults_reproduce_role_gating(app: Application) -> laravel::Result<()> {
    seed_all().await?;

    let (tenant_admin, _tenant) = tenant_admin().await?;
    let sa = create!(User::factory().super_admin() {}).await?;

    // Tenant Admin reaches the workspace, not the platform area.
    app.get("/app/dashboard").acting_as(&tenant_admin).await.assert_ok();
    app.get("/superadmin/dashboard")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();
    app.get("/superadmin/tenants")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();

    // Super Admin reaches everything.
    app.get("/superadmin/dashboard").acting_as(&sa).await.assert_ok();
    app.get("/superadmin/tenants").acting_as(&sa).await.assert_ok();

    // Public routes are not menu-gated; legacy catalog redirects home.
    app.get("/").acting_as(&tenant_admin).await.assert_ok();
    app.get("/katalog")
        .acting_as(&tenant_admin)
        .await
        .assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn a_user_override_deny_beats_the_role_allow(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;
    let billing = menu_by_key("app.billing").await?;

    create!(UserMenuAccess {
        user_id: tenant_admin.id,
        menu_id: billing.id,
        can_access: false,
    })
    .await?;

    app.get("/app/langganan")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();
    // Other workspace pages still work.
    app.get("/app/dashboard").acting_as(&tenant_admin).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn a_user_override_allow_beats_the_role_deny(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;
    let reports = menu_by_key("superadmin.reports").await?;

    create!(UserMenuAccess {
        user_id: tenant_admin.id,
        menu_id: reports.id,
        can_access: true,
    })
    .await?;

    app.get("/superadmin/reports")
        .acting_as(&tenant_admin)
        .await
        .assert_ok();
    // The rest of the platform area stays closed.
    app.get("/superadmin/dashboard")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn super_admin_bypasses_even_a_deny_override(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = create!(User::factory().super_admin() {}).await?;
    let users_menu = menu_by_key("superadmin.users").await?;

    create!(UserMenuAccess {
        user_id: sa.id,
        menu_id: users_menu.id,
        can_access: false,
    })
    .await?;

    app.get("/superadmin/users").acting_as(&sa).await.assert_ok();
    app.get("/superadmin/menus").acting_as(&sa).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn an_inactive_menu_is_denied_and_hidden_from_nav(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;
    let mut seo = menu_by_key("app.seo").await?;

    update!(seo { is_active: false }).await?;

    app.get("/app/seo").acting_as(&tenant_admin).await.assert_forbidden();

    let nav = menus::accessible_menus(&tenant_admin).await?;
    assert!(!nav.iter().any(|item| item.key == "app.seo"));
    assert!(nav.iter().any(|item| item.key == "app.dashboard"));

    Ok(())
}

#[laravel::test]
async fn nav_props_contain_only_accessible_menus(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;

    let nav = menus::accessible_menus(&tenant_admin).await?;
    let keys: Vec<&str> = nav.iter().map(|item| item.key.as_str()).collect();
    assert!(keys.contains(&"app.dashboard"));
    assert!(keys.contains(&"app.billing"));
    assert!(keys.contains(&"account.profile"));
    assert!(!keys.iter().any(|key| key.starts_with("superadmin.")));

    // The shared Inertia prop carries the same list.
    let response = app.get("/profile").acting_as(&tenant_admin).await;
    response.assert_ok();
    assert!(response.text().contains("app.dashboard"));
    assert!(!response.text().contains("superadmin.tenants"));

    Ok(())
}

#[laravel::test]
async fn the_menus_page_is_super_admin_only_and_changes_apply_immediately(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = create!(User::factory().super_admin() {}).await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;
    let reports = menu_by_key("superadmin.reports").await?;

    app.get("/superadmin/menus")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();

    // Grant the tenant-admin role the reports menu through the UI endpoint.
    app.post(format!("/superadmin/menus/{}/role-access", reports.id))
        .acting_as(&sa)
        .form([("role", "umkm"), ("can_access", "1")])
        .await
        .assert_redirect();

    app.get("/superadmin/reports")
        .acting_as(&tenant_admin)
        .await
        .assert_ok();

    Ok(())
}

#[laravel::test]
async fn nav_is_split_by_workspace(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, _tenant) = tenant_admin().await?;
    let sa = create!(User::factory().super_admin() {}).await?;

    let sa_nav = menus::accessible_menus(&sa).await?;
    let sa_keys: Vec<&str> = sa_nav.iter().map(|item| item.key.as_str()).collect();
    assert!(sa_keys.contains(&"superadmin.dashboard"));
    assert!(sa_keys.contains(&"superadmin.notifications"));
    assert!(sa_keys.contains(&"superadmin.menus"));
    assert!(sa_keys.contains(&"account.profile"));
    assert!(!sa_keys.iter().any(|key| key.starts_with("app.")));

    let tenant_nav = menus::accessible_menus(&tenant_admin).await?;
    let tenant_keys: Vec<&str> = tenant_nav.iter().map(|item| item.key.as_str()).collect();
    assert!(tenant_keys.contains(&"app.products"));
    assert!(tenant_keys.contains(&"app.notifications"));
    assert!(tenant_keys.contains(&"account.profile"));
    assert!(!tenant_keys.iter().any(|key| key.starts_with("superadmin.")));

    let response = app.get("/superadmin/dashboard").acting_as(&sa).await;
    response.assert_ok();
    assert!(response.text().contains("superadmin.notifications"));
    assert!(!response.text().contains("app.products"));

    Ok(())
}

#[laravel::test]
async fn section_mutations_follow_pages_menu_gate(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let (tenant_admin, tenant) = tenant_admin().await?;
    let pages = menu_by_key("app.pages").await?;
    let section = Section::query()
        .filter(Section::tenant_id.eq(tenant.id))
        .first()
        .await?
        .expect("home section exists");

    let deny = create!(UserMenuAccess {
        user_id: tenant_admin.id,
        menu_id: pages.id,
        can_access: false,
    })
    .await?;

    app.get("/app/konten/halaman")
        .acting_as(&tenant_admin)
        .await
        .assert_forbidden();
    app.post(format!("/app/konten/section/{}", section.id))
        .acting_as(&tenant_admin)
        .form([("type", "text"), ("title", "Diblokir"), ("is_active", "1")])
        .await
        .assert_forbidden();

    deny.delete().await?;
    app.post(format!("/app/konten/section/{}", section.id))
        .acting_as(&tenant_admin)
        .form([("type", "text"), ("title", "Section Boleh"), ("is_active", "1")])
        .await
        .assert_redirect();

    Ok(())
}

#[laravel::test]
async fn menu_icon_and_path_are_validated_and_editable(app: Application) -> laravel::Result<()> {
    seed_all().await?;
    let sa = create!(User::factory().super_admin() {}).await?;

    app.post("/superadmin/menus")
        .acting_as(&sa)
        .from("/superadmin/menus")
        .form([
            ("key", "superadmin.uji"),
            ("label", "Menu Uji"),
            ("path", "https://example.com/uji"),
            ("icon", "grid"),
            ("group_label", "Sistem"),
            ("sort_order", "999"),
        ])
        .await
        .assert_redirect_back_with_errors(&["path"]);

    app.post("/superadmin/menus")
        .acting_as(&sa)
        .from("/superadmin/menus")
        .form([
            ("key", "superadmin.uji"),
            ("label", "Menu Uji"),
            ("path", "/superadmin/reports"),
            ("icon", "ikon-tidak-ada"),
            ("group_label", "Sistem"),
            ("sort_order", "999"),
        ])
        .await
        .assert_redirect_back_with_errors(&["icon"]);

    app.post("/superadmin/menus")
        .acting_as(&sa)
        .form([
            ("key", "superadmin.uji"),
            ("label", "Menu Uji"),
            ("path", "/superadmin/reports"),
            ("icon", "chart"),
            ("group_label", "Sistem"),
            ("sort_order", "999"),
        ])
        .await
        .assert_redirect();

    let menu = menu_by_key("superadmin.uji").await?;
    assert_eq!(menu.icon.as_deref(), Some("chart"));

    app.put(format!("/superadmin/menus/{}", menu.id))
        .acting_as(&sa)
        .form([
            ("label", "Menu Uji Baru"),
            ("path", "/superadmin/tenants"),
            ("icon", "users"),
            ("group_label", "Pelanggan & Transaksi"),
            ("sort_order", "998"),
            ("is_active", "1"),
        ])
        .await
        .assert_redirect();

    let updated = Menu::find_or_fail(menu.id).await?;
    assert_eq!(updated.label, "Menu Uji Baru");
    assert_eq!(updated.path, "/superadmin/tenants");
    assert_eq!(updated.icon.as_deref(), Some("users"));
    assert_eq!(updated.group_label.as_deref(), Some("Pelanggan & Transaksi"));

    Ok(())
}
