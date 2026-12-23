/**
 * Stub pengganti `@astryxdesign/core/dist/theme/defineTheme.js`
 * (dipasang lewat plugin di vite.config.ts, client + SSR).
 *
 * Theme.js hanya mengimpor `isDefinedTheme` dari modul itu — cek
 * struktural tiga baris — tetapi impor statisnya menarik seluruh
 * mesin penulisan tema runtime (adaptasi, resolusi token, ekspansi
 * skala) ke setiap rute. Aplikasi hanya memakai tema built
 * (novadex); penulisan tema berjalan lewat CLI `astryx theme
 * build` di luar Vite. Jadi: `isDefinedTheme` disalin persis dari
 * aslinya, `tokenDefaults` diteruskan dari modul aslinya, dan
 * `defineTheme` melempar error yang jelas kalau tema runtime
 * kelak dipakai di aplikasi.
 */

export { tokenDefaults } from '../../../node_modules/@astryxdesign/core/dist/theme/tokenDefaults.js';

/** Salinan persis isDefinedTheme dari @astryxdesign/core 0.7.19. */
export function isDefinedTheme(theme: unknown): boolean {
    return typeof theme === 'object' && theme !== null && 'name' in theme && 'tokens' in theme && !('styles' in theme);
}

export function defineTheme(): never {
    throw new Error(
        '[bnd] defineTheme() terpanggil di aplikasi, tetapi mesin tema runtime Astryx ' +
            'sengaja di-stub untuk diet JS: aplikasi hanya memakai tema built (novadex). ' +
            'Build tema dengan `npx astryx theme build <file-tema>`, atau cabut stub ' +
            'defineTheme di vite.config.ts.',
    );
}
