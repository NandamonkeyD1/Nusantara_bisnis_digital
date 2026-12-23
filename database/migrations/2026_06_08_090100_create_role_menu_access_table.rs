use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("role_menu_access", |table| {
            table.id();
            table.enumeration("role", ["umkm", "admin", "super_admin"]);
            table
                .foreign_id("menu_id")
                .references("menus")
                .cascade_on_delete();
            table.boolean("can_access").default(false);
            table.timestamps();

            table.unique(["role", "menu_id"]);
        })
        .await
}
