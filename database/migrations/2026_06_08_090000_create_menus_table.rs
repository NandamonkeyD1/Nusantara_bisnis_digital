use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("menus", |table| {
            table.id();
            table.string("key").unique();
            table.string("label");
            table.string("path");
            table.string("icon").nullable();
            table.string("group_label").nullable();
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.timestamps();
        })
        .await
}
