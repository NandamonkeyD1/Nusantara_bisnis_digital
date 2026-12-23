use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.query("UPDATE districts SET latitude = -7.3305 WHERE latitude IS NULL")
        .statement()
        .await?;
    tx.query("UPDATE districts SET longitude = 110.5083 WHERE longitude IS NULL")
        .statement()
        .await?;

    tx.schema()
        .alter("districts", |table| {
            table
                .decimal("latitude", 10, 8)
                .nullable()
                .default(-7.3305)
                .change();
            table
                .decimal("longitude", 11, 8)
                .nullable()
                .default(110.5083)
                .change();
        })
        .await
}
