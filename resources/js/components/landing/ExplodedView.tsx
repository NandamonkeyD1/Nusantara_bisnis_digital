import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { ChatBubbleLeftRightIcon, StarIcon } from '@heroicons/react/24/solid';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { loadScrollTrigger, prefersReducedMotion } from '../../lib/motion';
import type { BndDemoContent, BndTemplate } from '../../types';
import { demoInitial, demoOrFallback } from './demo-content';
import PreviewScene, { sceneKindOf } from './PreviewScene';
import {
    BONE,
    CHROME_BG,
    CREAM,
    GREY,
    HAIRLINE,
    INK,
    MOCK_MENU_ICONS,
    PAPER,
    accentHeadline,
    mockPalette,
    mockVariantOf,
    type MockVariant,
} from './TemplateMock';

// Layout effect isomorfik: di server useEffect (tidak pernah berjalan saat
// SSR), di klien useLayoutEffect agar tinggi wrapper terpasang sebelum cat.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

type Gsap = typeof import('gsap').default;

/**
 * Pasang tinggi wrapper; bila wrapper sudah masuk viewport (atasnya di atas
 * dasar viewport) dan tingginya berubah, geser scroll sebesar delta yang
 * sama dalam commit yang sama: posisi layout konten di bawah wrapper naik
 * +delta sementara offset scroll naik +delta, sehingga posisi viewport-nya
 * tidak berubah dan tidak ada layout-shift. Elemen di dalam wrapper hanya
 * bergerak karena scroll (dikecualikan dari CLS). Wrapper yang masih
 * sepenuhnya di bawah lipatan tidak dikompensasi — perubahan tinggi di sana
 * tidak menggeser apa pun yang terlihat. Scroll harus 'instant' agar
 * scroll-behavior: smooth global tidak menganimasikan kompensasi.
 * overflow-anchor: none pada wrapper (di JSX) mencegah scroll anchoring
 * browser mengompensasi ganda.
 */
function setWrapHeight(wrap: HTMLDivElement, newHeight: number, oldHeight: number) {
    const wrapTop = wrap.getBoundingClientRect().top;
    wrap.style.height = `${newHeight}px`;
    const delta = newHeight - oldHeight;
    if (delta !== 0 && wrapTop < window.innerHeight) {
        window.scrollBy({ top: delta, behavior: 'instant' });
    }
}

type LayerDef = {
    id: string;
    label: string;
    description: string;
    side: 'left' | 'right';
};

const LAYERS: LayerDef[] = [
    { id: 'header', label: 'Header & Menu', description: 'Logo dan navigasi utama', side: 'left' },
    { id: 'hero', label: 'Hero', description: 'Judul besar dan ajakan bertindak', side: 'right' },
    { id: 'layanan', label: 'Menu & Layanan', description: 'Menu andalan dan cara memesan', side: 'left' },
    { id: 'galeri', label: 'Galeri', description: 'Foto produk dan kegiatan', side: 'right' },
    { id: 'testimoni', label: 'Testimoni', description: 'Ulasan pelanggan asli', side: 'left' },
    { id: 'whatsapp', label: 'Tombol WhatsApp', description: 'Chat langsung dengan pelanggan', side: 'right' },
    { id: 'footer', label: 'Footer', description: 'Kontak dan info penutup', side: 'left' },
];

/**
 * Layer contents speak the active template's design language — the
 * same three languages TemplateMock renders (shared palette + demo
 * data imported from TemplateMock, single source): Corporate layers
 * are bordered cards and a stats strip, Minimalist layers are ruled
 * index rows and pull-quotes on ink, Creative layers are poster
 * type, offset blocks and a collage. Layer heights stay close across
 * variants so the pinned frame barely moves on a template switch.
 * Tiles are fixed light surfaces in both landing themes (the same
 * mock-as-picture language as TemplateMock): palette inks are derived
 * for light grounds, so theme surface tokens must never ground them.
 */
function Stars() {
    return (
        <span className="flex gap-0.5" style={{ color: '#B45309' }} aria-hidden="true">
            {[0, 1, 2, 3, 4].map((star) => (
                <Icon key={star} icon={StarIcon} size="sm" color="inherit" />
            ))}
        </span>
    );
}

