import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

import { palette } from './novadex/novadex.palette';

/**
 * NovaDex — "Meta Clean" theme (7 Des 2026, arahan pemilik: clean ala
 * Meta, biru-putih).
 *
 * Meta's surface language: white cards on a cool light-gray ground
 * (#F0F2F5), near-black text (#050505), secondary gray text (#65676B),
 * hairline borders (#E4E6EB), and one confident blue (#1877F2 family,
 * generated palette seeds #1877F2 / #0082FB) carrying every primary
 * action, link, and brand band. Dark mode mirrors Meta's: #18191A
 * ground, #242526 cards, #E4E6EB text, brighter blue accent.
 * Every text/surface pair is checked for WCAG AA contrast.
 */

const bL = palette.blue.light;
const bD = palette.blue.dark;
const sL = palette.sky.light;
const sD = palette.sky.dark;

export const novadexTheme = defineTheme({
    name: 'novadex',
    extends: neutralTheme,

    typography: {
        scale: { base: 16, ratio: 1.25 },
        body: {
            family: 'Inter',
            fallbacks:
                "'Inter FB Arial', 'Inter FB Roboto', 'Inter FB Liberation', 'Inter FB Noto', -apple-system, system-ui, 'Segoe UI', sans-serif",
        },
        heading: {
            family: 'Inter',
            fallbacks:
                "'Inter FB Arial', 'Inter FB Roboto', 'Inter FB Liberation', 'Inter FB Noto', -apple-system, system-ui, 'Segoe UI', sans-serif",
            weight: 'semibold',
            weights: { 1: 'bold', 2: 'bold' },
        },
        code: { family: 'Geist Mono', fallbacks: '"SF Mono", ui-monospace, monospace' },
    },

    radius: { base: 4, multiplier: 1.5 },

    motion: { tempo: 0.9, character: 'expressive' },

    tokens: {
        // ── Surfaces: Meta cool gray ground, white cards ──
        '--color-background-body': ['#F0F2F5', '#18191A'],
        '--color-background-surface': ['#FFFFFF', '#242526'],
        '--color-background-card': ['#FFFFFF', '#242526'],
        '--color-background-muted': ['#F0F2F5', '#3A3B3C'],
        '--color-background-popover': ['#FFFFFF', '#242526'],
        '--color-background-inverted': ['#050505', '#E4E6EB'],
        '--color-background-error-inverted': ['#B81E38', '#E41E3F'],
        '--color-skeleton': ['#E4E6EB', '#3A3B3C'],
        '--color-track': ['#E4E6EB', '#3A3B3C'],
        '--color-overlay': ['rgba(5, 5, 5, 0.45)', 'rgba(0, 0, 0, 0.6)'],
        '--color-overlay-hover': ['rgba(24, 119, 242, 0.06)', 'rgba(255, 255, 255, 0.06)'],
        '--color-overlay-pressed': ['rgba(24, 119, 242, 0.12)', 'rgba(255, 255, 255, 0.12)'],
        '--color-tint-hover': [bL['35'], '#7FB3FF'],
        '--color-neutral': ['rgba(101, 103, 107, 0.14)', 'rgba(228, 230, 235, 0.16)'],
        '--color-shadow': ['rgba(0, 0, 0, 0.12)', 'rgba(0, 0, 0, 0.5)'],

        // ── Text: Meta near-black + secondary gray ──
        '--color-text-primary': ['#050505', '#E4E6EB'],
        '--color-text-secondary': ['#65676B', '#B0B3B8'],
        '--color-text-disabled': ['#BCC0C4', '#77797C'],
        '--color-text-accent': [bL['40'], '#7FB3FF'],
        '--color-on-dark': ['#FFFFFF', '#FFFFFF'],
        '--color-on-light': ['#050505', '#050505'],

        // ── Primary: Meta blue ──
        '--color-accent': [bL['50'], '#1E72E3'],
        '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
        '--color-accent-muted': ['#E7F3FF', '#263951'],
        '--color-icon-accent': [bL['50'], '#7FB3FF'],
        '--focus-outline-color': [bL['45'], '#7FB3FF'],

        // ── Icons ──
        '--color-icon-primary': ['#050505', '#E4E6EB'],
        '--color-icon-secondary': ['#65676B', '#B0B3B8'],
        '--color-icon-disabled': ['#BCC0C4', '#77797C'],

        // ── Borders: Meta hairlines ──
        '--color-border': ['#E4E6EB', '#3E4042'],
        '--color-border-emphasized': ['#CED0D4', '#4E4F50'],
        '--color-border-control': ['#BCC0C4', '#5F6163'],

        // ── Status ──
        '--color-success': ['#31A24C', '#42B883'],
        '--color-on-success': ['#FFFFFF', '#04150E'],
        '--color-success-muted': ['#E6F4EA', '#0E2E20'],
        '--color-text-success': ['#1F7A38', '#7FE0B8'],
        '--color-on-success-muted': ['#1F7A38', '#7FE0B8'],

        '--color-warning': ['#F5C33B', '#F5C33B'],
        '--color-on-warning': ['#241300', '#241300'],
        '--color-warning-muted': ['#FFF4D6', '#33290A'],
        '--color-text-warning': ['#8A6100', '#F5C33B'],
        '--color-on-warning-muted': ['#7A5500', '#F8D98A'],

        '--color-info': [bL['45'], '#2D88FF'],
        '--color-on-info': ['#FFFFFF', '#FFFFFF'],
        '--color-info-muted': ['#E7F3FF', '#263951'],
        '--color-text-info': [bL['35'], '#A9CFF2'],
        '--color-on-info-muted': [bL['35'], '#A9CFF2'],

        '--color-error': ['#E41E3F', '#F02849'],
        '--color-on-error': ['#FFFFFF', '#FFFFFF'],
        '--color-error-muted': ['#FDECEF', '#38121C'],
        '--color-text-error': ['#B81E38', '#FFA4B4'],
        '--color-on-error-muted': ['#B81E38', '#FFA4B4'],

        // ── Categorical chips (badges, stat tones) ──
        '--color-background-green': ['#E6F4EA', '#0E2E20'],
        '--color-border-green': ['#31A24C', '#42B883'],
        '--color-icon-green': ['#31A24C', '#57C79A'],
        '--color-text-green': ['#1F7A38', '#7FE0B8'],

        '--color-background-teal': ['#E0F2F5', '#0C2A33'],
        '--color-border-teal': ['#0B7285', '#2A9DB8'],
        '--color-icon-teal': ['#0B7285', '#4FC3D9'],
        '--color-text-teal': ['#075E6E', '#7FD4E8'],

        '--color-background-cyan': ['#E0F2F5', '#0C2A33'],
        '--color-border-cyan': ['#0E7C86', '#2A9DB8'],
        '--color-icon-cyan': ['#0E7C86', '#4FC3D9'],
        '--color-text-cyan': ['#075E6E', '#7FD4E8'],

        '--color-background-yellow': ['#FFF4D6', '#33290A'],
        '--color-border-yellow': ['#F5C33B', '#F5C33B'],
        '--color-icon-yellow': ['#C79400', '#F5C33B'],
        '--color-text-yellow': ['#8A6100', '#F5C33B'],

        '--color-background-orange': ['#FDEEDD', '#38200C'],
        '--color-border-orange': ['#D96C00', '#E8930C'],
        '--color-icon-orange': ['#D96C00', '#F5A83D'],
        '--color-text-orange': ['#8A4300', '#FFC27A'],

        '--color-background-blue': ['#E7F3FF', '#263951'],
        '--color-border-blue': [bL['50'], '#2D88FF'],
        '--color-icon-blue': [bL['50'], '#7FB3FF'],
        '--color-text-blue': [bL['35'], '#A9CFF2'],

        '--color-background-purple': ['#ECE6FA', '#241A3E'],
        '--color-border-purple': ['#6D4AC8', '#9B7EDE'],
        '--color-icon-purple': ['#6D4AC8', '#B79CED'],
        '--color-text-purple': ['#452A86', '#CDBAF5'],

        '--color-background-pink': ['#FBE7F0', '#38182A'],
        '--color-border-pink': ['#C2437E', '#E06BA3'],
        '--color-icon-pink': ['#C2437E', '#EC93BC'],
        '--color-text-pink': ['#7E2750', '#F6B8D4'],

        '--color-background-red': ['#FDECEF', '#38121C'],
        '--color-border-red': ['#E41E3F', '#F02849'],
        '--color-icon-red': ['#E41E3F', '#F0809A'],
        '--color-text-red': ['#B81E38', '#FFA4B4'],

        '--color-background-gray': ['#F0F2F5', '#3A3B3C'],
        '--color-border-gray': ['#BCC0C4', '#5F6163'],
        '--color-icon-gray': ['#65676B', '#B0B3B8'],
        '--color-text-gray': ['#3B3D40', '#D8DADF'],

        // ── Spacing: roomier density (8 Des 2026, arahan pemilik:
        // card terasa mepet). Steps 0–2 stay tight so bindings inside
        // items/fields keep their contrast; steps 3+ open up so card
        // padding, section gaps, and content insets breathe. ──
        '--spacing-3': '1rem',
        '--spacing-4': '1.25rem',
        '--spacing-5': '1.5rem',
        '--spacing-6': '1.75rem',
        '--spacing-7': '2rem',
        '--spacing-8': '2.5rem',
        '--spacing-9': '2.75rem',
        '--spacing-10': '3rem',
        '--spacing-11': '3.25rem',
        '--spacing-12': '3.5rem',

        // ── Elevation: neutral Meta shadows ──
        '--shadow-low': '0 1px 2px light-dark(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.4))',
        '--shadow-med': '0 4px 12px light-dark(rgba(0, 0, 0, 0.12), rgba(0, 0, 0, 0.5))',
        '--shadow-high': '0 12px 28px light-dark(rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.6))',
    },

    localTokens: {
        // Brand blue (logo mark, dots, highlights) — Meta #1877F2 family.
        '--novadex-dawn': [bL['50'], '#2D88FF'],
        '--novadex-dawn-strong': [bL['45'], '#1E72E3'],
        '--novadex-on-dawn': ['#FFFFFF', '#FFFFFF'],
        '--novadex-dawn-soft': ['#E7F3FF', '#263951'],
        // Deep blue band for hero, footer, and photo-less UMKM covers.
        '--novadex-hero-deep': [bL['40'], '#0A2A52'],
        '--novadex-hero-mid': [bL['50'], '#123C6E'],
        '--novadex-on-hero': ['#FFFFFF', '#FFFFFF'],
        '--novadex-on-hero-secondary': ['#D2E4FF', '#A9CFF2'],
    },

    components: {
        button: {
            base: {
                borderRadius: 'var(--radius-inner)',
                fontWeight: 'var(--font-weight-semibold)',
                // Transisi halus untuk hover/tekan (skala tekan bawaan
                // Astryx tetap bekerja lewat --_astryx-press-scale).
                transition:
                    'transform .15s ease, background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease',
            },
            // White CTA on blue bands (Meta's inverse primary).
            'variant:dawn': {
                backgroundColor: '#FFFFFF',
                color: bL['40'],
                ':hover': { backgroundColor: '#E7F3FF' },
            },
            // Outline companion for blue bands.
            'variant:hero': {
                backgroundColor: 'transparent',
                color: 'var(--novadex-on-hero)',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: 'var(--novadex-on-hero-secondary)',
                ':hover': { backgroundColor: 'var(--novadex-hero-mid)' },
            },
        },
        'progress-bar-track': {
            base: {
                // Direct values: the component remaps --color-background-muted
                // to the emphasized border inside its own scope.
                backgroundColor: 'light-dark(#E4E6EB, #3A3B3C)',
            },
        },
        card: {
            base: {
                borderRadius: 'var(--radius-container)',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: 'var(--color-border)',
            },
        },
        'side-nav-item': {
            base: {
                borderRadius: 'var(--radius-element)',
            },
        },
        // Roomier data rows (8 Des 2026): balanced cells/items get a
        // clear inset from the card edge instead of hugging it.
        'table-cell': {
            base: {
                paddingInline: 'var(--spacing-4)',
                paddingBlock: 'var(--spacing-3)',
            },
            'density:compact': {
                paddingInline: 'var(--spacing-3)',
                paddingBlock: 'var(--spacing-2)',
            },
        },
        'table-header-cell': {
            base: {
                paddingInline: 'var(--spacing-4)',
                paddingBlock: 'var(--spacing-3)',
            },
            'density:compact': {
                paddingInline: 'var(--spacing-3)',
                paddingBlock: 'var(--spacing-2)',
            },
        },
        'list-item': {
            base: {
                paddingInline: 'var(--spacing-4)',
                paddingBlock: 'var(--spacing-3)',
            },
        },
        // Baris tabel: highlight hover bertransisi, bukan menyala kasar.
        'table-row': {
            base: {
                transition: 'background-color .18s ease',
            },
        },
        // Petunjuk scroll horizontal pada tabel: bayangan tepi yang
        // hilang di ujung scroll (teknik background-attachment
        // local/scroll), agar pengguna ponsel tahu tabel bisa digeser.
        'table-scroll-wrapper': {
            base: {
                backgroundColor: 'var(--color-background-card)',
                backgroundImage:
                    'linear-gradient(to right, var(--color-background-card), transparent), linear-gradient(to left, var(--color-background-card), transparent), radial-gradient(farthest-side at 0 50%, var(--color-shadow), transparent), radial-gradient(farthest-side at 100% 50%, var(--color-shadow), transparent)',
                backgroundPosition: '0 0, 100% 0, 0 0, 100% 0',
                backgroundRepeat: 'no-repeat',
                backgroundSize: '36px 100%, 36px 100%, 16px 100%, 16px 100%',
                backgroundAttachment: 'local, local, scroll, scroll',
            },
        },
        // Segmented control: tinggi minimum per ukuran agar tidak
        // terasa mungil; target sentuh 44px di pointer kasar diatur
        // lewat media (pointer: coarse) di app.css.
        // SYNC: SegmentedRadio polos (diet JS, pengganti
        // SegmentedControl di permukaan publik) tidak membaca
        // token komponen ini — warna teks belum terpilihnya
        // hardcoded light-dark(#474747, #c6c6c6) di app.css
        // (.bnd-segmented-item[aria-checked='false']), meniru
        // --color-text-secondary khusus komponen ini dari tema
        // built. Bila nilai komponen itu berubah di tema,
        // perbarui app.css juga.
        'segmented-control-item': {
            'size:sm': {
                minHeight: '1.75rem',
            },
            'size:md': {
                minHeight: '2rem',
            },
            'size:lg': {
                minHeight: '2.25rem',
            },
        },
    },
});

export const colorModes = ['light', 'dark'] as const;
