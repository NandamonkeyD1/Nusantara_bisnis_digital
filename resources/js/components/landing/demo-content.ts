import type { BndDemoContent } from '../../types';

/**
 * Cadangan konten demo showcase bila props server tidak tersedia.
 * Nilai ini mencerminkan konstanta Rust `services::warung_demo`
 * (sumber kebenaran); jalur utama selalu props `demo` dari server,
 * yang dibaca dari data tenant Warung Makan Bu Siti yang sama
 * dengan situs tenantnya — mock dan tenant tidak pernah berbeda.
 */
export const FALLBACK_DEMO: BndDemoContent = {
    company_name: 'Warung Makan Bu Siti',
    slug: 'warung-makan-bu-siti',
    site_path: '/s/warung-makan-bu-siti',
    domain: 'warung-makan-bu-siti.id',
    headline: 'Nasi rames hangat, harga warung',
    subcopy:
        'Warung Makan Bu Siti menyajikan nasi rames, soto ayam kampung, dan lauk rumahan di Salatiga sejak 2009. Makan di tempat atau bungkus — pesan lewat WhatsApp, ambil tanpa antre.',
    eyebrow: 'Warung Makan — Salatiga',
    city: 'Salatiga',
    hours: 'Senin–Sabtu 07.00–20.00 · Minggu 08.00–15.00',
    address: 'Jl. Diponegoro No. 88, Salatiga, Jawa Tengah 50711',
    rating_value: '4,8',
    rating_label: '4,8 dari 4 ulasan',
    menu: [
        {
            title: 'Nasi Rames Komplit',
            description: 'Nasi putih, ayam suwir, sambal goreng kentang, sayur lodeh, dan kerupuk.',
            price: 'Rp15.000',
        },
        {
            title: 'Soto Ayam Kampung',
            description: 'Kuah bening gurih, suwiran ayam kampung, soun, tauge, dan taburan bawang goreng.',
            price: 'Rp12.000',
        },
        {
            title: 'Ayam Goreng + Nasi',
            description: 'Ayam ungkep bumbu kuning digoreng kering, lalapan segar, dan sambal terasi.',
            price: 'Rp17.000',
        },
        {
            title: 'Nasi Pecel',
            description: 'Sayuran rebus disiram sambal kacang, peyek kacang, dan rempeyek teri.',
            price: 'Rp10.000',
        },
        {
            title: 'Mie Goreng Jawa',
            description: 'Mie telur dimasak dengan api besar bersama kol, sawi, dan telur orak-arik.',
            price: 'Rp13.000',
        },
        {
            title: 'Es Teh Manis',
            description: 'Teh melati diseduh pekat dengan es batu kristal. Gelas besar 350 ml.',
            price: 'Rp4.000',
        },
        {
            title: 'Kopi Tubruk',
            description: 'Kopi robusta Temanggung diseduh tubruk, gula disajikan terpisah.',
            price: 'Rp5.000',
        },
        {
            title: 'Gorengan Campur (3 pcs)',
            description: 'Bakwan sayur, tahu isi, dan tempe mendoan — digoreng bergantian sejak pagi.',
            price: 'Rp5.000',
        },
    ],
    services: [
        {
            title: 'Makan di Tempat',
            description:
                'Meja makan bersih untuk 24 orang. Air putih gratis dan sambal bisa ambil sendiri di meja sambal.',
            price: '',
        },
        {
            title: 'Bungkus & Bawa Pulang',
            description:
                'Semua menu bisa dibungkus. Minta kuah dipisah bila perjalanan jauh — soto dan sayur kami kemas terpisah.',
            price: '',
        },
        {
            title: 'Pesan WhatsApp, Ambil Sendiri',
            description:
                'Pesan lewat WhatsApp sebelum berangkat; makanan disiapkan dan tinggal diambil di kasir tanpa antre.',
            price: '',
        },
        {
            title: 'Nasi Kotak untuk Acara',
            description:
                'Nasi kotak mulai Rp18.000 per kotak, minimal 20 kotak. Pesan paling lambat H‑1 sebelum pukul 15.00.',
            price: '',
        },
    ],
    stats: [
        { value: '17', label: 'Tahun' },
        { value: '4,8', label: 'Rating' },
        { value: '8', label: 'Menu' },
        { value: '4', label: 'Ulasan' },
    ],
    testimonial: {
        quote: 'Soto ayamnya gurih dan ayamnya empuk. Saya langganan makan siang di sini sejak kantor pindah ke dekat Diponegoro.',
        name: 'Ratna Wulandari',
    },
};