/** Fixed light ground per design language (mock-as-picture). */
function variantGround(variant: MockVariant): string {
    if (variant === 'minimalist') {
        return BONE;
    }
    if (variant === 'creative') {
        return CREAM;
    }
    return PAPER;
}

function LayerContent({ id, template, demo }: { id: string; template?: BndTemplate; demo: BndDemoContent }) {
    const variant: MockVariant = template ? mockVariantOf(template) : 'corporate';
    const palette = mockPalette(
        template ?? ({ default_primary_color: '#1877F2', default_secondary_color: '#0082FB' } as BndTemplate),
    );
    switch (id) {
        case 'header':
            if (variant === 'minimalist') {
                return (
                    <HStack gap={3} vAlign="center" hAlign="between" paddingInline={4} paddingBlock={3}>
                        <span className="flex min-w-0 items-baseline gap-1.5">
                            <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 translate-y-px rounded-full"
                                style={{ backgroundColor: palette.primaryDark }}
                            />
                            <span className="min-w-0 truncate text-[13px] font-semibold" style={{ color: INK }}>
                                {demo.company_name}
                            </span>
                        </span>
                        <span className="bnd-exploded-nav text-[12px]" style={{ color: GREY }}>
                            Menu — Galeri — Kontak
                        </span>
                    </HStack>
                );
            }
            if (variant === 'creative') {
                return (
                    <HStack gap={3} vAlign="center" hAlign="between" paddingInline={4} paddingBlock={3}>
                        <span
                            className="bnd-color-morph flex max-w-full items-center gap-1.5 overflow-hidden rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
                            style={{ backgroundColor: palette.secondaryDark }}
                        >
                            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                            <span className="whitespace-nowrap">{demo.company_name}</span>
                        </span>
                        <span className="bnd-exploded-nav text-[12px]" style={{ color: GREY }}>
                            Menu · Galeri · Kontak
                        </span>
                    </HStack>
                );
            }
            return (
                <HStack gap={3} vAlign="center" hAlign="between" paddingInline={4} paddingBlock={3}>
                    <HStack gap={2} vAlign="center" className="min-w-0">
                        <span
                            className="bnd-color-morph flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[12px] font-bold text-white"
                            style={{ backgroundColor: palette.primaryDark }}
                        >
                            {demoInitial(demo)}
                        </span>
                        <span className="truncate text-[13px] font-bold" style={{ color: INK }}>
                            {demo.company_name}
                        </span>
                    </HStack>
                    <span className="bnd-exploded-nav text-[12px]" style={{ color: GREY }}>
                        Beranda · Menu · Galeri · Kontak
                    </span>
                </HStack>
            );
        case 'hero':
            if (variant === 'minimalist') {
                return (
                    <VStack gap={1} padding={4}>
                        <span
                            className="block text-[10px] font-bold uppercase"
                            style={{ color: palette.primaryDark, letterSpacing: '0.14em' }}
                        >
                            {demo.eyebrow}
                        </span>
                        <span
                            className="block font-bold"
                            style={{ fontSize: 20, lineHeight: 1.08, letterSpacing: '-0.02em', color: INK }}
                        >
                            {demo.headline}
                        </span>
                        <span
                            className="mt-1 w-fit text-[12px] font-semibold"
                            style={{ borderBottom: `2px solid ${palette.primaryDark}`, color: INK }}
                        >
                            {demo.cta_label ?? 'Lihat Menu'} →
                        </span>
                    </VStack>
                );
            }
            if (variant === 'creative') {
                return (
                    <VStack
                        gap={1}
                        padding={4}
                        className="bnd-color-morph"
                        style={{ backgroundColor: palette.primaryDeep }}
                    >
                        <span
                            className="block font-extrabold uppercase text-white"
                            style={{ fontSize: 21, lineHeight: 1.0, overflowWrap: 'break-word' }}
                        >
                            {accentHeadline(demo.headline).lead}{' '}
                            <span style={{ color: palette.accentOnDeep }}>{accentHeadline(demo.headline).accent}</span>
                        </span>
                        <span
                            className="bnd-color-morph mt-1 flex h-7 w-fit items-center rounded-full bg-white px-3 text-[11px] font-bold"
                            style={{ color: palette.primaryDeep }}
                        >
                            {demo.cta_label ?? 'Lihat Menu'}
                        </span>
                    </VStack>
                );
            }
            return (
                <VStack gap={1} padding={4} className="bnd-color-morph" style={{ backgroundColor: palette.tint }}>
                    <span
                        className="block text-[10px] font-bold uppercase"
                        style={{ color: palette.primaryDark, letterSpacing: '0.12em' }}
                    >
                        {demo.eyebrow}
                    </span>
                    <span className="block text-[16px] font-bold" style={{ color: INK }}>
                        {demo.headline}
                    </span>
                    <span
                        className={demo.cta_label ? 'line-clamp-2 text-[13px]' : 'block text-[13px]'}
                        style={{ color: GREY }}
                    >
                        {demo.subcopy}
                    </span>
                    <span
                        className="bnd-color-morph mt-1 flex h-7 w-fit items-center rounded-full px-3 text-[12px] font-semibold text-white"
                        style={{ backgroundColor: palette.primaryDark }}
                    >
                        {demo.cta_label ?? 'Lihat Menu'}
                    </span>
                </VStack>
            );
        case 'layanan':
            if (variant === 'minimalist') {
                return (
                    <VStack gap={0} paddingInline={4} paddingBlock={2}>
                        {demo.menu.slice(0, 3).map((item, index) => (
                            <HStack
                                key={item.title}
                                gap={3}
                                vAlign="center"
                                paddingBlock={1.5}
                                style={index > 0 ? { borderTop: `1px solid ${HAIRLINE}` } : undefined}
                            >
                                <span
                                    className="bnd-color-morph text-[11px] font-bold tabular-nums"
                                    style={{ color: palette.primaryDark }}
                                >
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <span className="text-[13px] font-semibold" style={{ color: INK }}>
                                    {item.title}
                                </span>
                                <span
                                    className="ml-auto text-[12px] font-semibold tabular-nums"
                                    style={{ color: palette.primaryDark }}
                                >
                                    {item.price}
                                </span>
                            </HStack>
                        ))}
                    </VStack>
                );
            }
            if (variant === 'creative') {
                return (
                    <VStack gap={1.5} padding={3}>
                        {demo.menu.slice(0, 3).map((item, index) => (
                            <HStack
                                key={item.title}
                                gap={2}
                                vAlign="center"
                                style={{ marginLeft: `${[0, 14, 5][index]}%` }}
                            >
                                <span
                                    className="bnd-color-morph text-[16px] font-extrabold tabular-nums"
                                    style={{ color: palette.primaryDark }}
                                >
                                    {String(index + 1).padStart(2, '0')}
                                </span>
                                <span className="text-[13px] font-bold uppercase" style={{ color: INK }}>
                                    {item.title} · {item.price}
                                </span>
                            </HStack>
                        ))}
                    </VStack>
                );
            }
            return (
                <VStack gap={2} padding={3}>
                    <HStack gap={2} className="bnd-exploded-corp-cards">
                        {demo.menu.slice(0, 3).map((item, index) => {
                            const MenuIcon = MOCK_MENU_ICONS[index % MOCK_MENU_ICONS.length];
                            return (
                                <VStack
                                    key={item.title}
                                    gap={1}
                                    padding={2}
                                    className="flex-1 rounded-lg"
                                    style={{ border: `1px solid ${HAIRLINE}` }}
                                >
                                    <span
                                        className="bnd-color-morph flex h-5 w-5 items-center justify-center rounded"
                                        style={{ backgroundColor: palette.primaryDark }}
                                    >
                                        <MenuIcon className="h-3 w-3 text-white" aria-hidden="true" />
                                    </span>
                                    <span className="block text-[13px] font-semibold" style={{ color: INK }}>
                                        {item.title}
                                    </span>
                                    <span
                                        className="block text-[11px] font-bold tabular-nums"
                                        style={{ color: palette.primaryDark }}
                                    >
                                        {item.price}
                                    </span>
                                </VStack>
                            );
                        })}
                    </HStack>
                    <HStack gap={2} hAlign="between" paddingInline={1}>
                        {demo.stats.map((stat) => (
                            <span
                                key={stat.label}
                                className="text-[11px] font-bold tabular-nums"
                                style={{ color: palette.primaryDark }}
                            >
                                {stat.value} {stat.label}
                            </span>
                        ))}
                    </HStack>
                </VStack>
            );
        case 'galeri': {
            // Jury13: galeri adalah potongan adegan jenis usaha yang
            // sama (crop viewBox berbeda), bukan blok warna/gradien.
            const scene = sceneKindOf(demo.scene);
            if (variant === 'minimalist') {
                // Cycle4: tiga pelat editorial (bukan satu pita
                // selebar kolom h-14 yang crop slice-nya nyaris
                // langit kosong) — crop berbeda dari adegan sama,
                // bahasa galeri yang sama dengan Corporate/Creative.
                return (
                    <VStack gap={1.5} padding={3}>
                        <HStack gap={2}>
                            {['15 70 370 137', '40 95 320 119', '90 60 280 104'].map((focus) => (
                                <span
                                    key={focus}
                                    className="block h-16 flex-1 overflow-hidden"
                                    style={{ border: `1px solid ${HAIRLINE}` }}
                                >
                                    <PreviewScene scene={scene} variant="minimalist" palette={palette} focus={focus} />
                                </span>
                            ))}
                        </HStack>
                        <span className="block text-[12px]" style={{ color: GREY }}>
                            {demo.catalog_label ? 'Galeri — foto usaha Anda' : 'Galeri — etalase lauk & dapur warung'}
                        </span>
                    </VStack>
                );
            }
            if (variant === 'creative') {
                return (
                    <HStack gap={2} padding={3} vAlign="start">
                        <span
                            className="block h-16 flex-[2] overflow-hidden rounded-lg"
                            style={{ transform: 'rotate(-1.5deg)', border: `2px solid ${PAPER}` }}
                        >
                            <PreviewScene scene={scene} variant="creative" palette={palette} />
                        </span>
                        <span
                            className="block h-12 flex-1 overflow-hidden rounded-lg"
                            style={{ transform: 'rotate(1.5deg)', border: `2px solid ${PAPER}` }}
                        >
                            <PreviewScene scene={scene} variant="creative" palette={palette} focus="110 60 220 165" />
                        </span>
                        <span
                            className="block h-14 flex-1 overflow-hidden rounded-lg"
                            style={{ border: `2px solid ${PAPER}` }}
                        >
                            <PreviewScene scene={scene} variant="creative" palette={palette} focus="20 90 200 150" />
                        </span>
                    </HStack>
                );
            }
            return (
                <HStack gap={2} padding={3}>
                    {['0 0 400 300', '110 60 220 165', '20 90 200 150', '180 40 220 165'].map((focus) => (
                        <span key={focus} className="h-14 flex-1 overflow-hidden rounded-lg">
                            <PreviewScene scene={scene} variant="corporate" palette={palette} focus={focus} />
                        </span>
                    ))}
                </HStack>
            );
        }
        case 'testimoni':
            if (variant === 'minimalist') {
                return (
                    <VStack
                        gap={1}
                        paddingInline={4}
                        paddingBlock={3}
                        className="bnd-color-morph"
                        style={{ backgroundColor: palette.primaryDeep }}
                    >
                        <span className="block text-[10px] tabular-nums text-white">01 / 03</span>
                        <span className="block text-[14px] font-semibold text-white">“{demo.testimonial.quote}”</span>
                        <span className="block text-[11px] text-white">
                            — {demo.testimonial.name}, {demo.city}
                        </span>
                    </VStack>
                );
            }
            if (variant === 'creative') {
                return (
                    <VStack gap={1} paddingInline={4} paddingBlock={3}>
                        <span
                            className="flex items-center gap-2 text-[11px] font-extrabold uppercase"
                            style={{ color: palette.primaryDark, letterSpacing: '0.1em' }}
                        >
                            Kata Mereka
                            <span
                                aria-hidden="true"
                                className="h-[3px] flex-1 rounded-full"
                                style={{ backgroundColor: palette.secondary }}
                            />
                        </span>
                        <span className="block text-[15px] font-bold" style={{ lineHeight: 1.25, color: INK }}>
                            “{demo.testimonial.quote}”
                        </span>
                        <HStack gap={1} vAlign="center">
                            <Stars />
                            <span className="text-[12px]" style={{ color: GREY }}>
                                — {demo.testimonial.name}
                            </span>
                        </HStack>
                    </VStack>
                );
            }
            return (
                <VStack gap={1} paddingInline={4} paddingBlock={3}>
                    <Stars />
                    <span className="block text-[13px]" style={{ color: GREY }}>
                        “{demo.testimonial.quote}” — {demo.testimonial.name}
                    </span>
                </VStack>
            );
        case 'whatsapp':
            return (
                <HStack gap={2} vAlign="center" hAlign="center" paddingBlock={3}>
                    <span
                        className="flex h-8 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white"
                        style={{ backgroundColor: '#0E7A3F' }}
                    >
                        <Icon icon={ChatBubbleLeftRightIcon} size="sm" color="inherit" />
                        {demo.wa_label ?? 'Chat WhatsApp'}
                    </span>
                </HStack>
            );
        case 'footer':
            if (variant === 'creative') {
                return (
                    <VStack
                        gap={0.5}
                        paddingInline={4}
                        paddingBlock={3}
                        className="bnd-color-morph"
                        style={{ backgroundColor: palette.primaryDeep }}
                    >
                        <span
                            className="line-clamp-2 font-extrabold uppercase text-white"
                            style={{ fontSize: 18, lineHeight: 1.05 }}
                        >
                            {demo.company_name}
                        </span>
                        <span className="block text-[11px] text-white">
                            {demo.address} · {demo.hours}
                        </span>
                    </VStack>
                );
            }
            if (variant === 'minimalist') {
                return (
                    <VStack gap={0.5} paddingInline={4} paddingBlock={3}>
                        <span className="block text-[13px] font-semibold" style={{ color: INK }}>
                            {demo.headline}.
                        </span>
                        <span className="block truncate text-[12px]" style={{ color: GREY }}>
                            © {demo.company_name} · {demo.address}
                        </span>
                    </VStack>
                );
            }
            return (
                <HStack
                    gap={2}
                    vAlign="center"
                    hAlign="between"
                    paddingInline={4}
                    paddingBlock={3}
                    style={{ backgroundColor: CHROME_BG }}
                >
                    <span className="min-w-0 truncate text-[12px]" style={{ color: GREY }}>
                        © {demo.company_name}
                    </span>
                    <span className="min-w-0 text-right text-[12px]" style={{ color: GREY }}>
                        {demo.address} · {demo.hours}
                    </span>
                </HStack>
            );
        default:
            return null;
    }
}

