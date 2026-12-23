use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::app::present;
use crate::models::{Addon, Package, WebsiteTemplate};
use crate::services::settings;

/// Cache props landing 30 detik: empat query DB per request membuat
/// TTFB SSR berlonjak (terukur sampai 613 ms di kontainer). Data
/// landing bersifat publik dan berubah hanya lewat Super Admin,
/// yang menginvalidasi cache ini pada setiap mutasi.
/// Kedaluwarsa TTL dilayani stale-while-revalidate: request pertama
/// setelah 30 detik menerima entri lama dan memicu refresh latar
/// (satu saja, dijaga REFRESHING), jadi tidak ada pengunjung yang
/// membayar regenerasi sinkron (TTFB lokal maks 524 ms terukur
/// 15 Des 2026). Invalidasi SA tetap sinkron: cache dikosongkan,
/// request berikutnya regenerasi di tempat dan melihat data baru.
struct LandingCache {
    at: Instant,
    packages: Vec<Package>,
    addons: Vec<Addon>,
    templates: Vec<WebsiteTemplate>,
    wa_center_link: Option<String>,
    demo: present::DemoProps,
}

fn landing_cache() -> &'static Mutex<Option<LandingCache>> {
    static CACHE: OnceLock<Mutex<Option<LandingCache>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(None))
}

/// Generasi invalidasi: query yang berjalan bersamaan dengan mutasi
/// SA tidak boleh menimpa cache dengan snapshot pra-mutasi.
static GENERATION: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

/// Penjaga anti-stampede refresh latar SWR: hanya satu regenerasi
/// berjalan pada satu waktu; request stale lain langsung dilayani.
static REFRESHING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Backoff kegagalan refresh latar (epoch detik): refresh yang
/// gagal tidak dicoba ulang oleh setiap request stale — jeda 30
/// detik, kegagalan tercatat di log (review jury8: staleness
/// tanpa batas + tanpa log tidak boleh diam).
static REFRESH_FAILED_AT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

fn epoch_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

struct RefreshGuard;
impl Drop for RefreshGuard {
    fn drop(&mut self) {
        REFRESHING.store(false, std::sync::atomic::Ordering::SeqCst);
    }
}

pub fn invalidate_landing_cache() {
    GENERATION.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    if let Ok(mut cache) = landing_cache().lock() {
        *cache = None;
    }
}

type LandingData = (
    Vec<Package>,
    Vec<Addon>,
    Vec<WebsiteTemplate>,
    Option<String>,
    present::DemoProps,
);

fn cached_entry() -> Option<(bool, LandingData)> {
    let cache = landing_cache().lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    cache.as_ref().map(|entry| {
        (
            entry.at.elapsed() < Duration::from_secs(30),
            (
                entry.packages.clone(),
                entry.addons.clone(),
                entry.templates.clone(),
                entry.wa_center_link.clone(),
                entry.demo.clone(),
            ),
        )
    })
}

/// Regenerasi penuh + simpan ke cache bila generasi belum berubah
/// (mutasi SA di tengah query tidak boleh ditimpa snapshot lama).
async fn refresh_landing_cache() -> laravel::Result<LandingData> {
    let generation = GENERATION.load(std::sync::atomic::Ordering::SeqCst);

    let packages = Package::query()
        .filter(Package::is_active.eq(true))
        .order_by(Package::sort_order)
        .get()
        .await?;

    let addons = Addon::query()
        .filter(Addon::is_active.eq(true) & Addon::is_sellable.eq(true))
        .order_by(Addon::sort_order)
        .get()
        .await?;

    let templates = WebsiteTemplate::query()
        .filter(WebsiteTemplate::is_active.eq(true))
        .order_by(WebsiteTemplate::sort_order)
        .get()
        .await?;

    let wa_center_link =
        settings::wa_center_link("Halo, saya ingin bertanya tentang Nusantara Bisnis Digital.").await?;

    // Showcase landing membaca konten tenant demo yang sama dengan
    // situs tenantnya (satu sumber: data warung-makan-bu-siti).
    // demo_props tidak pernah gagal (SF-5): error query jatuh ke
    // konstanta demo, landing tetap 200.
    let demo = present::demo_props().await;

    // Generasi dicek ulang DI DALAM lock: invalidasi SA yang
    // mendarat di antara cek dan lock tidak boleh ditimpa
    // snapshot pra-mutasi berstempel segar (review jury8).
    let mut cache = landing_cache().lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    if GENERATION.load(std::sync::atomic::Ordering::SeqCst) == generation {
        *cache = Some(LandingCache {
            at: Instant::now(),
            packages: packages.clone(),
            addons: addons.clone(),
            templates: templates.clone(),
            wa_center_link: wa_center_link.clone(),
            demo: demo.clone(),
        });
    }

    Ok((packages, addons, templates, wa_center_link, demo))
}

