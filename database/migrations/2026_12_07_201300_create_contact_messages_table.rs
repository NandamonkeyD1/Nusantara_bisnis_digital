use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("contact_messages", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("name");
            table.string("email").nullable();
            table.string("phone").nullable();
            table.text("message");
            table.boolean("is_read").default(false);
            table.timestamps();

            table.index("tenant_id");
            table.index("is_read");
        })
        .await
}