/**
 * Exploded View: mockup website terpisah menjadi lapisan-lapisan berlabel
 * saat scroll (ScrollTrigger scrub + pin), lalu menyatu kembali. Di
 * ponsel jarak sebar lebih kecil dan label menempel di tepi lapisan.
 * prefers-reduced-motion: mockup menyatu + daftar label statis di bawah.
 */
export default function ExplodedView({ template, demo: demoProp }: { template?: BndTemplate; demo?: BndDemoContent }) {
    const demo = demoOrFallback(demoProp);
    const primary = template?.default_primary_color ?? '#1877F2';
    const variant: MockVariant = template ? mockVariantOf(template) : 'corporate';
    // Mulai false agar render pertama klien identik dengan HTML server (SSR);
    // flip ke mode animasi hanya terjadi di effect sesudah mount, dan waktu
    // flip dipilih agar tinggi dokumen berubah tepat sekali, jauh dari
    // viewport: gerbang IntersectionObserver saja tidak cukup — callback IO
    // + commit React bisa tertinggal satu langkah gulir pada perangkat
    // lambat, sehingga flip mendarat saat section berikut sudah terlihat
    // dan menggesernya (CLS 0,547 terukur di produksi, SECTION#template
    // terdorong keluar viewport).
    const [animated, setAnimated] = useState(false);
    // Tinggi wrapper sebelum flip (daftar statis masih di DOM). Layout
    // effect tinggi berjalan sesudah daftar statis terhapus, jadi
    // offsetHeight di sana sudah tidak mencerminkan tinggi frame terakhir
    // yang tercat — delta kompensasi harus dihitung dari tinggi pra-flip
    // ini, bukan dari tinggi sesudah mutasi DOM.
    const preFlipHeightRef = useRef<number | null>(null);
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const pinRef = useRef<HTMLDivElement | null>(null);
    const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
    const labelRefs = useRef<(HTMLDivElement | null)[]>([]);

    // Keputusan flip di layout effect mount: setState di sini dirender ulang
    // sinkron sebelum cat, dan layout effect tinggi di bawah memasang
    // tinggi wrapper dalam commit yang sama.
    useIsomorphicLayoutEffect(() => {
        if (animated || prefersReducedMotion()) {
            return;
        }
        const wrap = wrapRef.current;
        if (!wrap || typeof IntersectionObserver === 'undefined') {
            if (wrap) {
                preFlipHeightRef.current = wrap.getBoundingClientRect().height;
            }
            setAnimated(true);
            return;
        }
        // Alur normal muat-di-atas: section masih >600px di bawah dasar
        // viewport, jadi flip sekarang juga — perubahan tinggi dokumen
        // terjadi ribuan px di bawah lipatan dan tidak menggeser apa pun
        // yang terlihat, secepat apa pun pengunjung menggulir sesudahnya.
        if (wrap.getBoundingClientRect().top > window.innerHeight + 600) {
            preFlipHeightRef.current = wrap.getBoundingClientRect().height;
            setAnimated(true);
            return;
        }
        // Section sudah dekat/di dalam viewport saat mount (lompatan
        // anchor, pemulihan scroll): tetap gerbang IO 600px, tetapi flip
        // sinkron via flushSync agar daftar statis hilang dan tinggi
        // wrapper mendarat sebelum cat berikutnya, bukan tertinggal
        // satu frame di belakang guliran.
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    io.disconnect();
                    preFlipHeightRef.current = wrap.getBoundingClientRect().height;
                    flushSync(() => setAnimated(true));
                }
            },
            { rootMargin: '600px 0px' },
        );
        io.observe(wrap);
        return () => io.disconnect();
    }, [animated]);

    // Tinggi wrapper dipasang sinkron dalam layout effect — sesudah daftar
    // statis terhapus dari DOM, sebelum cat — dengan rumus yang sama seperti
    // spacer manual GSAP di bawah (tinggi pin + 130vh), sehingga flip tidak
    // menghasilkan cat antara dengan geometri salah. Dihitung ulang saat
    // resize dan setelah font termuat (tinggi pin bisa berubah). Setiap
    // perubahan tinggi dikompensasi scroll bila wrapper sudah masuk
    // viewport (lihat setWrapHeight): flip saat mount dengan section
    // template sudah terlihat (anchor dalam, pemulihan scroll) tidak lagi
    // menggeser konten yang terlihat. Aplikasi pertama sesudah flip memakai
    // tinggi pra-flip yang dicatat sebelum setAnimated; hitung ulang
    // berikutnya memakai tinggi wrapper saat itu.
    useIsomorphicLayoutEffect(() => {
        if (!animated) {
            return;
        }
        const wrap = wrapRef.current;
        const pin = pinRef.current;
        if (!wrap || !pin) {
            return;
        }
        const apply = () => {
            const oldHeight = preFlipHeightRef.current ?? wrap.getBoundingClientRect().height;
            preFlipHeightRef.current = null;
            setWrapHeight(wrap, pin.offsetHeight + window.innerHeight * 1.3, oldHeight);
        };
        apply();
        let raf = 0;
        const onResize = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(apply);
        };
        window.addEventListener('resize', onResize);
        document.fonts?.ready.then(apply).catch(() => undefined);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', onResize);
        };
        // template?.slug: layer contents change height per design
        // language, so the wrapper height re-applies (with the same
        // scroll compensation) on a template switch.
    }, [animated, template?.slug]);

    useEffect(() => {
        const pinEl = pinRef.current;
        if (!animated || !pinEl) {
            return;
        }
        let cancelled = false;
        let mm: ReturnType<Gsap['matchMedia']> | undefined;
        // GSAP dimuat malas (gerbang idle bersama di lib/motion) agar
        // tidak menahan cat pertama halaman.
        loadScrollTrigger()
            .then((loaded) => {
                if (cancelled || !loaded) {
                    return;
                }
                const g = loaded.gsap;
                const stModule = { ScrollTrigger: loaded.ScrollTrigger };
                const layers = layerRefs.current.filter((el): el is HTMLDivElement => el !== null);
                const labels = labelRefs.current.filter((el): el is HTMLDivElement => el !== null);
                const center = (layers.length - 1) / 2;

                mm = g.matchMedia();
                mm.add(
                    {
                        isDesktop: '(min-width: 1024px)',
                        isMobile: '(max-width: 1023px)',
                    },
                    (context) => {
                        const spread = context.conditions?.isDesktop ? 30 : 15;
                        const labelShift = context.conditions?.isDesktop ? 24 : 10;

                        // Spacer manual: pin spacer bawaan GSAP tidak menambah
                        // jarak pin di dalam flex container (terukur 625px tanpa
                        // pin distance), sehingga frame menimpa section berikut.
                        // Wrapper diberi tinggi elemen + 130vh secara eksplisit.
                        // Nilai yang sama sudah dipasang sinkron oleh layout effect
                        // saat flip; penetapan ulang di sini menyegarkannya dengan
                        // tinggi pin terkini (idempoten bila tidak berubah).
                        const wrap = wrapRef.current;
                        if (wrap) {
                            setWrapHeight(
                                wrap,
                                pinEl.offsetHeight + window.innerHeight * 1.3,
                                wrap.getBoundingClientRect().height,
                            );
                        }

                        // Opacity only — never autoAlpha: visibility:hidden
                        // would drop the labels (this section's only
                        // screen-reader content) from the accessibility
                        // tree except mid-scrub.
                        g.set(labels, { opacity: 0 });
                        const tl = g.timeline({
                            defaults: { ease: 'power2.inOut' },
                            scrollTrigger: {
                                trigger: pinEl,
                                start: 'top 12%',
                                end: '+=130%',
                                scrub: 0.6,
                                pin: true,
                                // Ancestor halaman punya transform (transisi/reveal),
                                // pin fixed akan tumpang tindih; transform aman.
                                pinType: 'transform',
                                // Jarak pin disediakan spacer manual di wrapper.
                                pinSpacing: false,
                                anticipatePin: 1,
                            },
                        });

                        // Fase 1: lapisan menyebar + label muncul.
                        layers.forEach((layer, index) => {
                            tl.to(layer, { y: (index - center) * spread, borderRadius: 14, duration: 0.45 }, 0);
                        });
                        labels.forEach((label, index) => {
                            const fromX = LAYERS[index]?.side === 'left' ? -labelShift : labelShift;
                            tl.fromTo(
                                label,
                                { opacity: 0, x: fromX },
                                { opacity: 1, x: 0, duration: 0.25 },
                                0.08 + index * 0.03,
                            );
                        });
                        // Fase 2: jeda terbaca.
                        tl.to({}, { duration: 0.18 });
                        // Fase 3: label hilang, lapisan menyatu kembali.
                        tl.to(labels, { opacity: 0, duration: 0.15 });
                        tl.to(layers, { y: 0, borderRadius: 0, duration: 0.4 }, '<0.05');
                    },
                );
                // Layout bisa berubah setelah font/gambar termuat; ukur ulang pin.
                if (typeof document !== 'undefined' && document.fonts) {
                    document.fonts.ready.then(() => stModule.ScrollTrigger.refresh()).catch(() => undefined);
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
            if (wrapRef.current) {
                wrapRef.current.style.height = '';
            }
            mm?.revert();
        };
    }, [animated]);

    return (
        <div ref={wrapRef} data-testid="exploded-wrap" className="relative [overflow-anchor:none]">
            <div
                ref={pinRef}
                data-testid="exploded-view"
                data-template={template?.slug ?? ''}
                data-exploded-variant={variant}
                className="mx-auto w-full max-w-5xl"
            >
                <div className="relative mx-auto w-full max-w-[560px]">
                    {/* Bingkai browser — tanpa overflow-hidden agar lapisan yang
                    menyebar tidak terpotong bingkai. */}
                    <VStack
                        gap={0}
                        className="rounded-2xl shadow-(--shadow-med)"
                        style={{ backgroundColor: PAPER, border: `1px solid ${HAIRLINE}` }}
                    >
                        {/* Chrome browser mockup murni visual: label lapisan
                            di bawah yang menyampaikan makna ke teknologi bantu. */}
                        <HStack
                            gap={2}
                            vAlign="center"
                            padding={3}
                            className="rounded-t-2xl"
                            style={{ backgroundColor: CHROME_BG, borderBottom: `1px solid ${HAIRLINE}` }}
                            aria-hidden="true"
                        >
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C9C4B8' }} />
                            <span
                                className="ml-2 flex h-5 min-w-0 flex-1 items-center overflow-hidden text-ellipsis whitespace-nowrap rounded-md px-2 text-[12px]"
                                style={{ backgroundColor: PAPER, color: GREY }}
                            >
                                {demo.domain}
                            </span>
                        </HStack>
                        <div className="relative">
                            {LAYERS.map((layer, index) => (
                                <div
                                    key={layer.id}
                                    ref={(el) => {
                                        layerRefs.current[index] = el;
                                    }}
                                    data-testid={`exploded-layer-${layer.id}`}
                                    className="relative -mt-px border shadow-(--shadow-low) first:mt-0 last:rounded-b-2xl"
                                    style={{
                                        backgroundColor: variantGround(variant),
                                        color: INK,
                                        borderColor: HAIRLINE,
                                    }}
                                >
                                    {/* Isi lapisan adalah mockup visual;
                                        label lapisan di sampingnya yang
                                        menyampaikan makna ke teknologi
                                        bantu (REG-A11Y-1 F6). */}
                                    <div aria-hidden="true">
                                        <LayerContent id={layer.id} template={template} demo={demo} />
                                    </div>
                                    {animated && (
                                        <div
                                            ref={(el) => {
                                                labelRefs.current[index] = el;
                                            }}
                                            data-testid={`exploded-label-${layer.id}`}
                                            className={
                                                layer.side === 'left'
                                                    ? 'pointer-events-none absolute right-1.5 top-1.5 z-10 xl:-left-56 xl:right-auto xl:top-1/2 xl:w-48 xl:-translate-y-1/2'
                                                    : 'pointer-events-none absolute right-1.5 top-1.5 z-10 xl:-right-56 xl:top-1/2 xl:w-48 xl:-translate-y-1/2'
                                            }
                                        >
                                            {/* Garis penunjuk ke lapisan (desktop lebar) */}
                                            <span
                                                aria-hidden="true"
                                                className={
                                                    layer.side === 'left'
                                                        ? 'absolute left-full top-1/2 hidden h-px w-8 bg-line-strong xl:block'
                                                        : 'absolute right-full top-1/2 hidden h-px w-8 bg-line-strong xl:block'
                                                }
                                            />
                                            <VStack
                                                gap={0.5}
                                                paddingInline={3}
                                                paddingBlock={2}
                                                className="rounded-xl bg-surface shadow-(--shadow-med) ring-1 ring-line"
                                            >
                                                <Text type="supporting" weight="bold" display="block">
                                                    {layer.label}
                                                </Text>
                                                <Text
                                                    type="supporting"
                                                    color="secondary"
                                                    display="block"
                                                    className="sr-only xl:not-sr-only xl:block"
                                                >
                                                    {layer.description}
                                                </Text>
                                            </VStack>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </VStack>
                </div>

                {!animated && (
                    <VStack gap={3} className="mx-auto mt-6 max-w-[560px]">
                        {LAYERS.map((layer) => (
                            <HStack key={layer.id} gap={3} vAlign="start">
                                <span
                                    aria-hidden="true"
                                    className="bnd-color-morph mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: primary }}
                                />
                                <VStack gap={0}>
                                    <Text type="body" weight="semibold" display="block">
                                        {layer.label}
                                    </Text>
                                    <Text type="supporting" color="secondary" display="block">
                                        {layer.description}
                                    </Text>
                                </VStack>
                            </HStack>
                        ))}
                    </VStack>
                )}
            </div>
        </div>
    );
}