export function demoOrFallback(demo?: BndDemoContent | null): BndDemoContent {
    return demo ?? FALLBACK_DEMO;
}

/** Inisial merek untuk logo mock (huruf pertama nama usaha). */
export function demoInitial(demo: BndDemoContent): string {
    return demo.company_name.trim().charAt(0).toUpperCase() || 'W';
}

/**
 * Personalisasi jury11 — "Ketik nama usaha Anda, website-nya jadi di
 * depan mata". Preset jenis usaha adalah krom UI pratinjau (sekelas
 * FEATURES/STEPS di Home.tsx), bukan konten bisnis yang dikelola
 * admin: tidak ada tenant yang membaca nilai ini, dan demo server
 * (DB) tetap sumber kebenaran untuk keadaan bawaan. Menambah jenis
 * baru = satu entri di sini; memindahkannya ke DB berarti migrasi +
 * UI super-admin untuk teks contoh yang tidak pernah diterbitkan —
 * ditolak sadar, dicatat di laporan jury11.
 *
 * Seluruh turunan berjalan client-only: nama ketikan tidak pernah
 * meninggalkan browser (REG-JURY11 membuktikan nol request).
 */
export type JenisUsaha = 'kuliner' | 'bengkel' | 'salon' | 'klinik' | 'toko';

type JenisPreset = {
    id: JenisUsaha;
    label: string;
    /** Nama contoh yang tampil selama input kosong. */
    sample: string;
    placeholder: string;
    eyebrow: string;
    headline: string;
    subcopy: string;
    cta: string;
    wa: string;
    catalog: string;
    statLabel: string;
    /** Kota contoh jenis ini (jury12: bukan Salatiga untuk semua). */
    city: string;
    /** Statistik contoh khas jenis ini: [tahun, rating, katalog, ulasan]. */
    stats: [string, string, string, string];
    rating: string;
    hours: string;
    items: { title: string; description: string; price: string }[];
    testimonial: { quote: string; name: string };
};

