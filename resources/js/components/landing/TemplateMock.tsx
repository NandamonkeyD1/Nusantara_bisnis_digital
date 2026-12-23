import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { CakeIcon, FireIcon, SparklesIcon } from '@heroicons/react/24/outline';
import type { ComponentType, CSSProperties, ReactNode, SVGProps } from 'react';

import type { BndDemoContent, BndTemplate } from '../../types';
import { demoInitial, demoOrFallback } from './demo-content';
import PreviewScene, { sceneKindOf } from './PreviewScene';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/** Ikon kartu menu mock, bergiliran per kartu. */
export const MOCK_MENU_ICONS: IconComponent[] = [CakeIcon, FireIcon, SparklesIcon];

/**
 * Judul poster Creative: dua kata terakhir menjadi kata aksen
 * (diterangkan sampai AA di atas tanah poster — lihat mockPalette).
 */
export function accentHeadline(headline: string): { lead: string; accent: string } {
    const words = headline.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 2) {
        return { lead: words.slice(0, -1).join(' '), accent: words.slice(-1).join(' ') };
    }
    return { lead: words.slice(0, -2).join(' '), accent: words.slice(-2).join(' ') };
}

export type MockVariant = 'corporate' | 'minimalist' | 'creative';

/**
 * Slug → design language, mirroring the tenant renderer
 * (src/services/renderer.rs): unknown slugs fall back to Corporate,
 * exactly like the renderer's default arm.
 */
export function mockVariantOf(template: BndTemplate): MockVariant {
    if (template.slug === 'minimalist') {
        return 'minimalist';
    }
    if (template.slug === 'creative') {
        return 'creative';
    }
    return 'corporate';
}

/**
 * Palette derivations shared by every showcase surface (single source
 * for TemplateMock + ExplodedView). Mirrors the renderer's derivation
 * loops (src/services/renderer.rs): grounds carrying white text are
 * darkened toward black until white clears AA 4.5:1, text inks are
 * darkened until they clear 4.5:1 on every light ground they sit on
 * (white, tint, bone, cream), and the Creative accent word is
 * lightened toward white until it clears 4.5:1 on the deep poster
 * ground. Fixed percentage mixes do not guarantee AA for arbitrary
 * SA-set template colors (raw #DB2777 on #6630C2 is 1.65:1), so the
 * loops — not percentages — are the contract.
 */
function parseHex(value: string): [number, number, number] {
    const hex = value.replace('#', '');
    const channel = (start: number) => Number.parseInt(hex.slice(start, start + 2) || '00', 16) || 0;
    return [channel(0), channel(2), channel(4)];
}

function toHex([r, g, b]: [number, number, number]): string {
    const part = (n: number) =>
        Math.round(Math.min(255, Math.max(0, n)))
            .toString(16)
            .padStart(2, '0')
            .toUpperCase();
    return `#${part(r)}${part(g)}${part(b)}`;
}

/** Mix two hex colors; `t` is the share of the second (0..1). */
function mixHex(first: string, second: string, t: number): string {
    const [r1, g1, b1] = parseHex(first);
    const [r2, g2, b2] = parseHex(second);
    return toHex([r1 * (1 - t) + r2 * t, g1 * (1 - t) + g2 * t, b1 * (1 - t) + b2 * t]);
}

