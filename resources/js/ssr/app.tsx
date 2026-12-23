import { App as InertiaAppComponent, createInertiaApp } from '@inertiajs/react';
import createServer from '@inertiajs/react/server';
import type { ComponentProps, ComponentType } from 'react';
import { renderToString } from 'react-dom/server';

import { withApp } from '../lib/with-app';

/**
 * Entri SSR Inertia: server Node kecil (127.0.0.1:13714) yang merender
 * halaman menjadi HTML di server agar teks hero terlukis sebelum JS
 * klien selesai diunduh (LCP). Hasil build-nya bootstrap/ssr/app.js,
 * dijalankan produksi lewat entrypoint kontainer; bila server ini mati,
 * aplikasi otomatis kembali ke render klien. Pohon provider sama persis
 * dengan app.tsx via withApp.
 */
createServer((page) =>
    createInertiaApp({
        page,
        render: renderToString,
        // Resolver eksplisit (glob eager): server butuh komponen sinkron.
        // Plugin @inertiajs/vite melewati injeksi resolver bila sudah ada.
        resolve: (name) => {
            const pages = import.meta.glob('../pages/**/*.tsx', { eager: true });
            return pages[`../pages/${name}.tsx`] as { default: never };
        },
        // Tipe setup SSR (el: null) tidak terinferensi dari overload;
        // anotasi eksplisit agar cocok dengan InertiaAppOptionsForSSR.
        setup: ({
            App,
            props,
        }: {
            el: null;
            App: ComponentType<ComponentProps<typeof InertiaAppComponent>>;
            props: ComponentProps<typeof InertiaAppComponent>;
        }) => withApp(<App {...props} />),
    }),
);
