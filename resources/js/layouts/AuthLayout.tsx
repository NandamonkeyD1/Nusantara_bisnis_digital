import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { Link } from '@inertiajs/react';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
    ChatBubbleLeftRightIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    ShieldCheckIcon,
    SparklesIcon,
    SwatchIcon,
    TagIcon,
} from '@heroicons/react/24/outline';
import BrandLogo from '../components/BrandLogo';
import ThemeModeToggle from '../components/ThemeModeToggle';
import { floatLoop, kenBurns, useCssEntrance } from '../lib/css-motion';

export type BrandingPoint = {
    title: string;
    description: string;
};

type AuthLayoutProps = {
    title: string;
    subtitle?: string;
    brandingTitle?: string;
    brandingSubtitle?: string;
    brandingPoints?: BrandingPoint[];
    children: ReactNode;
};

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

const POINT_ICONS: IconComponent[] = [
    SwatchIcon,
    PencilSquareIcon,
    MagnifyingGlassIcon,
    ChatBubbleLeftRightIcon,
    ShieldCheckIcon,
];

// Varian w480/w800 dari pipeline gambar tenant (sudah ter-generate
// di storage), bukan original 1600px: tampil ~173px (strip mobile)
// s.d. ~238px (kolase desktop), jadi w480 cukup sampai DPR2 dan
// w800 hanya untuk DPR3 desktop. Original 267+382KB adalah LCP
// login (median 3004ms via relay, diagnosis perf 15 Des 2026);
// w480 = 46+58KB.
const COLLAGE_PHOTOS = [
    {
        src: '/storage/umkm-photos/warung-makan-bu-siti/cover-w480.jpg',
        srcSet: '/storage/umkm-photos/warung-makan-bu-siti/cover-w480.jpg 480w, /storage/umkm-photos/warung-makan-bu-siti/cover-w800.jpg 800w',
        alt: 'Warung Makan Bu Siti',
        caption: 'Warung Makan Bu Siti',
    },
    {
        src: '/storage/umkm-photos/batik-salatiga-indah/cover-w480.jpg',
        srcSet: '/storage/umkm-photos/batik-salatiga-indah/cover-w480.jpg 480w, /storage/umkm-photos/batik-salatiga-indah/cover-w800.jpg 800w',
        alt: 'Batik Salatiga Indah',
        caption: 'Batik Salatiga Indah',
    },
];

/**
 * Auth shell BND: split dua kolom di desktop (panel brand biru dengan
 * kolase foto UMKM + chip melayang, kartu form putih), header brand
 * ringkas di mobile. Status/flash ditangani FlashToasts global.
 */
