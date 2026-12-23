use laravel::model::create;

use crate::models::{Menu, RoleMenuAccess, User, UserMenuAccess, UserRole};

/// One seeded menu: key, Indonesian label, guarded path prefix, nav group,
/// sort order, and the roles allowed by default. The defaults reproduce the
/// PHP role gating exactly (super_admin passes every area, admin passes the
/// admin area, umkm passes the UMKM area, everyone passes account pages).
pub struct MenuDefinition {
    pub key: &'static str,
    pub label: &'static str,
    pub path: &'static str,
    pub icon: &'static str,
    pub group_label: &'static str,
    pub sort_order: i32,
    pub roles: &'static [UserRole],
}

pub const MENU_DEFINITIONS: &[MenuDefinition] = &[
    // Tenant Admin (legacy role `umkm`) — BisnisNusantaraDigital workspace.
    MenuDefinition {
        key: "app.dashboard",
        label: "Dashboard",
        path: "/app/dashboard",
        icon: "home",
        group_label: "Ringkasan",
        sort_order: 10,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.profile",
        label: "Profil Perusahaan",
        path: "/app/profil",
        icon: "building",
        group_label: "Website",
        sort_order: 20,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.appearance",
        label: "Tampilan Website",
        path: "/app/tampilan",
        icon: "palette",
        group_label: "Website",
        sort_order: 30,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.seo",
        label: "SEO",
        path: "/app/seo",
        icon: "search",
        group_label: "Website",
        sort_order: 40,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.domain",
        label: "Domain",
        path: "/app/domain",
        icon: "globe",
        group_label: "Website",
        sort_order: 50,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.preview",
        label: "Pratinjau",
        path: "/app/pratinjau",
        icon: "eye",
        group_label: "Website",
        sort_order: 60,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.pages",
        label: "Halaman & Section",
        path: "/app/konten/halaman",
        icon: "pages",
        group_label: "Konten",
        sort_order: 70,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.services",
        label: "Layanan",
        path: "/app/konten/layanan",
        icon: "briefcase",
        group_label: "Konten",
        sort_order: 80,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.products",
        label: "Produk",
        path: "/app/konten/produk",
        icon: "cube",
        group_label: "Konten",
        sort_order: 90,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.portfolios",
        label: "Portofolio",
        path: "/app/konten/portofolio",
        icon: "folder",
        group_label: "Konten",
        sort_order: 100,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.galleries",
        label: "Galeri",
        path: "/app/konten/galeri",
        icon: "photo",
        group_label: "Konten",
        sort_order: 110,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.testimonials",
        label: "Testimoni",
        path: "/app/konten/testimoni",
        icon: "star",
        group_label: "Konten",
        sort_order: 120,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.articles",
        label: "Artikel",
        path: "/app/konten/artikel",
        icon: "document",
        group_label: "Konten",
        sort_order: 130,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.messages",
        label: "Pesan Masuk",
        path: "/app/pesan",
        icon: "chat",
        group_label: "Pelanggan",
        sort_order: 140,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.seminar",
        label: "Seminar",
        path: "/app/seminar",
        icon: "calendar",
        group_label: "Pelanggan",
        sort_order: 145,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.billing",
        label: "Langganan & Tagihan",
        path: "/app/langganan",
        icon: "receipt",
        group_label: "Langganan",
        sort_order: 150,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.services_pro",
        label: "Layanan Profesional",
        path: "/app/layanan-profesional",
        icon: "sparkles",
        group_label: "Langganan",
        sort_order: 160,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "app.notifications",
        label: "Notifikasi",
        path: "/app/notifikasi",
        icon: "bell",
        group_label: "Akun",
        sort_order: 170,
        roles: &[UserRole::Umkm, UserRole::SuperAdmin],
    },
    // Super Admin — platform operations, grouped Majoo-style so the many
    // menus stay scannable: Ringkasan / Pelanggan & Transaksi / Katalog / Sistem.
    MenuDefinition {
        key: "superadmin.dashboard",
        label: "Dashboard",
        path: "/superadmin/dashboard",
        icon: "home",
        group_label: "Ringkasan",
        sort_order: 210,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.reports",
        label: "Laporan",
        path: "/superadmin/reports",
        icon: "chart",
        group_label: "Ringkasan",
        sort_order: 220,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.tenants",
        label: "Tenant",
        path: "/superadmin/tenants",
        icon: "building",
        group_label: "Pelanggan & Transaksi",
        sort_order: 230,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.invoices",
        label: "Invoice",
        path: "/superadmin/invoices",
        icon: "receipt",
        group_label: "Pelanggan & Transaksi",
        sort_order: 240,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.packages",
        label: "Paket",
        path: "/superadmin/packages",
        icon: "cube",
        group_label: "Katalog Platform",
        sort_order: 250,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.addons",
        label: "Add-on",
        path: "/superadmin/addons",
        icon: "puzzle",
        group_label: "Katalog Platform",
        sort_order: 260,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.templates",
        label: "Template",
        path: "/superadmin/templates",
        icon: "palette",
        group_label: "Katalog Platform",
        sort_order: 270,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.services",
        label: "Layanan Profesional",
        path: "/superadmin/services",
        icon: "briefcase",
        group_label: "Katalog Platform",
        sort_order: 280,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.notifications",
        label: "Notifikasi",
        path: "/superadmin/notifikasi",
        icon: "bell",
        group_label: "Sistem",
        sort_order: 290,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.users",
        label: "Kelola Users",
        path: "/superadmin/users",
        icon: "users",
        group_label: "Sistem",
        sort_order: 300,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.settings",
        label: "Pengaturan Platform",
        path: "/superadmin/settings",
        icon: "cog",
        group_label: "Sistem",
        sort_order: 310,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "superadmin.menus",
        label: "Kelola Menu & Akses",
        path: "/superadmin/menus",
        icon: "menu",
        group_label: "Sistem",
        sort_order: 320,
        roles: &[UserRole::SuperAdmin],
    },
    MenuDefinition {
        key: "account.profile",
        label: "Pengaturan Akun",
        path: "/profile",
        icon: "user",
        group_label: "Akun",
        sort_order: 330,
        roles: &[UserRole::Umkm, UserRole::Admin, UserRole::SuperAdmin],
    },
];

