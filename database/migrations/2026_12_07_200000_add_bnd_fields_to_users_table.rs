use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.string("phone").nullable().after("email");
            table.timestamp("suspended_at").nullable().after("phone");
            table.string("suspension_note").nullable().after("suspended_at");
        })
        .await
}
