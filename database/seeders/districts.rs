use laravel::db::seeder;
use laravel::model::create;
use laravel::numeric::Decimal;

use crate::models::District;

#[seeder]
pub async fn districts() -> laravel::Result<()> {
    let districts = [
        ("Argomulyo", "-7.32970000", "110.49250000"),
        ("Tingkir", "-7.31890000", "110.50420000"),
        ("Sidomukti", "-7.33560000", "110.51560000"),
        ("Sidorejo", "-7.34250000", "110.48560000"),
    ];

    for (nama_kecamatan, latitude, longitude) in districts {
        create!(District {
            nama_kecamatan: nama_kecamatan.to_owned(),
            latitude: Some(latitude.parse::<Decimal>()?),
            longitude: Some(longitude.parse::<Decimal>()?),
        })
        .await?;
    }

    Ok(())
}