const ALL_ROLES: [UserRole; 3] = [UserRole::Umkm, UserRole::Admin, UserRole::SuperAdmin];

/// Seed every menu plus a full role×menu access matrix from MENU_DEFINITIONS.
/// Idempotent: menus whose key left the definitions are removed (with their
/// access rows), existing menus are updated in place.
pub async fn seed_menus() -> laravel::Result<()> {
    use laravel::model::update;

    let existing = all_menus().await?;
    for menu in &existing {
        if !MENU_DEFINITIONS.iter().any(|definition| definition.key == menu.key) {
            for row in RoleMenuAccess::query()
                .filter(RoleMenuAccess::menu_id.eq(menu.id))
                .get()
                .await?
            {
                row.delete().await?;
            }
            for row in UserMenuAccess::query()
                .filter(UserMenuAccess::menu_id.eq(menu.id))
                .get()
                .await?
            {
                row.delete().await?;
            }
            menu.clone().delete().await?;
        }
    }

    for definition in MENU_DEFINITIONS {
        let menu = match existing.iter().find(|menu| menu.key == definition.key) {
            Some(menu) => {
                let mut menu = menu.clone();
                update!(menu {
                    label: definition.label.to_string(),
                    path: definition.path.to_string(),
                    icon: Some(definition.icon.to_string()),
                    group_label: Some(definition.group_label.to_string()),
                    sort_order: definition.sort_order,
                    is_active: true,
                })
                .await?;
                menu
            }
            None => {
                create!(Menu {
                    key: definition.key.to_string(),
                    label: definition.label.to_string(),
                    path: definition.path.to_string(),
                    icon: Some(definition.icon.to_string()),
                    group_label: Some(definition.group_label.to_string()),
                    sort_order: definition.sort_order,
                    is_active: true,
                })
                .await?
            }
        };

        for role in ALL_ROLES {
            let can_access = definition.roles.contains(&role);
            let row = RoleMenuAccess::query()
                .filter(RoleMenuAccess::menu_id.eq(menu.id) & RoleMenuAccess::role.eq(role))
                .first()
                .await?;
            match row {
                Some(mut row) => {
                    update!(row { can_access }).await?;
                }
                None => {
                    create!(RoleMenuAccess {
                        role,
                        menu_id: menu.id,
                        can_access,
                    })
                    .await?;
                }
            }
        }
    }
    Ok(())
}

/// The menu guarding a request path: longest path-prefix match on segment
/// boundaries ("/admin/content-map" beats "/admin/content" for the map).
fn path_matches_menu(path: &str, menu_path: &str, menu_key: &str) -> bool {
    if path == menu_path || path.starts_with(&format!("{menu_path}/")) {
        return true;
    }
    // Section mutations live under /app/konten/section/* but belong to the
    // "Halaman & Section" menu, so disabling that menu also blocks them.
    menu_key == "app.pages" && (path == "/app/konten/section" || path.starts_with("/app/konten/section/"))
}