export default function AuthLayout({
    title,
    subtitle,
    brandingTitle,
    brandingSubtitle,
    brandingPoints,
    children,
}: AuthLayoutProps) {
    const entranceRef = useCssEntrance<HTMLDivElement>();
    const photoEls = useRef<(HTMLElement | null)[]>([]);
    const chipEls = useRef<(HTMLElement | null)[]>([]);
    const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

    useEffect(() => {
        const cleanups: (() => void)[] = [];
        photoEls.current.forEach((el, index) => {
            if (el) {
                cleanups.push(kenBurns(el, 12 + index * 3));
            }
        });
        chipEls.current.forEach((el, index) => {
            if (el) {
                cleanups.push(floatLoop(el, 5 + index * 2, 3 + index * 0.7));
            }
        });
        return () => cleanups.forEach((cleanup) => cleanup());
    }, []);

    const markPhotoFailed = (src: string) => setFailedPhotos((current) => ({ ...current, [src]: true }));

    const formCard = (
        <span data-enter className="block w-full">
            <Card padding={6} elevation="med" width="100%">
                <VStack gap={5}>
                    <span data-enter className="block w-full">
                        <VStack gap={2} hAlign="center">
                            {!brandingTitle && (
                                <Link href="/">
                                    <BrandLogo />
                                    <span className="sr-only">— Beranda</span>
                                </Link>
                            )}
                            {/* Judul form adalah h1 halaman auth
                                (REG-A11Y-1 F5): branding bukan heading. */}
                            <Heading level={1}>{title}</Heading>
                            {subtitle && (
                                <Text type="body" color="secondary">
                                    {subtitle}
                                </Text>
                            )}
                        </VStack>
                    </span>

                    {children}
                </VStack>
            </Card>
        </span>
    );

    const brandPanel = (
        <span data-enter className="hidden h-full lg:block">
            <VStack
                padding={8}
                height="100%"
                className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-hero via-hero-mid to-dawn-strong text-on-hero"
            >
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-dawn/30 blur-3xl"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
                />
                <VStack gap={6} vAlign="between" height="100%" className="relative">
                    <VStack gap={5}>
                        <Link href="/">
                            <BrandLogo size="lg" tone="hero" />
                            <span className="sr-only">— Beranda</span>
                        </Link>
                        <Text type="display-3" weight="semibold" display="block" className="text-balance text-on-hero">
                            {brandingTitle}
                        </Text>
                        {brandingSubtitle && (
                            <Text type="large" color="inherit" className="text-on-hero-2" display="block">
                                {brandingSubtitle}
                            </Text>
                        )}
                        {brandingPoints && (
                            <VStack gap={4} paddingBlockStart={2}>
                                {brandingPoints.map((point, index) => {
                                    const PointIcon = POINT_ICONS[index % POINT_ICONS.length];
                                    return (
                                        <span key={point.title} data-enter className="block w-full">
                                            <HStack gap={3} vAlign="start">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                                                    <PointIcon className="h-5 w-5 text-on-hero" aria-hidden="true" />
                                                </span>
                                                <VStack gap={0}>
                                                    <Text
                                                        type="body"
                                                        weight="semibold"
                                                        color="inherit"
                                                        className="text-on-hero"
                                                    >
                                                        {point.title}
                                                    </Text>
                                                    <Text
                                                        type="body"
                                                        color="inherit"
                                                        className="text-on-hero-2"
                                                        display="block"
                                                    >
                                                        {point.description}
                                                    </Text>
                                                </VStack>
                                            </HStack>
                                        </span>
                                    );
                                })}
                            </VStack>
                        )}
                    </VStack>

                    <span data-enter className="relative block pb-3">
                        <Grid columns={2} gap={3}>
                            {COLLAGE_PHOTOS.map((photo, index) => (
                                <span
                                    key={photo.src}
                                    data-enter
                                    className={`relative block aspect-4/3 overflow-hidden rounded-2xl bg-gradient-to-br from-hero-mid to-dawn ring-1 ring-white/20 ${index === 1 ? 'translate-y-3' : ''}`}
                                >
                                    {!failedPhotos[photo.src] && (
                                        <img
                                            ref={(el) => {
                                                photoEls.current[index] = el;
                                            }}
                                            src={photo.src}
                                            srcSet={photo.srcSet}
                                            sizes="(min-width: 1024px) 240px, 45vw"
                                            alt={photo.alt}
                                            decoding="async"
                                            className="absolute inset-0 h-full w-full object-cover"
                                            onError={() => markPhotoFailed(photo.src)}
                                        />
                                    )}
                                    <span className="absolute bottom-2 left-2 rounded-full bg-hero/60 px-2 py-0.5 backdrop-blur-sm">
                                        <Text
                                            type="supporting"
                                            weight="semibold"
                                            color="inherit"
                                            className="text-on-hero"
                                        >
                                            {photo.caption}
                                        </Text>
                                    </span>
                                </span>
                            ))}
                        </Grid>
                        <span data-enter className="absolute -top-2 right-3 z-10 block">
                            <span
                                ref={(el) => {
                                    chipEls.current[0] = el;
                                }}
                                className="block"
                            >
                                <HStack
                                    gap={1.5}
                                    vAlign="center"
                                    paddingInline={3}
                                    paddingBlock={1.5}
                                    className="rounded-full bg-card text-ink ring-1 ring-line"
                                >
                                    <SparklesIcon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                                    <Text type="supporting" weight="semibold">
                                        Uji Coba Gratis 7 Hari
                                    </Text>
                                </HStack>
                            </span>
                        </span>
                        <span data-enter className="absolute -bottom-1 left-3 z-10 block">
                            <span
                                ref={(el) => {
                                    chipEls.current[1] = el;
                                }}
                                className="block"
                            >
                                <HStack
                                    gap={1.5}
                                    vAlign="center"
                                    paddingInline={3}
                                    paddingBlock={1.5}
                                    className="rounded-full bg-card text-ink ring-1 ring-line"
                                >
                                    <TagIcon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                                    <Text type="supporting" weight="semibold">
                                        Mulai Rp59.000/bulan
                                    </Text>
                                </HStack>
                            </span>
                        </span>
                    </span>
                </VStack>
            </VStack>
        </span>
    );

    const mobileHeader = (
        <span data-enter className="block w-full lg:hidden">
            <VStack gap={3}>
                <Link href="/" className="bnd-touch-link">
                    {/* Compact: wordmark sembunyi di bawah 560px agar tidak
                        tertutup toggle tema absolut di kanan atas. */}
                    <BrandLogo compact />
                    <span className="sr-only">— Beranda</span>
                </Link>
                <Text type="large" weight="semibold" display="block" className="text-balance">
                    {brandingTitle}
                </Text>
                {/* Kolase mini dua foto UMKM + chip melayang, meniru panel
                    brand desktop dalam skala ponsel. */}
                <span className="relative block">
                    <Grid columns={2} gap={3}>
                        {COLLAGE_PHOTOS.map((photo, index) => (
                            <span
                                key={photo.src}
                                className={`relative block aspect-4/3 overflow-hidden rounded-2xl bg-gradient-to-br from-hero-mid to-dawn ring-1 ring-line ${index === 1 ? 'translate-y-2' : ''}`}
                            >
                                {!failedPhotos[photo.src] && (
                                    <img
                                        ref={(el) => {
                                            photoEls.current[3 + index] = el;
                                        }}
                                        src={photo.src}
                                        srcSet={photo.srcSet}
                                        sizes="(min-width: 1024px) 240px, 45vw"
                                        alt={photo.alt}
                                        decoding="async"
                                        className="absolute inset-0 h-full w-full object-cover"
                                        onError={() => markPhotoFailed(photo.src)}
                                    />
                                )}
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-hero/50 to-transparent"
                                />
                                {/* Caption nama disembunyikan di ponsel:
                                    chip melayang menutupinya. */}
                                <span className="absolute bottom-2 left-2 hidden rounded-full bg-hero/60 px-2 py-0.5 backdrop-blur-sm sm:inline-block">
                                    <Text type="supporting" weight="semibold" color="inherit" className="text-on-hero">
                                        {photo.caption}
                                    </Text>
                                </span>
                            </span>
                        ))}
                    </Grid>
                    <span
                        ref={(el) => {
                            chipEls.current[2] = el;
                        }}
                        className="absolute -top-2 right-2 z-10 block"
                    >
                        <HStack
                            gap={1.5}
                            vAlign="center"
                            paddingInline={3}
                            paddingBlock={1.5}
                            className="rounded-full bg-card shadow-(--shadow-med) ring-1 ring-line"
                        >
                            <SparklesIcon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                            <Text type="supporting" weight="semibold">
                                Uji Coba Gratis 7 Hari
                            </Text>
                        </HStack>
                    </span>
                    <span
                        ref={(el) => {
                            chipEls.current[3] = el;
                        }}
                        className="absolute -bottom-2 left-2 z-10 block"
                    >
                        <HStack
                            gap={1.5}
                            vAlign="center"
                            paddingInline={3}
                            paddingBlock={1.5}
                            className="rounded-full bg-card shadow-(--shadow-med) ring-1 ring-line"
                        >
                            <TagIcon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                            <Text type="supporting" weight="semibold">
                                Mulai Rp59.000/bulan
                            </Text>
                        </HStack>
                    </span>
                </span>
                <HStack gap={2} wrap="wrap" paddingBlockStart={1}>
                    {[
                        { icon: SwatchIcon, label: 'Template siap pakai' },
                        { icon: PencilSquareIcon, label: 'Tanpa coding' },
                        { icon: ChatBubbleLeftRightIcon, label: 'Tombol WhatsApp' },
                    ].map((point) => (
                        <HStack
                            key={point.label}
                            gap={1.5}
                            vAlign="center"
                            paddingInline={3}
                            paddingBlock={1.5}
                            className="rounded-full bg-accent-soft"
                        >
                            <point.icon className="h-4 w-4 text-accent-text" aria-hidden="true" />
                            <Text type="supporting" weight="semibold">
                                {point.label}
                            </Text>
                        </HStack>
                    ))}
                </HStack>
            </VStack>
        </span>
    );

    return (
        <div ref={entranceRef} className="relative bg-body">
            <header>
                {/* Skip link + landmark main (REG-A11Y-1 F2/F5). */}
                <a
                    href="#konten"
                    className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-accent focus:px-5 focus:py-2.5 focus:font-semibold focus:text-on-accent focus:shadow-(--shadow-med)"
                >
                    Lewati ke konten
                </a>
                <HStack hAlign="end" padding={4} className="absolute right-0 top-0 z-10">
                    <ThemeModeToggle />
                </HStack>
            </header>
            <Center axis="both" minHeight="100dvh" padding={4}>
                <main id="konten" tabIndex={-1} className="w-full outline-none">
                    {brandingTitle ? (
                        <span className="mx-auto block w-full max-w-6xl">
                            <VStack gap={5}>
                                {mobileHeader}
                                <Grid columns={{ minWidth: 340, max: 2 }} gap={6} align="stretch">
                                    {brandPanel}
                                    {formCard}
                                </Grid>
                            </VStack>
                        </span>
                    ) : (
                        <span className="mx-auto block w-full max-w-md">{formCard}</span>
                    )}
                </main>
            </Center>
        </div>
    );
}
