use laravel::console::{Console, command};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{
    Gallery, Package, Section, SectionType, Subscription, SubscriptionSource, SubscriptionStatus,
    Tenant, UmkmProfile, User, UserRole, Website,
};
use crate::services::{menus, provisioning, slug};

/// One-shot, idempotent pivot migration: seed the BND catalog, turn every
/// legacy UMKM profile into a tenant with a published Corporate website
/// and a 12-month Starter subscription (source=migration), and suspend
/// legacy dinas admin accounts. Safe to re-run.
#[command("bnd:migrate")]
async fn bnd_migrate(console: &mut Console) -> laravel::Result<()> {
    console.line("Seeding menu BND...");
    menus::seed_menus().await?;

    console.line("Seeding katalog BND (paket, add-on, template, layanan, setting)...");
    crate::seeders::bnd::bnd().await?;

    let starter = Package::query()
        .filter(Package::slug.eq("starter"))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let profiles = UmkmProfile::query()
        .with((UmkmProfile::category, UmkmProfile::district))
        .get()
        .await?;

    console.line(format!("Memigrasi {} profil UMKM menjadi tenant...", profiles.len()));

    for profile in profiles {
        let already = Tenant::query()
            .filter(Tenant::migrated_from_umkm_profile_id.eq(profile.id))
            .first()
            .await?;
        if already.is_some() {
            console.line(format!("- {} sudah termigrasi, dilewati.", profile.nama_usaha));
            continue;
        }

        let owner_exists = Tenant::query()
            .filter(Tenant::owner_user_id.eq(profile.user_id))
            .exists()
            .await?;
        if owner_exists {
            console.line(format!(
                "- {} pemiliknya sudah punya tenant, dilewati.",
                profile.nama_usaha
            ));
            continue;
        }

        let user = User::query().filter(User::id.eq(profile.user_id)).first().await?;
        let Some(user) = user else {
            console.line(format!("- {} pemilik tidak ditemukan, dilewati.", profile.nama_usaha));
            continue;
        };

        let tenant_slug = slug::unique_tenant_slug(&profile.slug, None).await?;
        let maps_url = match (&profile.latitude, &profile.longitude) {
            (Some(lat), Some(lng)) => Some(format!("https://www.google.com/maps?q={lat},{lng}")),
            _ => None,
        };

        let tenant = create!(Tenant {
            owner_user_id: user.id,
            company_name: profile.nama_usaha.clone(),
            slug: tenant_slug,
            logo_path: profile.logo_path.clone(),
            tagline: Some(format!(
                "{} di {}, Salatiga",
                profile.category.nama_kategori, profile.district.nama_kecamatan
            )),
            description: Some(profile.deskripsi.clone()),
            business_category: Some(profile.category.nama_kategori.clone()),
            address: profile.alamat_lengkap.clone(),
            city: Some("Salatiga".to_owned()),
            province: Some("Jawa Tengah".to_owned()),
            country: Some("Indonesia".to_owned()),
            email: Some(user.email.clone()),
            whatsapp: Some(profile.whatsapp.clone()),
            maps_url,
            photo_path: profile.photos_vec().first().cloned(),
            migrated_from_umkm_profile_id: Some(profile.id),
        })
        .await?;

        let website = provisioning::create_website_with_defaults(&tenant).await?;

        // Carry the legacy gallery photos into the tenant gallery.
        for (index, photo) in profile.photos_vec().into_iter().enumerate() {
            create!(Gallery {
                tenant_id: tenant.id,
                image_path: photo,
                title: Some(profile.nama_usaha.clone()),
                alt_text: Some(format!("Foto {}", profile.nama_usaha)),
                sort_order: index as i32 * 10,
            })
            .await?;
        }

        // About section body from the legacy description.
        let home = crate::models::Page::query()
            .filter(
                crate::models::Page::tenant_id.eq(tenant.id)
                    & crate::models::Page::r#type.eq(crate::models::PageType::Home),
            )
            .first()
            .await?;
        if let Some(home) = home {
            let about = Section::query()
                .filter(
                    Section::page_id.eq(home.id) & Section::r#type.eq(SectionType::About),
                )
                .first()
                .await?;
            if let Some(mut about) = about {
                update!(about { body: Some(profile.deskripsi.clone()) }).await?;
            }
        }

        // Publish immediately: the business was already public.
        let mut website: Website = website;
        update!(website {
            is_published: true,
            published_at: Some(laravel::now().timestamp()),
        })
        .await?;

        let now = laravel::now().timestamp();
        create!(Subscription {
            tenant_id: tenant.id,
            package_id: starter.id,
            status: SubscriptionStatus::Active,
            source: SubscriptionSource::Migration,
            period_months: 12,
            price_snapshot: 0,
            starts_at: now.clone(),
            ends_at: now.plus(12.months()),
        })
        .await?;

        console.line(format!(
            "- {} -> tenant /s/{} (Starter 12 bulan, migrasi).",
            profile.nama_usaha, tenant.slug
        ));
    }

    // Legacy dinas admins lose platform access under BND's two-role model.
    let dinas_admins = User::query()
        .filter(User::role.eq(UserRole::Admin))
        .get()
        .await?;
    for mut admin in dinas_admins {
        if admin.suspended_at.is_none() {
            update!(admin {
                suspended_at: Some(laravel::now().timestamp()),
                suspension_note: Some(
                    "Dinonaktifkan pada migrasi BisnisNusantaraDigital: role Admin dinas tidak ada di model dua role BND."
                        .to_owned(),
                ),
            })
            .await?;
            console.line(format!("- Akun admin dinas {} dinonaktifkan.", admin.email));
        }
    }

    console.line("Migrasi BND selesai.");
    Ok(())
}