pub fn menu_for_path<'a>(menus: &'a [Menu], path: &str) -> Option<&'a Menu> {
    menus
        .iter()
        .filter(|menu| path_matches_menu(path, &menu.path, &menu.key))
        .max_by_key(|menu| menu.path.len())
}

/// Effective access: per-user override wins, then the role default, else deny.
/// An inactive menu denies everyone except super_admin (who always bypasses).
pub fn effective_access(
    user: &User,
    menu: &Menu,
    role_access: &[RoleMenuAccess],
    user_access: &[UserMenuAccess],
) -> bool {
    if user.is_super_admin() {
        return true;
    }
    if !menu.is_active {
        return false;
    }
    if let Some(override_row) = user_access
        .iter()
        .find(|row| row.user_id == user.id && row.menu_id == menu.id)
    {
        return override_row.can_access;
    }
    role_access
        .iter()
        .find(|row| row.role == user.role && row.menu_id == menu.id)
        .map(|row| row.can_access)
        .unwrap_or(false)
}

pub async fn all_menus() -> laravel::Result<Vec<Menu>> {
    Menu::query()
        .order_by(Menu::sort_order.asc())
        .order_by(Menu::id.asc())
        .get()
        .await
}

pub async fn access_rows() -> laravel::Result<(Vec<RoleMenuAccess>, Vec<UserMenuAccess>)> {
    let role_access = RoleMenuAccess::query().get().await?;
    let user_access = UserMenuAccess::query().get().await?;
    Ok((role_access, user_access))
}

/// Menus the user may open right now (active + effective access), in nav order.
pub async fn accessible_menus(user: &User) -> laravel::Result<Vec<MenuNav>> {
    let menus = all_menus().await?;
    if menus.is_empty() {
        return Ok(definition_nav(user));
    }
    let (role_access, user_access) = access_rows().await?;
    Ok(menus
        .into_iter()
        .filter(|menu| nav_visible(user, &menu.key))
        .filter(|menu| effective_access(user, menu, &role_access, &user_access))
        .map(|menu| MenuNav {
            key: menu.key,
            label: menu.label,
            path: menu.path,
            icon: menu.icon,
            group_label: menu.group_label,
        })
        .collect())
}

/// Whether the user may open the page at `path`. Paths no menu guards are
/// allowed (public and auth routes are not menu-gated). Before the menus
/// table is seeded, the built-in definitions decide, so gating is correct
/// from the first request.
pub async fn can_access_path(user: &User, path: &str) -> laravel::Result<bool> {
    if user.is_super_admin() {
        return Ok(true);
    }
    let menus = all_menus().await?;
    if menus.is_empty() {
        return Ok(definition_allows(user, path));
    }
    let Some(menu) = menu_for_path(&menus, path) else {
        return Ok(true);
    };
    let (role_access, user_access) = access_rows().await?;
    Ok(effective_access(user, menu, &role_access, &user_access))
}

fn definition_for_path(path: &str) -> Option<&'static MenuDefinition> {
    MENU_DEFINITIONS
        .iter()
        .filter(|definition| path_matches_menu(path, definition.path, definition.key))
        .max_by_key(|definition| definition.path.len())
}

fn definition_allows(user: &User, path: &str) -> bool {
    definition_for_path(path)
        .map(|definition| definition.roles.contains(&user.role))
        .unwrap_or(true)
}

fn definition_nav(user: &User) -> Vec<MenuNav> {
    MENU_DEFINITIONS
        .iter()
        .filter(|definition| nav_visible(user, definition.key))
        .filter(|definition| user.is_super_admin() || definition.roles.contains(&user.role))
        .map(|definition| MenuNav {
            key: definition.key.to_string(),
            label: definition.label.to_string(),
            path: definition.path.to_string(),
            icon: Some(definition.icon.to_string()),
            group_label: Some(definition.group_label.to_string()),
        })
        .collect()
}

/// Serializable nav entry shared with Inertia.
#[derive(serde::Serialize)]
pub struct MenuNav {
    pub key: String,
    pub label: String,
    pub path: String,
    pub icon: Option<String>,
    pub group_label: Option<String>,
}

/// Which workspace a menu belongs to in the sidebar. Super Admin sees the
/// platform menus only (tenant workspace menus would 404 without a tenant),
/// tenant Admin sees the /app menus only; account settings show for both.
fn nav_visible(user: &User, key: &str) -> bool {
    if key.starts_with("account.") {
        return true;
    }
    if user.is_super_admin() {
        return key.starts_with("superadmin.");
    }
    key.starts_with("app.")
}