export const JENIS_PRESETS: JenisPreset[] = [
    {
        id: 'kuliner',
        label: 'Kuliner',
        sample: 'Warung Makan Bu Siti',
        placeholder: 'cth. Kopi Senja',
        eyebrow: 'Warung & Kafe',
        headline: 'Rasa rumahan, harga bersahabat',
        subcopy: '{name} menyajikan hidangan rumahan di {city}. Pesan via WhatsApp, tanpa antre.',
        cta: 'Lihat Menu',
        wa: 'Pesan via WhatsApp',
        catalog: 'Menu Andalan',
        statLabel: 'Menu',
        city: 'Yogyakarta',
        stats: ['6', '4,7', '24', '128'],
        rating: '4,7',
        hours: 'Setiap hari 08.00–21.00',
        items: [
            {
                title: 'Ayam Geprek + Nasi',
                description: 'Ayam crispy digeprek sambal bawang, lalapan segar.',
                price: 'Rp15.000',
            },
            {
                title: 'Mie Goreng Spesial',
                description: 'Mie telur api besar, kol, sawi, dan telur orak-arik.',
                price: 'Rp14.000',
            },
            {
                title: 'Es Teh & Kopi',
                description: 'Teh melati pekat dan kopi tubruk, gula terpisah.',
                price: 'Rp5.000',
            },
        ],
        testimonial: {
            quote: 'Makanannya enak dan harganya bersahabat. Jadi langganan makan siang saya setiap hari kerja.',
            name: 'Ratna Wulandari',
        },
    },
    {
        id: 'bengkel',
        label: 'Bengkel',
        sample: 'Bengkel Sinar Jaya',
        placeholder: 'cth. Bengkel Sinar Jaya',
        eyebrow: 'Bengkel Motor',
        headline: 'Servis cepat, motor kembali prima',
        subcopy: '{name} melayani servis motor di {city}. Booking via WhatsApp.',
        cta: 'Lihat Layanan',
        wa: 'Booking via WhatsApp',
        catalog: 'Layanan Andalan',
        statLabel: 'Layanan',
        city: 'Semarang',
        stats: ['9', '4,9', '12', '214'],
        rating: '4,9',
        hours: 'Senin–Sabtu 08.00–17.00 · Minggu 09.00–15.00',
        items: [
            {
                title: 'Servis Berkala',
                description: 'Cek menyeluruh, bersihkan karburator/injeksi, setel rantai.',
                price: 'Rp85.000',
            },
            {
                title: 'Ganti Oli + Cek Rem',
                description: 'Oli mesin pilihan, kampas rem dicek dan disetel.',
                price: 'Rp65.000',
            },
            { title: 'Tune Up Injeksi', description: 'Pembersihan throttle body dan reset ECU.', price: 'Rp120.000' },
        ],
        testimonial: {
            quote: 'Motor saya selesai servis dalam satu jam dan tarikannya enteng lagi. Harga dijelaskan di awal.',
            name: 'Budi Santoso',
        },
    },
    {
        id: 'salon',
        label: 'Salon',
        sample: 'Salon Ayu Lestari',
        placeholder: 'cth. Salon Ayu Lestari',
        eyebrow: 'Salon Kecantikan',
        headline: 'Tampil segar, percaya diri',
        subcopy: '{name} merawat rambut & kulit di {city}. Reservasi via WhatsApp.',
        cta: 'Lihat Perawatan',
        wa: 'Reservasi via WhatsApp',
        catalog: 'Perawatan Andalan',
        statLabel: 'Perawatan',
        city: 'Bandung',
        stats: ['5', '4,8', '18', '167'],
        rating: '4,8',
        hours: 'Setiap hari 09.00–20.00',
        items: [
            {
                title: 'Potong + Cuci',
                description: 'Konsultasi gaya, potong, cuci, dan blow ringan.',
                price: 'Rp50.000',
            },
            { title: 'Creambath', description: 'Masker rambut dan pijat kepala 45 menit.', price: 'Rp75.000' },
            { title: 'Facial Glow', description: 'Pembersihan mendalam untuk kulit cerah segar.', price: 'Rp100.000' },
        ],
        testimonial: {
            quote: 'Tempatnya bersih, terapisnya ramah, dan hasilnya selalu rapi. Sudah langganan dua tahun.',
            name: 'Dewi Anggraini',
        },
    },
    {
        id: 'klinik',
        label: 'Klinik',
        sample: 'Klinik Sehat Sentosa',
        placeholder: 'cth. Klinik Sehat Sentosa',
        eyebrow: 'Klinik Umum & Gigi',
        headline: 'Sehat terawat, tanpa antre lama',
        subcopy: '{name} melayani konsultasi kesehatan di {city}. Daftar via WhatsApp.',
        cta: 'Lihat Layanan',
        wa: 'Daftar via WhatsApp',
        catalog: 'Layanan Andalan',
        statLabel: 'Layanan',
        city: 'Surabaya',
        stats: ['11', '4,9', '9', '342'],
        rating: '4,9',
        hours: 'Senin–Sabtu 08.00–20.00',
        items: [
            {
                title: 'Konsultasi Dokter Umum',
                description: 'Pemeriksaan dan resep oleh dokter jaga.',
                price: 'Rp75.000',
            },
            {
                title: 'Cek Gula Darah',
                description: 'Hasil cepat, dijelaskan langsung oleh perawat.',
                price: 'Rp35.000',
            },
            { title: 'Scaling Gigi', description: 'Pembersihan karang gigi oleh dokter gigi.', price: 'Rp150.000' },
        ],
        testimonial: {
            quote: 'Daftar lewat WhatsApp, sampai klinik langsung dipanggil. Dokternya menjelaskan dengan sabar.',
            name: 'Agus Prasetyo',
        },
    },
    {
        id: 'toko',
        label: 'Toko',
        sample: 'Toko Berkah Abadi',
        placeholder: 'cth. Toko Berkah Abadi',
        eyebrow: 'Toko Kelontong & Sembako',
        headline: 'Belanja lengkap, harga jujur',
        subcopy: '{name} menyediakan sembako lengkap di {city}. Pesan via WhatsApp.',
        cta: 'Lihat Produk',
        wa: 'Pesan via WhatsApp',
        catalog: 'Produk Andalan',
        statLabel: 'Produk',
        city: 'Solo',
        stats: ['8', '4,7', '350', '96'],
        rating: '4,7',
        hours: 'Setiap hari 06.00–21.00',
        items: [
            { title: 'Beras Premium 5 kg', description: 'Beras pulen pilihan, kemasan 5 kg.', price: 'Rp68.000' },
            { title: 'Minyak Goreng 2 L', description: 'Minyak goreng kemasan pouch 2 liter.', price: 'Rp38.000' },
            {
                title: 'Paket Sembako Hemat',
                description: 'Beras, minyak, gula, dan telur dalam satu paket.',
                price: 'Rp99.000',
            },
        ],
        testimonial: {
            quote: 'Harga jelas dan stoknya lengkap. Pesan pagi lewat WhatsApp, pulang kerja tinggal ambil.',
            name: 'Sari Hartini',
        },
    },
];

