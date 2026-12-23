use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("seminar_registrations", |table| {
            table.id();
            table.foreign_id("tenant_id").constrained().cascade_on_delete();
            table.foreign_id("seminar_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("business_name");
            table.text("address");
            table.string("whatsapp");
            table.string("email");
            table.timestamps();

            table.unique(["seminar_id", "email"]);
            table.index("tenant_id");
            table.index("seminar_id");
        })
        .await
}
