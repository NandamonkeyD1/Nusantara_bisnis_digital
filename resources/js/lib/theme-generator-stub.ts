/**
 * Stub pengganti `@astryxdesign/core/dist/theme/generateThemeRules.js`
 * (dipasang lewat plugin di vite.config.ts, client + SSR).
 *
 * Generator CSS tema runtime (80.6KB sumber) hanya dipanggil Astryx
 * untuk tema yang BELUM dibuild:
 * - `Theme.js#useThemeStyleInjection` berhenti di `theme.__built`
 *   sebelum `generateThemeCSS` (CSS tema built sudah jadi file
 *   terpisah yang kita impor: themes/novadex.css).
 * - `Theme.js#setsCoreColors` hanya memanggil
 *   `resolvedAdaptationRules` pada cabang `!theme.__built`; tema
 *   built membaca `__adaptationRules`/`__adaptations` langsung.
 *
 * Satu-satunya tema aplikasi adalah novadex (`__built: true`, hasil
 * `astryx theme build`), jadi modul asli tidak pernah terjangkau.
 * Kalau suatu saat tema runtime (defineTheme tanpa build) dipakai,
 * fungsi di sini melempar error yang jelas alih-alih diam-diam
 * menghasilkan tampilan tanpa CSS tema: build temanya
 * (`npx astryx theme build <file>`) atau cabut plugin stub-nya.
 */

function unreachable(name: string): never {
    throw new Error(
        `[bnd] Astryx theme generator "${name}" terpanggil, tetapi generator runtime ` +
            'sengaja di-stub untuk diet JS: aplikasi hanya memakai tema built ' +
            '(novadex, __built: true). Build tema baru dengan ' +
            '`npx astryx theme build <file-tema>` lalu impor CSS-nya, atau cabut ' +
            'plugin astryxThemeStubs di vite.config.ts.',
    );
}

export function generateThemeCSS(): never {
    return unreachable('generateThemeCSS');
}

export function generateThemeRules(): never {
    return unreachable('generateThemeRules');
}

export function generateThemeRulesSplit(): never {
    return unreachable('generateThemeRulesSplit');
}

export function generateOnMediaCSS(): never {
    return unreachable('generateOnMediaCSS');
}

export function generateAdaptationCSS(): never {
    return unreachable('generateAdaptationCSS');
}

export function resolvedAdaptationRules(): never {
    return unreachable('resolvedAdaptationRules');
}

export function radiusCorners(): never {
    return unreachable('radiusCorners');
}
