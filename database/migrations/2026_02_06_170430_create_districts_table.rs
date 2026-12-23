use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("districts", |table| {
            table.id();
            table.string("nama_kecamatan");
            table.decimal("latitude", 10, 8);
            table.decimal("longitude", 11, 8);
            table.timestamps();
        })
        .await
}