async fn landing_data() -> laravel::Result<LandingData> {
    if let Some((fresh, data)) = cached_entry() {
        let backoff_ok =
            epoch_secs().saturating_sub(REFRESH_FAILED_AT.load(std::sync::atomic::Ordering::SeqCst))
                >= 30;
        if !fresh
            && backoff_ok
            && REFRESHING
                .compare_exchange(
                    false,
                    true,
                    std::sync::atomic::Ordering::SeqCst,
                    std::sync::atomic::Ordering::SeqCst,
                )
                .is_ok()
        {
            // Stale-while-revalidate: sajikan entri lama sekarang,
            // refresh di latar. Kegagalan refresh mempertahankan
            // entri lama, tercatat, dan jeda 30 detik sebelum
            // percobaan berikutnya.
            laravel::task::spawn(async {
                let _guard = RefreshGuard;
                if let Err(error) = refresh_landing_cache().await {
                    REFRESH_FAILED_AT.store(epoch_secs(), std::sync::atomic::Ordering::SeqCst);
                    tracing::warn!(%error, "refresh cache landing latar gagal; entri stale dipertahankan");
                }
            });
        }
        return Ok(data);
    }

    // Dingin (start / baru diinvalidasi SA): regenerasi sinkron
    // agar mutasi SA langsung terlihat request berikutnya.
    refresh_landing_cache().await
}

async fn landing_props() -> laravel::Result<(
    Vec<present::PackageProps>,
    Vec<present::AddonProps>,
    Vec<present::TemplateProps>,
    Option<String>,
    present::DemoProps,
)> {
    let (packages, addons, templates, wa_center_link, demo) = landing_data().await?;

    // Landing shows every template as accessible for showcase purposes.
    let showcase_entitlement = crate::services::entitlements::Entitlement {
        state: crate::services::entitlements::AccessState::Active {
            ends_at: laravel::now().timestamp(),
        },
        subscription: None,
        package: None,
        quotas: crate::services::entitlements::Quotas::default(),
        usage: crate::services::entitlements::Usage::default(),
        features: Vec::new(),
        template_tier: crate::models::TemplateTier::Premium,
        active_addons: Vec::new(),
    };

    Ok((
        packages.iter().map(present::package_props).collect(),
        addons.iter().map(present::addon_props).collect(),
        templates
            .iter()
            .map(|template| present::template_props(template, &showcase_entitlement))
            .collect(),
        wa_center_link,
        demo,
    ))
}

pub async fn index() -> laravel::Result<Response> {
    let (packages, addons, templates, wa_center_link, demo) = landing_props().await?;

    Ok(inertia::render(
        "Public/Home",
        props! {
            packages => packages,
            addons => addons,
            templates => templates,
            wa_center_link => wa_center_link,
            demo => demo,
        },
    )
    .into_response())
}

pub async fn pricing() -> laravel::Result<Response> {
    let (packages, addons, templates, wa_center_link, _demo) = landing_props().await?;

    Ok(inertia::render(
        "Public/Pricing",
        props! {
            packages => packages,
            addons => addons,
            templates => templates,
            wa_center_link => wa_center_link,
        },
    )
    .into_response())
}
