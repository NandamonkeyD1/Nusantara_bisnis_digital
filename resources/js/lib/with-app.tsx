import { Link } from '@inertiajs/react';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { LinkProvider } from '@astryxdesign/core/Link';
import type { ReactElement } from 'react';

import { ThemeModeProvider } from './theme-mode';
import { ConfirmProvider, FlashToasts } from './toast';

/**
 * String bawaan Astryx yang tampil ke pengguna dilokalkan ke Bahasa
 * Indonesia (penanda wajib/opsional pada label form, navigasi halaman,
 * tombol navigasi mobile, dan label aksesibel sejenisnya). Katalog
 * Inggris tetap menjadi fallback untuk kunci lain.
 */
const ID_OVERRIDES = {
    '@astryx.field.required': 'Wajib',
    '@astryx.field.optional': 'Opsional',
    '@astryx.fileInput.required': 'Wajib',
    '@astryx.slider.required': 'Wajib',
    '@astryx.step.optional': 'Opsional',
    '@astryx.appShell.skipToContent': 'Lewati ke konten',
    '@astryx.mobileNav.toggle.open': 'Buka navigasi',
    '@astryx.mobileNav.closeNavigation': 'Tutup navigasi',
    '@astryx.pagination.previous': 'Ke halaman sebelumnya',
    '@astryx.pagination.next': 'Ke halaman berikutnya',
    '@astryx.pagination.previousBy': 'Mundur {step, number} halaman',
    '@astryx.pagination.nextBy': 'Maju {step, number} halaman',
    '@astryx.table.noData': 'Belum ada data',
    '@astryx.table.label': 'Tabel',
};

/**
 * Pembungkus aplikasi bersama untuk entri klien (app.tsx) dan entri SSR
 * (ssr.tsx) agar pohon provider identik di server dan klien — syarat
 * hidrasi Inertia SSR tanpa mismatch.
 */
export function withApp(app: ReactElement): ReactElement {
    return (
        <InternationalizationProvider locale="id-ID" overrides={{ 'id-ID': ID_OVERRIDES }}>
            <ThemeModeProvider>
                <LayerProvider toast={{ position: 'topEnd', maxVisible: 3 }}>
                    <ConfirmProvider>
                        <LinkProvider component={Link}>
                            <FlashToasts />
                            {app}
                        </LinkProvider>
                    </ConfirmProvider>
                </LayerProvider>
            </ThemeModeProvider>
        </InternationalizationProvider>
    );
}
