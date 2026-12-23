use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("activity_logs", |table| {
            table.id();
            table
                .foreign_id("user_id")
                .nullable()
                .constrained()
                .null_on_delete();
            table.string("action");
            table.string("model_type");
            table.big_integer("model_id").unsigned();
            table.json("changes").nullable();
            table.string("ip_address").length(45).nullable();
            table.timestamp("created_at").nullable();

            table.index(["model_type", "model_id"]).name("idx_model");
            table.index("user_id").name("idx_user");
            table.index("created_at").name("idx_created_at");
        })
        .await
}
