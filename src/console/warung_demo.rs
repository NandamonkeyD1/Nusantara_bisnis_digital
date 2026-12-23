use laravel::console::{Console, command};
use laravel::prelude::*;

use crate::services::warung_demo as demo;

/// Terapkan konten demo Warung Makan Bu Siti (menu, harga, layanan,
/// testimoni, jam buka) ke tenant demo. Idempoten — aman dijalankan
/// berulang kali di produksi saat deploy; tenant lain tidak disentuh.
#[command("bnd:warung-demo")]
async fn warung_demo(console: &mut Console) -> laravel::Result<()> {
    let summary = demo::apply().await?;
    console.line(format!(
        "Konten demo Warung Makan Bu Siti diterapkan (tenant #{}): {} layanan, {} menu, {} testimoni, {} portofolio acara, {} artikel, {} foto galeri diberi judul, {} baris non-kanonis dinonaktifkan.",
        summary.tenant_id,
        summary.services,
        summary.products,
        summary.testimonials,
        summary.portfolios,
        summary.articles,
        summary.galleries_retitled,
        summary.deactivated
    ));
    Ok(())
}
