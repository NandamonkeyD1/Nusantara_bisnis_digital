use laravel::db::AnyTransaction;

/// Pengaturan pendaftaran seminar per tenant: fitur aktif, gelembung
/// (bubble) melayang di situs publik, dan label gelembungnya.
/// Default aktif dengan label "Pendaftaran peserta".
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("websites", |table| {
            table.boolean("seminar_enabled").default(true);
            table.boolean("seminar_bubble_enabled").default(true);
            table.string("seminar_bubble_label").default("Pendaftaran peserta");
        })
        .await
}
