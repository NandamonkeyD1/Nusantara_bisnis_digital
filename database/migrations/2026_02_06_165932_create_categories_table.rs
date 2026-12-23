use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("categories", |table| {
            table.id();
            table.string("nama_kategori");
            table.string("slug").unique();
            table.string("icon").nullable();
            table.timestamps();

            table.index("slug");
        })
        .await
}
