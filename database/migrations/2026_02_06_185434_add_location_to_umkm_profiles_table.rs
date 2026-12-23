use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("umkm_profiles", |table| {
            table
                .decimal("latitude", 10, 7)
                .nullable()
                .after("whatsapp");
            table
                .decimal("longitude", 10, 7)
                .nullable()
                .after("latitude");
            table.string("alamat_lengkap").nullable().after("longitude");
        })
        .await
}
