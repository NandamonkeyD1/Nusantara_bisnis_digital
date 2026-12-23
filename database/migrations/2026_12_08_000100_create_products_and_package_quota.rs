use laravel::db::AnyTransaction;

/// Produk tenant (spek §4.1 halaman Products opsional): entitas produk
/// nyata dengan CRUD sendiri, terpisah dari layanan. Kuota produk per
/// paket disimpan di packages.max_products (diatur Super Admin).
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("products", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("name");
            table.text("description").nullable();
            table.string("image_path").nullable();
            table.string("category").nullable();
            table.string("price_label").nullable();
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.timestamps();

            table.index("tenant_id");
            table.index(["tenant_id", "is_active", "sort_order"]);
        })
        .await?;

    tx.schema()
        .alter("packages", |table| {
            table.integer("max_products").default(5);
        })
        .await?;

    // Paket lama: kuota produk awal mengikuti kuota layanan paketnya;
    // Super Admin dapat mengubahnya per paket setelah migrasi.
    tx.query("UPDATE packages SET max_products = max_services")
        .statement()
        .await?;
    Ok(())
}
