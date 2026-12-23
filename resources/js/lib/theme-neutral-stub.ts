/**
 * Pengganti ringan paket `@astryxdesign/theme-neutral` (dipasang
 * lewat plugin di vite.config.ts, client + SSR) untuk diet JS.
 *
 * Satu-satunya pemakai paket itu di graf aplikasi adalah tema
 * novadex hasil build (themes/novadex.js), yang hanya mengambil
 * `neutralTheme["icons"]`. Entri asli paket menjalankan
 * defineTheme() penuh (token, palet, syntax theme) hanya untuk
 * dibuang. Di sini kita impor registri ikonnya langsung dari modul
 * ikon paket yang sama — objek ikon yang identik, glyph tidak
 * berubah — dan menyajikan `neutralTheme` minimal.
 *
 * Akses properti lain pada neutralTheme melempar error yang jelas:
 * kalau tema hasil build kelak mengekstrak lebih dari ikon, build
 * harus gagal keras di sini, bukan diam-diam kehilangan token.
 * Penulisan tema (themes/novadexTheme.ts, `extends: neutralTheme`)
 * berjalan lewat CLI `astryx theme build` di luar Vite, jadi tidak
 * terpengaruh stub ini.
 */

// @ts-expect-error -- subpath internal paket tanpa entri exports; tipe ada di icons.d.ts sebelahnya
import { neutralIconRegistry } from '../../../node_modules/@astryxdesign/theme-neutral/dist/icons.mjs';

export { neutralIconRegistry };

export const neutralTheme = new Proxy(
    { name: 'neutral', tokens: {}, icons: neutralIconRegistry },
    {
        get(target, prop, receiver) {
            if (prop === 'icons' || prop === 'name' || prop === 'tokens') {
                return Reflect.get(target, prop, receiver);
            }
            throw new Error(
                `[bnd] neutralTheme.${String(prop)} diakses, tetapi @astryxdesign/theme-neutral ` +
                    'sengaja di-stub hanya-ikon untuk diet JS (tema novadex built hanya mengambil ' +
                    'icons). Cabut stub theme-neutral di vite.config.ts kalau butuh tema neutral penuh.',
            );
        },
    },
);
