use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("user_menu_access", |table| {
            table.id();
            table
                .foreign_id("user_id")
                .references("users")
                .cascade_on_delete();
            table
                .foreign_id("menu_id")
                .references("menus")
                .cascade_on_delete();
            table.boolean("can_access").default(false);
            table.timestamps();

            table.unique(["user_id", "menu_id"]);
        })
        .await
}
