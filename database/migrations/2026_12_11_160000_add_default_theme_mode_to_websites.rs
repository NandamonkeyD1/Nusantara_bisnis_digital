use laravel::db::AnyTransaction;

/// Mode gelap tenant (Batch B, 11 Des 2026): pemilik memilih mode
/// bawaan situsnya — `auto` mengikuti preferensi perangkat
/// pengunjung, `light`/`dark` memaksa mode awal. Pilihan pengunjung
/// lewat toggle di situs tenant selalu menang atas bawaan ini.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("websites", |table| {
            table.string("default_theme_mode").default("auto");
        })
        .await
}
