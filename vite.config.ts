import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, lazyPlugins } from 'vite-plus';
import { fileURLToPath } from 'node:url';

// Pass 2 of scripts/build.mjs sets PRUNED_CSS=1: swap the Astryx
// monolith + theme CSS for pruned sources generated from the pass-1
// JS token set (scripts/prune-css.mjs). Without the env var (dev,
// plain `vp build`) the original imports resolve untouched.
const prunedCss = process.env.PRUNED_CSS === '1';
const generatedCss = (name: string) => fileURLToPath(new URL(`./resources/css/generated/${name}`, import.meta.url));

// JS diet: Astryx Theme.js statically imports the runtime theme CSS
// generator (generateThemeRules.js, 80.6KB source + its derivation
// graph), but every call path is gated on an unbuilt theme:
// useThemeStyleInjection returns early for `theme.__built`, and
// setsCoreColors only calls resolvedAdaptationRules on the
// `!__built` branch. Our only theme (novadex) is built
// (`astryx theme build`, CSS imported as a file), so the generator
// is unreachable. Redirect that one module — matched by importer
// path so nothing else can collide — to a stub that throws a clear
// error if an unbuilt theme is ever introduced. Applies to the
// client and SSR builds identically (same config), and to dev.
// The `astryx theme build` CLI does not go through Vite, so theme
// authoring is unaffected. See resources/js/lib/theme-generator-stub.ts.
const themeGeneratorStub = fileURLToPath(new URL('./resources/js/lib/theme-generator-stub.ts', import.meta.url));

// Same diet, two more unreachable-at-runtime theme modules:
// - defineTheme.js: Theme.js imports only the structural
//   isDefinedTheme check from it, but the static import drags the
//   whole runtime theme-authoring graph into every route. The stub
//   copies isDefinedTheme exactly, forwards tokenDefaults, and
//   throws if defineTheme() is ever called in the app.
// - @astryxdesign/theme-neutral: the built novadex theme imports
//   neutralTheme only to extract its icons; the package entry runs
//   a full defineTheme() (tokens/palettes/syntax) that is then
//   discarded. The stub serves the identical icon registry.
// Theme authoring (`astryx theme build`) runs outside Vite and is
// unaffected. See resources/js/lib/define-theme-stub.ts and
// resources/js/lib/theme-neutral-stub.ts.
const defineThemeStub = fileURLToPath(new URL('./resources/js/lib/define-theme-stub.ts', import.meta.url));
const themeNeutralStub = fileURLToPath(new URL('./resources/js/lib/theme-neutral-stub.ts', import.meta.url));
// - i18n/useCalendarSystem.js: identifier normalization only, but
//   its static import of utils/calendarSystem drags the Temporal
//   calendar engine + plainDate into the provider graph (every
//   route). The stub copies the resolution logic exactly; admin
//   date components still import the engine directly for
//   formatting. See resources/js/lib/calendar-system-stub.ts.
const calendarSystemStub = fileURLToPath(new URL('./resources/js/lib/calendar-system-stub.ts', import.meta.url));

const astryxThemeStubs = {
    name: 'bnd:astryx-theme-stubs',
    enforce: 'pre' as const,
    resolveId(source: string, importer: string | undefined) {
        if (source === '@astryxdesign/theme-neutral') {
            return themeNeutralStub;
        }
        if (importer !== undefined && importer.includes('@astryxdesign/core/dist/theme/')) {
            if (source === './generateThemeRules.js') {
                return themeGeneratorStub;
            }
            if (source === './defineTheme.js') {
                return defineThemeStub;
            }
        }
        if (
            importer !== undefined &&
            importer.includes('@astryxdesign/core/dist/') &&
            (source.endsWith('/i18n/useCalendarSystem.js') ||
                (source === './useCalendarSystem.js' && importer.includes('@astryxdesign/core/dist/i18n/')))
        ) {
            return calendarSystemStub;
        }
        return null;
    },
};

// JS diet: Astryx i18n/resolve.js imports the full FormatJS ICU
// engine (intl-messageformat + parser) to format 14 id-ID override
// strings plus the English fallback catalog. The provider accepts
// no custom translator, so alias the package to a mini formatter
// covering exactly the ICU surface the catalog uses — proven
// byte-identical to the real package over the whole English
// catalog + our overrides (8,174 message/value/locale cases).
// Client + SSR + dev identically. See
// resources/js/lib/intl-messageformat-stub.ts.
const intlMessageFormatStub = fileURLToPath(new URL('./resources/js/lib/intl-messageformat-stub.ts', import.meta.url));

export default defineConfig({
    resolve: {
        alias: [
            { find: /^intl-messageformat$/, replacement: intlMessageFormatStub },
            ...(prunedCss
                ? [
                      { find: '@astryxdesign/core/astryx.css', replacement: generatedCss('astryx-pruned.css') },
                      { find: './themes/novadex.css', replacement: generatedCss('novadex-theme-pruned.css') },
                  ]
                : []),
        ],
    },
    lint: {
        ignorePatterns: ['public/**', 'bootstrap/ssr/**', 'storage/**', 'target/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'resources/views/**'],
    },
    plugins: lazyPlugins(() => [
        astryxThemeStubs,
        laravel({
            input: 'resources/js/app.tsx',
            ssr: 'resources/js/ssr/app.tsx',
            refresh: ['resources/views/**'],
            // The Rust server uses HTTP by default.
            detectTls: false,
        }),
        inertia(),
        react(),
        tailwindcss(),
        wgslVitePlugin(),
    ]),
    ssr: {
        // Bundle every dependency into the SSR server file: production runs it with a bare
        // Node binary and no node_modules (see entrypoint.sh on the VPS).
        noExternal: true,
    },
    server: {
        host: 'localhost',
        // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
});
