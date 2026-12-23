use laravel::db::AnyTransaction;

/// Tenant lama dibuat sebelum halaman Produk menjadi halaman bawaan.
/// Tambahkan halaman Produk nonaktif agar tenant lama dapat mengaktifkannya
/// dari menu Halaman tanpa terhalang kuota pembuatan halaman baru.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query(
        "INSERT INTO pages (tenant_id, website_id, type, title, slug, sort_order, is_active, is_indexable, created_at, updated_at) \
         SELECT w.tenant_id, w.id, 'products', 'Produk', \
         CASE \
           WHEN NOT EXISTS (SELECT 1 FROM pages p2 WHERE p2.tenant_id = w.tenant_id AND p2.slug = 'produk') THEN 'produk' \
           WHEN NOT EXISTS (SELECT 1 FROM pages p3 WHERE p3.tenant_id = w.tenant_id AND p3.slug = 'produk-2') THEN 'produk-2' \
           ELSE 'produk-3' \
         END, \
         COALESCE((SELECT svc.sort_order + 5 FROM pages svc WHERE svc.website_id = w.id AND svc.type = 'services' ORDER BY svc.sort_order ASC LIMIT 1), 25), \
         FALSE, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP \
         FROM websites w \
         WHERE NOT EXISTS (SELECT 1 FROM pages p WHERE p.website_id = w.id AND p.type = 'products')",
    )
    .statement()
    .await?;
    Ok(())
}
