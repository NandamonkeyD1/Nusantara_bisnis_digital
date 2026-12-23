use laravel::db::AnyTransaction;

/// Jenis seksi `products` (Batch B): beranda tenant dapat menampilkan
/// produk/menu tanpa halaman terpisah. Constraint enumerasi lama
/// dilebarkan; nilai lama tidak berubah.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("ALTER TABLE sections DROP CONSTRAINT IF EXISTS sections_type_check")
        .statement()
        .await?;
    tx.query(
        "ALTER TABLE sections ADD CONSTRAINT sections_type_check CHECK (type IN ('hero', 'about', 'services', 'products', 'portfolio', 'gallery', 'testimonials', 'articles', 'contact', 'cta', 'text', 'stats'))",
    )
    .statement()
    .await?;
    Ok(())
}
