pub mod bnd;
mod categories;
mod demo_data;
mod districts;
mod menus;

use laravel::db::seeder;

#[seeder(default)]
pub async fn database() -> laravel::Result<()> {
    categories::categories().await?;
    districts::districts().await?;
    demo_data::demo_data().await?;
    menus::menus().await?;
    bnd::bnd().await?;

    Ok(())
}