export function jenisPreset(id: JenisUsaha): JenisPreset {
    return JENIS_PRESETS.find((preset) => preset.id === id) ?? JENIS_PRESETS[0];
}

/** Slug domain dari nama usaha: "Kopi Senja!" -> "kopi-senja". */
export function slugifyUsaha(name: string): string {
    const slug = name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32)
        .replace(/-+$/g, '');
    return slug || 'usaha-anda';
}

/**
 * Turunkan objek demo personal dari demo server. Keadaan murni
 * (input kosong + Kuliner) mengembalikan objek demo apa adanya —
 * SSR, SEO, dan no-JS tidak berubah sama sekali. Nama kosong pada
 * jenis lain menampilkan nama contoh jenis itu.
 */
export function personalizeDemo(demo: BndDemoContent, rawName: string, jenis: JenisUsaha): BndDemoContent {
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (!name && jenis === 'kuliner') {
        return demo;
    }
    const preset = jenisPreset(jenis);
    const effective = name || preset.sample;
    const slug = slugifyUsaha(effective);
    // Jury12: bunuh kebocoran slot-fill. Setiap jenis membawa kota,
    // statistik, dan rating contohnya sendiri (bukan 17 tahun/4,8/
    // Salatiga milik Bu Siti untuk semua usaha), dan nama yang
    // menyebut kopi mendapat katalog kopi — bukan ayam geprek.
    // Angka/kota ini contoh pratinjau (dilabeli di blok takeover
    // hero), bukan klaim tentang usaha pengunjung.
    const isKopi = jenis === 'kuliner' && /\b(kopi|coffee|cafe|kafe)\b/i.test(effective);
    return {
        ...demo,
        company_name: effective,
        slug,
        site_path: `/s/${slug}`,
        domain: `${slug}.id`,
        headline: isKopi ? 'Kopi segar, suasana tenang' : preset.headline,
        eyebrow: `${isKopi ? 'Kedai Kopi' : preset.eyebrow} — ${preset.city}`,
        city: preset.city,
        rating_value: preset.rating,
        rating_label: `${preset.rating} dari ${preset.stats[3]} ulasan`,
        // Satu lintasan + function replacer: nama ketikan pengunjung
        // tidak boleh ditafsirkan sebagai pola pengganti ($&, $',
        // dst.), dan "{city}" di dalam nama harus tampil apa adanya
        // (replace berurutan akan menukar yang di dalam nama lebih
        // dulu, menyisakan placeholder templatnya).
        subcopy: (isKopi
            ? '{name} menyajikan kopi pilihan di {city}. Pesan via WhatsApp, tanpa antre.'
            : preset.subcopy
        ).replace(/\{(name|city)\}/g, (_match, key: string) => (key === 'name' ? effective : preset.city)),
        hours: preset.hours,
        address: preset.city,
        menu: isKopi
            ? [
                  { title: 'Es Kopi Susu', description: 'Espresso, susu segar, dan gula aren.', price: 'Rp18.000' },
                  {
                      title: 'Kopi Tubruk',
                      description: 'Robusta pilihan diseduh tubruk, gula terpisah.',
                      price: 'Rp12.000',
                  },
                  {
                      title: 'Croissant Mentega',
                      description: 'Renyah di luar, lembut di dalam, dipanggang pagi ini.',
                      price: 'Rp20.000',
                  },
              ]
            : preset.items,
        stats: demo.stats.map((stat, index) => ({
            value: preset.stats[index] ?? stat.value,
            label: index === 2 ? preset.statLabel : stat.label,
        })),
        testimonial: preset.testimonial,
        cta_label: preset.cta,
        wa_label: preset.wa,
        catalog_label: isKopi ? 'Menu Kopi' : preset.catalog,
        // Jury13: imagery pratinjau mengikuti jenis (nama kopi =
        // adegan kopi, bukan warung) — lihat PreviewScene.
        scene: isKopi ? 'kopi' : jenis,
    };
}