function relativeLuminance(value: string): number {
    const linear = (channel: number) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const [r, g, b] = parseHex(value);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrastRatio(first: string, second: string): number {
    const l1 = relativeLuminance(first);
    const l2 = relativeLuminance(second);
    const [light, dark] = l1 >= l2 ? [l1, l2] : [l2, l1];
    return (light + 0.05) / (dark + 0.05);
}

/** Darken toward black until white text on it clears AA (renderer loop). */
export function darkenForWhiteText(value: string): string {
    let t = 0;
    for (;;) {
        const candidate = mixHex(value, '#000000', t);
        if (contrastRatio('#FFFFFF', candidate) >= 4.5 || t >= 0.92) {
            return candidate;
        }
        t += 0.04;
    }
}

/** Darken toward black until it clears AA as text on every ground. */
function darkenForGrounds(value: string, grounds: string[]): string {
    let t = 0;
    for (;;) {
        const candidate = mixHex(value, '#000000', t);
        if (grounds.every((ground) => contrastRatio(candidate, ground) >= 4.5) || t >= 0.92) {
            return candidate;
        }
        t += 0.04;
    }
}

/**
 * Lighten toward white until it clears AA as text on `ground`. The
 * loop runs to t=1.0 (pure white): a 0.92 cap stops at 92% white,
 * which is only ≈3.8:1 against a boundary deep ground (white ≈4.51),
 * while pure white always clears 4.5 against any valid deep ground —
 * so termination is guaranteed with a passing candidate.
 */
function lightenForGround(value: string, ground: string): string {
    let t = 0;
    for (;;) {
        const candidate = mixHex(value, '#FFFFFF', t);
        if (contrastRatio(candidate, ground) >= 4.5 || t >= 1.0) {
            return candidate;
        }
        t += 0.04;
    }
}

export function mockPalette(template: BndTemplate) {
    const primary = template.default_primary_color;
    const secondary = template.default_secondary_color;
    const tint = mixHex(primary, '#FFFFFF', 0.93);
    const primaryDeep = darkenForWhiteText(primary);
    // primaryDark doubles as text ink on white/tint/bone/cream and as
    // a ground under white text; the grounds loop covers both.
    const primaryDark = darkenForGrounds(primary, ['#FFFFFF', tint, '#F4F1EA', '#FAF6EE']);
    return {
        primary,
        secondary,
        primaryDark,
        primaryDeep,
        secondaryDark: darkenForWhiteText(secondary),
        // Creative headline accent: secondary lightened until it
        // reads on the deep poster ground (never the raw secondary).
        accentOnDeep: lightenForGround(secondary, primaryDeep),
        tint,
        // Jury13: tidak ada lagi `photo` gradien placeholder — blok
        // foto adalah adegan ilustrasi PreviewScene per jenis usaha.
    };
}

// The mock is a picture of a tenant website, and tenant websites are
// light (renderer body is white/bone) — so the mock keeps its own
// fixed light surfaces in BOTH landing themes instead of following
// the landing's surface tokens into dark mode. Exported for
// ExplodedView, whose layer tiles are the same picture language and
// must not follow theme surfaces either (primaryDark ink on the dark
// theme's #1F1F22 surface is ≈1.0–3.1:1).
export const INK = '#17150F';
export const GREY = '#6E6759';
export const PAPER = '#FFFFFF';
export const BONE = '#F4F1EA';
export const CREAM = '#FAF6EE';
export const HAIRLINE = 'rgba(23, 21, 15, 0.16)';
export const CHROME_BG = '#F1EFE9';

/**
 * Right-zone anchoring for the before/after slider: hero content sits
 * right of 36% so the divider parked at 34% never splits a glyph.
 */
function RightZone({ enabled, children }: { enabled: boolean; children: ReactNode }) {
    if (!enabled) {
        return <>{children}</>;
    }
    return <div className="bnd-right-zone">{children}</div>;
}

function MockChrome({ demo }: { demo: BndDemoContent }) {
    return (
        <div
            className="flex items-center gap-2 px-3 py-2"
            style={{ backgroundColor: CHROME_BG, borderBottom: `1px solid ${HAIRLINE}` }}
            aria-hidden="true"
        >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
            <span
                className="ml-2 flex h-5 min-w-0 flex-1 items-center rounded-md px-2 text-[11px]"
                style={{ backgroundColor: PAPER, color: GREY }}
            >
                <span className="truncate">{demo.domain}</span>
            </span>
        </div>
    );
}

function LogoMark({
    palette,
    demo,
    size = 22,
}: {
    palette: ReturnType<typeof mockPalette>;
    demo: BndDemoContent;
    size?: number;
}) {
    return (
        <span
            className="flex shrink-0 items-center justify-center font-bold text-white"
            style={{
                width: size,
                height: size,
                borderRadius: 6,
                backgroundColor: palette.primaryDark,
                fontSize: size * 0.55,
            }}
            aria-hidden="true"
        >
            {demoInitial(demo)}
        </span>
    );
}

/* ------------------------------------------------------------------ */
/* Corporate — "the trustworthy grid": top bar, hero band with photo, */
/* stats row, equal bordered card grid.                               */
/* ------------------------------------------------------------------ */

function CorporateMock({
    template,
    demo,
    compact,
    heroZone,
}: {
    template: BndTemplate;
    demo: BndDemoContent;
    compact: boolean;
    heroZone: 'full' | 'right';
}) {
    const palette = mockPalette(template);
    const right = heroZone === 'right';
    return (
        <div style={{ backgroundColor: PAPER, color: INK }}>
            <div style={{ borderBottom: `1px solid ${HAIRLINE}` }}>
                <RightZone enabled={right}>
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <span className="flex min-w-0 items-center gap-2">
                            <LogoMark palette={palette} demo={demo} />
                            <span className="truncate text-[13px] font-semibold">{demo.company_name}</span>
                        </span>
                        <span className="hidden text-[11px] sm:block" style={{ color: GREY }}>
                            Beranda&nbsp;&nbsp;Menu&nbsp;&nbsp;Galeri&nbsp;&nbsp;Kontak
                        </span>
                    </div>
                </RightZone>
            </div>
            <div style={{ backgroundColor: palette.tint }}>
                <RightZone enabled={right}>
                    <div className="bnd-mock-corp-hero flex gap-4 px-4 py-4">
                        <div className="min-w-0 flex-1" data-morph-stage="headline">
                            <span
                                className="block truncate text-[10px] font-bold uppercase"
                                style={{ color: palette.primaryDark, letterSpacing: '0.12em' }}
                            >
                                {demo.eyebrow}
                            </span>
                            <span
                                data-mock-part="hero-headline"
                                className="mt-1 line-clamp-3 font-bold"
                                style={{ fontSize: compact ? 17 : 21, lineHeight: 1.2, textWrap: 'balance' }}
                            >
                                {demo.headline}
                            </span>
                            {!compact && (
                                <span
                                    className={
                                        demo.cta_label ? 'mt-1 line-clamp-2 text-[12px]' : 'mt-1 block text-[12px]'
                                    }
                                    style={{ color: GREY }}
                                >
                                    {demo.subcopy}
                                </span>
                            )}
                            <span className="mt-2.5 flex flex-wrap gap-2" data-morph-stage="palette">
                                <span
                                    className="flex h-7 items-center rounded-full px-3 text-[11px] font-semibold text-white"
                                    style={{ backgroundColor: palette.primaryDark }}
                                >
                                    {demo.cta_label ?? 'Lihat Menu'}
                                </span>
                                <span
                                    className="flex h-7 items-center rounded-full px-3 text-[11px] font-semibold"
                                    style={{ border: `1px solid ${palette.primaryDark}`, color: palette.primaryDark }}
                                >
                                    {demo.wa_label ?? 'Chat WhatsApp'}
                                </span>
                            </span>
                        </div>
                        <div className="bnd-mock-corp-photo relative w-[34%] shrink-0" data-morph-stage="content">
                            <div
                                data-mock-part="photo-block"
                                className="bnd-mock-corp-photo-frame relative w-full overflow-hidden"
                                style={{
                                    borderRadius: 10,
                                    border: `1px solid ${HAIRLINE}`,
                                    boxShadow: '0 8px 20px rgba(23,21,15,0.14)',
                                }}
                            >
                                <PreviewScene
                                    scene={sceneKindOf(demo.scene)}
                                    variant="corporate"
                                    palette={palette}
                                    focus="35 18 330 248"
                                />
                            </div>
                            <span
                                className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: PAPER, color: palette.primaryDark }}
                            >
                                <span aria-hidden="true">★ {demo.rating_value}</span>
                                <span aria-hidden="true" style={{ color: GREY }}>
                                    Galeri
                                </span>
                            </span>
                        </div>
                    </div>
                </RightZone>
            </div>
            {/* Stats are part of the hero trust strip, so in the
                slider's right zone they anchor with the hero content
                and no stat glyph is split by the parked divider. */}
            <div
                data-mock-part="stats"
                data-morph-stage="content"
                style={{ borderTop: `1px solid ${HAIRLINE}`, borderBottom: `1px solid ${HAIRLINE}` }}
            >
                <RightZone enabled={right}>
                    <div className="flex">
                        {demo.stats.map((stat) => (
                            <span key={stat.label} className="flex flex-1 flex-col items-center px-1 py-2.5">
                                <span
                                    className="font-bold tabular-nums"
                                    style={{ color: palette.primaryDark, fontSize: compact ? 14 : 16 }}
                                >
                                    {stat.value}
                                </span>
                                <span
                                    className="bnd-mock-stat-label whitespace-nowrap text-[9px] uppercase sm:text-[10px]"
                                    style={{ color: GREY, letterSpacing: '0.04em' }}
                                >
                                    {stat.label}
                                </span>
                            </span>
                        ))}
                    </div>
                </RightZone>
            </div>
            <div className="px-4 py-3.5" data-morph-stage="content">
                <span className="block text-[10px] font-bold uppercase" style={{ letterSpacing: '0.12em' }}>
                    {demo.catalog_label ?? 'Menu Andalan'}
                </span>
                <div data-mock-part="cards" className="bnd-mock-cards mt-2 grid grid-cols-3 gap-2.5">
                    {demo.menu.slice(0, 3).map((item, index) => {
                        const MenuIcon = MOCK_MENU_ICONS[index % MOCK_MENU_ICONS.length];
                        return (
                            <div
                                key={item.title}
                                className="bnd-mock-card flex flex-col p-2.5"
                                style={{ border: `1px solid ${HAIRLINE}`, borderRadius: 10, backgroundColor: PAPER }}
                            >
                                <span
                                    data-morph-stage="palette"
                                    className="flex h-7 w-7 shrink-0 items-center justify-center"
                                    style={{ borderRadius: 7, backgroundColor: palette.primaryDark }}
                                >
                                    <MenuIcon className="h-4 w-4 text-white" aria-hidden="true" />
                                </span>
                                <span className="bnd-mock-card-body flex min-w-0 flex-1 flex-col">
                                    <span className="mt-1.5 line-clamp-2 text-[12px] font-semibold">{item.title}</span>
                                    {!compact && (
                                        <span className="mt-0.5 block text-[11px]" style={{ color: GREY }}>
                                            {item.description}
                                        </span>
                                    )}
                                    <span
                                        className="mt-auto block pt-1.5 text-[11px] font-bold tabular-nums"
                                        style={{ color: palette.primaryDark }}
                                    >
                                        {item.price}
                                    </span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Minimalist — "the editorial column": oversized statement headline, */
/* hairline rules, numbered index rows, bone/ink chapter split.       */
/* ------------------------------------------------------------------ */

function MinimalistMock({
    template,
    demo,
    compact,
    heroZone,
}: {
    template: BndTemplate;
    demo: BndDemoContent;
    compact: boolean;
    heroZone: 'full' | 'right';
}) {
    const palette = mockPalette(template);
    const right = heroZone === 'right';
    return (
        <div style={{ backgroundColor: BONE, color: INK }}>
            <div style={{ borderBottom: `1px solid ${HAIRLINE}` }}>
                <RightZone enabled={right}>
                    <div className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                        {/* Jury13: tanpa sintaks kurung wireframe —
                            nama merek editorial polos + titik aksen. */}
                        <span className="flex min-w-0 items-baseline gap-1.5">
                            <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 translate-y-px rounded-full"
                                style={{ backgroundColor: palette.primaryDark }}
                            />
                            <span className="min-w-0 truncate text-[12px] font-semibold">{demo.company_name}</span>
                        </span>
                        <span className="hidden text-[11px] sm:block" style={{ color: GREY }}>
                            Menu — Galeri — Kontak
                        </span>
                    </div>
                </RightZone>
            </div>
            {/* Jury13 cycle4: hero editorial dua kolom di >=641px —
                pernyataan kiri, pelat adegan line-art kanan dengan
                keterangan di bawahnya (bahasa majalah). Pita adegan
                selebar kolom sebelumnya meninggikan reserve
                panggung ke 810px desktop dan mendorong chip
                template di bawah lipatan 900px; pelat di samping
                headline mengembalikan reserve ke kisaran jury12
                tanpa membuang imagery. Di ponsel tetap bertumpuk
                (headline -> pita sinematik -> indeks), pita lebih
                pendek. Di zona kanan slider seluruh baris mulai di
                kanan pembagi terparkir. */}
            <RightZone enabled={right}>
                <div className="bnd-mock-min-hero">
                    <div className="bnd-mock-min-text px-4 py-4" data-morph-stage="headline">
                        <span
                            className="block text-[10px] font-bold uppercase"
                            style={{ color: palette.primaryDark, letterSpacing: '0.14em' }}
                        >
                            {demo.eyebrow}
                        </span>
                        <span
                            data-mock-part="hero-headline"
                            className="bnd-mock-min-headline mt-1 line-clamp-3 font-bold"
                            style={{
                                fontSize: compact ? 23 : 27,
                                lineHeight: 1.05,
                                letterSpacing: '-0.02em',
                                textWrap: 'balance',
                            }}
                        >
                            {demo.headline}
                        </span>
                        {!compact && (
                            <span
                                className={demo.cta_label ? 'mt-2 line-clamp-2 text-[12px]' : 'mt-2 block text-[12px]'}
                                style={{ color: GREY }}
                            >
                                {demo.subcopy}
                            </span>
                        )}
                        <span className="mt-2.5 block" data-morph-stage="palette">
                            <span
                                className="text-[12px] font-semibold"
                                style={{ borderBottom: `2px solid ${palette.primaryDark}`, paddingBottom: 1 }}
                            >
                                {demo.cta_label ?? 'Lihat Menu'} →
                            </span>
                        </span>
                    </div>
                    <div data-mock-part="photo-block" data-morph-stage="content" className="bnd-mock-min-plate">
                        <div className="bnd-mock-min-scene overflow-hidden" style={{ border: `1px solid ${HAIRLINE}` }}>
                            {/* Dua jendela crop untuk dua geometri
                                (pelat 4/3 vs pita 21/9): satu viewBox
                                slice untuk keduanya memotong subjek
                                jadi langit kosong di salah satunya. */}
                            <PreviewScene
                                scene={sceneKindOf(demo.scene)}
                                variant="minimalist"
                                palette={palette}
                                focus="35 25 330 248"
                                className="bnd-min-scene-plate block h-full w-full"
                            />
                            <PreviewScene
                                scene={sceneKindOf(demo.scene)}
                                variant="minimalist"
                                palette={palette}
                                focus="15 55 370 158"
                                className="bnd-min-scene-wide block h-full w-full"
                            />
                        </div>
                        <span
                            className="bnd-mock-min-caption mt-1.5 flex items-baseline justify-between text-[10px]"
                            style={{ color: GREY }}
                        >
                            <span className="truncate">
                                {demo.company_name} — {demo.city}
                            </span>
                            <span className="shrink-0 tabular-nums">★ {demo.rating_value}</span>
                        </span>
                    </div>
                </div>
            </RightZone>
            <div data-mock-part="index" data-morph-stage="content" style={{ borderTop: `1px solid ${HAIRLINE}` }}>
                {demo.menu.slice(0, 3).map((item, index) => (
                    <div
                        key={item.title}
                        className="grid items-baseline px-4 py-2"
                        style={{
                            gridTemplateColumns: '30px 1fr auto',
                            borderBottom: `1px solid ${HAIRLINE}`,
                        }}
                    >
                        <span
                            data-morph-stage="palette"
                            className="text-[11px] font-bold tabular-nums"
                            style={{ color: palette.primaryDark }}
                        >
                            {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0">
                            <span className="text-[13px] font-semibold">{item.title}</span>
                            {!compact && (
                                <span className="text-[11px]" style={{ color: GREY }}>
                                    {' '}
                                    — {item.description}
                                </span>
                            )}
                        </span>
                        <span className="text-[12px] font-semibold tabular-nums" style={{ color: palette.primaryDark }}>
                            {item.price}
                        </span>
                    </div>
                ))}
            </div>
            <div
                data-mock-part="ink-chapter"
                data-morph-stage="content"
                className="px-4 py-3.5"
                style={{ backgroundColor: palette.primaryDeep }}
            >
                <span className="block text-[10px] tabular-nums" style={{ color: '#FFFFFF' }}>
                    01 / 03
                </span>
                <span
                    className="mt-1 block font-semibold text-white"
                    style={{ fontSize: compact ? 13 : 15, lineHeight: 1.3 }}
                >
                    “{demo.testimonial.quote}”
                </span>
                <span className="mt-1 block text-[11px]" style={{ color: '#FFFFFF' }}>
                    — {demo.testimonial.name}, {demo.city}
                </span>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Creative — "the poster chapters": giant uppercase headline,        */
/* overlapping rotated photo block, sticker badge, offset blocks,     */
/* bracket labels.                                                    */
/* ------------------------------------------------------------------ */

function CreativeMock({
    template,
    demo,
    compact,
    heroZone,
}: {
    template: BndTemplate;
    demo: BndDemoContent;
    compact: boolean;
    heroZone: 'full' | 'right';
}) {
    const palette = mockPalette(template);
    const right = heroZone === 'right';
    const offsets = ['0%', '14%', '5%'];
    return (
        <div style={{ backgroundColor: CREAM, color: INK }}>
            <div data-mock-part="poster" className="relative" style={{ backgroundColor: palette.primaryDeep }}>
                <RightZone enabled={right}>
                    {/* Text column stops clear of the overlapping photo
                        block (right ~30% of the chapter) so the poster
                        headline and subcopy never run underneath it.
                        Width/padding live in app.css (.bnd-mock-creative-*)
                        so phone widths can recompose the column. */}
                    <div className="bnd-mock-creative-text px-4 pt-4" data-morph-stage="headline">
                        {/* Jury13: chip merek selesai — pil terisi
                            aksen + titik, bukan sintaks kurung
                            `[ Nama — Kota ]`. */}
                        <span
                            className="inline-flex max-w-full items-center gap-1.5 overflow-hidden rounded-full px-2.5 py-1 align-bottom text-[10px] font-bold text-white"
                            style={{ backgroundColor: palette.secondaryDark }}
                        >
                            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                            <span className="whitespace-nowrap">
                                {demo.company_name}
                                <span className="bnd-mock-chip-suffix"> — {demo.city}</span>
                            </span>
                        </span>
                        <span
                            data-mock-part="hero-headline"
                            className="bnd-mock-creative-headline mt-2 line-clamp-3 font-extrabold uppercase text-white"
                            style={{
                                fontSize: compact ? 25 : 33,
                                lineHeight: 1.0,
                                letterSpacing: '-0.01em',
                                overflowWrap: 'break-word',
                                textWrap: 'balance',
                            }}
                        >
                            {accentHeadline(demo.headline).lead}{' '}
                            <span style={{ color: palette.accentOnDeep }}>{accentHeadline(demo.headline).accent}</span>
                        </span>
                        {!compact && (
                            <span
                                className={demo.cta_label ? 'mt-2 line-clamp-2 text-[11px]' : 'mt-2 block text-[11px]'}
                                style={{ color: '#FFFFFF' }}
                            >
                                {demo.subcopy}
                            </span>
                        )}
                        <span className="mt-2.5 flex flex-wrap items-center gap-3" data-morph-stage="palette">
                            <span
                                className="flex h-7 items-center rounded-full px-3 text-[11px] font-bold"
                                style={{ backgroundColor: PAPER, color: palette.primaryDeep }}
                            >
                                {demo.cta_label ?? 'Lihat Menu'}
                            </span>
                            <span
                                className="flex h-7 items-center rounded-full px-3 text-[11px] font-semibold text-white"
                                style={{ border: '1px solid rgba(255,255,255,0.65)' }}
                            >
                                {demo.wa_label ?? 'Chat WhatsApp'}
                            </span>
                        </span>
                    </div>
                </RightZone>
                <div data-morph-stage="content" className="bnd-mock-creative-photo">
                    <div
                        data-mock-part="photo-block"
                        className="relative w-full overflow-hidden"
                        style={{
                            aspectRatio: '4 / 3',
                            borderRadius: 8,
                            border: `3px solid ${PAPER}`,
                            transform: 'rotate(-3deg)',
                            boxShadow: '0 10px 24px rgba(23,21,15,0.28)',
                        }}
                    >
                        <PreviewScene
                            scene={sceneKindOf(demo.scene)}
                            variant="creative"
                            palette={palette}
                            focus="35 18 330 248"
                        />
                    </div>
                    {/* Stiker di luar blok foto overflow-hidden agar
                        tidak terklip (jury13). */}
                    <span
                        data-mock-part="sticker"
                        data-morph-stage="palette"
                        className="absolute flex items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                        style={{
                            width: 42,
                            height: 42,
                            top: -14,
                            right: -10,
                            backgroundColor: palette.secondaryDark,
                            transform: 'rotate(10deg)',
                            boxShadow: '0 6px 14px rgba(23,21,15,0.3)',
                        }}
                    >
                        ★ {demo.rating_value}
                    </span>
                </div>
            </div>
            <div className="px-4 pb-4" style={{ paddingTop: 32 }} data-morph-stage="content">
                <span
                    className="flex items-center gap-2 text-[11px] font-extrabold uppercase"
                    style={{ color: palette.primaryDark, letterSpacing: '0.1em' }}
                >
                    {demo.catalog_label ?? 'Menu Andalan'}
                    <span
                        aria-hidden="true"
                        className="h-[3px] flex-1 rounded-full"
                        style={{ backgroundColor: palette.secondary }}
                    />
                </span>
                <div data-mock-part="offset-blocks" className="mt-2 flex flex-col gap-2">
                    {demo.menu.slice(0, 3).map((item, index) => (
                        <div
                            key={item.title}
                            className="flex items-baseline gap-2.5"
                            style={{ marginLeft: offsets[index] }}
                        >
                            <span
                                data-morph-stage="palette"
                                className="font-extrabold tabular-nums"
                                style={{ color: palette.primaryDark, fontSize: compact ? 16 : 19 }}
                            >
                                {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="min-w-0">
                                <span className="block text-[13px] font-bold uppercase">
                                    {item.title} · {item.price}
                                </span>
                                {!compact && (
                                    <span className="block text-[11px]" style={{ color: GREY }}>
                                        {item.description}
                                    </span>
                                )}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

/**
 * Mock browser mini yang memakai warna template dari props (data
 * dinamis). Setiap slug template dirender sebagai bahasa desainnya
 * sendiri — Corporate "trustworthy grid", Minimalist "editorial
 * column", Creative "poster chapters" — meniru bahasa yang sama
 * dengan renderer tenant (refs-awwwards/three-templates-refs.md),
 * sehingga landing menampilkan produk yang sebenarnya. Mock adalah
 * gambar sebuah website: permukaannya tetap terang di kedua tema
 * landing.
 *
 * Kelompok `data-morph-stage` (headline → content → palette) adalah
 * kontrak morph bertahap HeroShowcase; di luar panggung hero atribut
 * ini tidak berpengaruh.
 */
export default function TemplateMock({
    template,
    demo: demoProp,
    compact = false,
    heroZone = 'full',
}: {
    template: BndTemplate;
    demo?: BndDemoContent;
    compact?: boolean;
    /**
     * 'right' anchors the hero content in the right zone (marginLeft
     * 36%) so the before/after divider parked at 34% never splits a
     * glyph: brand row, headline, copy and CTAs read whole at rest.
     */
    heroZone?: 'full' | 'right';
}) {
    const variant = mockVariantOf(template);
    const demo = demoOrFallback(demoProp);
    return (
        // Mockup murni visual: teksnya tidak boleh dibacakan teknologi
        // bantu sebagai konten halaman (REG-A11Y-1 F6). Permukaan
        // pemakai menyediakan ringkasan sr-only sendiri.
        <div
            aria-hidden="true"
            data-mock-variant={variant}
            data-hero-zone={heroZone}
            className="bnd-mock overflow-hidden rounded-2xl shadow-(--shadow-med)"
            style={{ border: `1px solid ${HAIRLINE}`, backgroundColor: PAPER } satisfies CSSProperties}
        >
            <MockChrome demo={demo} />
            {variant === 'minimalist' ? (
                <MinimalistMock template={template} demo={demo} compact={compact} heroZone={heroZone} />
            ) : variant === 'creative' ? (
                <CreativeMock template={template} demo={demo} compact={compact} heroZone={heroZone} />
            ) : (
                <CorporateMock template={template} demo={demo} compact={compact} heroZone={heroZone} />
            )}
        </div>
    );
}

/**
 * Versi "sebelum" untuk Before/After: konten yang sama tetapi polos —
 * tanpa warna brand, tanpa struktur kartu, teks rata kiri apa adanya.
 * Sengaja memakai token netral agar tetap terbaca di dua tema.
 */
export function PlainMock({ demo: demoProp }: { demo?: BndDemoContent }) {
    const demo = demoOrFallback(demoProp);
    return (
        <VStack aria-hidden="true" gap={0} className="h-full overflow-hidden rounded-2xl border border-line bg-surface">
            <HStack gap={2} vAlign="center" padding={3} className="border-b border-line bg-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="ml-2 flex h-5 min-w-0 flex-1 items-center rounded-md bg-surface px-2">
                    <span className="truncate">
                        <Text type="supporting" color="secondary">
                            {demo.domain}
                        </Text>
                    </span>
                </span>
            </HStack>
            <VStack gap={2} padding={5}>
                <span className="block truncate">
                    <Text type="label" weight="semibold" color="secondary">
                        {demo.company_name}
                    </Text>
                </span>
                <span className="line-clamp-3">
                    <Text type="body">{demo.headline}</Text>
                </span>
                <span className={demo.cta_label ? 'line-clamp-2' : 'block'}>
                    <Text type="supporting" color="secondary">
                        {demo.subcopy}
                    </Text>
                </span>
                <Text type="supporting" color="secondary" display="block">
                    {demo.cta_label ?? 'Lihat Menu'} · {demo.wa_label ?? 'Chat WhatsApp'}
                </Text>
            </VStack>
            <VStack gap={2} padding={5} className="border-t border-line">
                <Text type="label" weight="semibold" display="block" color="secondary">
                    {demo.catalog_label ?? 'Menu Andalan'}
                </Text>
                {demo.menu.slice(0, 3).map((item) => (
                    <Text key={item.title} type="supporting" color="secondary" display="block">
                        {item.title} ({item.price}) — {item.description}
                    </Text>
                ))}
            </VStack>
        </VStack>
    );
}
