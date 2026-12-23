import { Link } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Section } from '@astryxdesign/core/Section';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
    ArrowRightIcon,
    CheckCircleIcon,
    CheckIcon,
    CreditCardIcon,
    MinusIcon,
    ShieldCheckIcon,
    SparklesIcon,
} from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';

import AddonPriceList from '../../components/AddonPriceList';
import PriceTag from '../../components/PriceTag';
import SegmentedRadio from '../../components/SegmentedRadio';
import SectionHeading from '../../components/SectionHeading';
import PublicLayout from '../../layouts/PublicLayout';
import { useEntrance, useScrollReveal } from '../../lib/motion';
import type { BndAddon, BndPackage, BndTemplate } from '../../types';

type Props = {
    packages: BndPackage[];
    addons: BndAddon[];
    templates: BndTemplate[];
    wa_center_link: string | null;
};

type Period = '1' | '3' | '6' | '12';

const PERIOD_MONTHS: Record<Period, number> = { '1': 1, '3': 3, '6': 6, '12': 12 };

function formatRupiah(value: number): string {
    return `Rp${value.toLocaleString('id-ID')}`;
}

function priceForPeriod(pkg: BndPackage, period: Period): { amount: number; label: string } {
    switch (period) {
        case '3':
            return { amount: pkg.price_3m, label: pkg.price_3m_label };
        case '6':
            return { amount: pkg.price_6m, label: pkg.price_6m_label };
        case '12':
            return { amount: pkg.price_12m, label: pkg.price_12m_label };
        default:
            return { amount: pkg.price_1m, label: pkg.price_1m_label };
    }
}

function savingsPercent(pkg: BndPackage, period: Period): number {
    const months = PERIOD_MONTHS[period];
    if (months <= 1) {
        return 0;
    }
    const regular = pkg.price_1m * months;
    if (regular <= 0) {
        return 0;
    }
    const saving = Math.round(((regular - priceForPeriod(pkg, period).amount) / regular) * 100);
    return saving > 0 ? saving : 0;
}

const TEMPLATE_TIER_LABELS: Record<string, string> = {
    standard: 'Standar',
    business: 'Business',
    premium: 'Premium',
};

type ComparisonRow = {
    id: string;
    label: string;
    kind: 'quota' | 'flag' | 'tier';
    values: (string | boolean)[];
};

function buildComparisonRows(packages: BndPackage[]): ComparisonRow[] {
    const quotas: { label: string; pick: (pkg: BndPackage) => number }[] = [
        { label: 'Halaman website', pick: (pkg) => pkg.max_pages },
        { label: 'Layanan', pick: (pkg) => pkg.max_services },
        { label: 'Produk', pick: (pkg) => pkg.max_products },
        { label: 'Portofolio', pick: (pkg) => pkg.max_portfolios },
        { label: 'Foto galeri', pick: (pkg) => pkg.max_galleries },
        { label: 'Testimoni', pick: (pkg) => pkg.max_testimonials },
        { label: 'Artikel', pick: (pkg) => pkg.max_articles },
        { label: 'Section konten', pick: (pkg) => pkg.max_sections },
    ];

    const flags: { label: string; pick: (pkg: BndPackage) => boolean }[] = [
        { label: 'Warna kustom', pick: (pkg) => pkg.feature_flags.custom_color },
        { label: 'Font kustom', pick: (pkg) => pkg.feature_flags.custom_font },
        { label: 'Custom domain', pick: (pkg) => pkg.feature_flags.custom_domain },
        { label: 'SEO per halaman', pick: (pkg) => pkg.feature_flags.per_page_seo },
        { label: 'Open Graph kustom per halaman', pick: (pkg) => pkg.feature_flags.open_graph },
        { label: 'Sitemap otomatis', pick: (pkg) => pkg.feature_flags.sitemap },
        { label: 'Slug halaman kustom', pick: (pkg) => pkg.feature_flags.page_slug },
        { label: 'Pengalihan URL (redirect)', pick: (pkg) => pkg.feature_flags.redirects },
        { label: 'Hapus branding platform', pick: (pkg) => pkg.feature_flags.remove_branding },
        { label: 'Dukungan prioritas', pick: (pkg) => pkg.feature_flags.priority_support },
        { label: 'Banner pengumuman', pick: (pkg) => pkg.feature_flags.custom_banner },
        { label: 'Hero premium', pick: (pkg) => pkg.feature_flags.premium_hero },
    ];

    return [
        ...quotas.map((quota) => ({
            id: `quota-${quota.label}`,
            label: quota.label,
            kind: 'quota' as const,
            values: packages.map((pkg) => String(quota.pick(pkg))),
        })),
        ...flags.map((flag) => ({
            id: `flag-${flag.label}`,
            label: flag.label,
            kind: 'flag' as const,
            values: packages.map((pkg) => flag.pick(pkg)),
        })),
        {
            id: 'template-tier',
            label: 'Tingkatan template',
            kind: 'tier' as const,
            values: packages.map(
                (pkg) => TEMPLATE_TIER_LABELS[pkg.feature_flags.template_tier] ?? pkg.feature_flags.template_tier,
            ),
        },
    ];
}

/** Harga yang beranimasi halus setiap periode berubah (tanpa pecah kata).
 * Animasi CSS murni (.bnd-price-pop) yang terpicu ulang saat key berubah,
 * agar GSAP tidak perlu ikut di bundle awal halaman. */
function AnimatedPrice({ amount, suffix, animKey }: { amount: string; suffix: string; animKey: string }) {
    // Pop hanya saat periode benar-benar berubah, bukan saat mount pertama.
    const [pop, setPop] = useState(false);
    const firstMount = useRef(true);
    useEffect(() => {
        if (firstMount.current) {
            firstMount.current = false;
            return;
        }
        setPop(true);
    }, [animKey]);
    return (
        <span aria-live="polite">
            <span key={animKey} className={`${pop ? 'bnd-price-pop ' : ''}inline-block`}>
                <PriceTag amount={amount} suffix={suffix} size="lg" />
            </span>
        </span>
    );
}

function PricingCard({ pkg, period }: { pkg: BndPackage; period: Period }) {
    const popular = pkg.slug === 'business';
    const price = priceForPeriod(pkg, period);
    const months = PERIOD_MONTHS[period];
    const saving = savingsPercent(pkg, period);
    const perMonth = Math.round(price.amount / months);

    return (
        <VStack
            gap={5}
            padding={6}
            className={
                popular
                    ? 'rounded-3xl border-2 border-dawn bg-surface shadow-(--shadow-med) transition duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0'
                    : 'rounded-3xl border border-line bg-surface shadow-(--shadow-low) transition duration-300 hover:-translate-y-1 hover:shadow-(--shadow-med) motion-reduce:transition-none motion-reduce:hover:translate-y-0'
            }
        >
            <VStack gap={2}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                    <Heading level={3}>{pkg.name}</Heading>
                    {popular && (
                        <HStack gap={1.5} vAlign="center">
                            {/* Titik berdenyut halus penanda paket populer. */}
                            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                                <span className="absolute inline-flex h-full w-full rounded-full bg-dawn opacity-60 motion-safe:animate-ping" />
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-dawn" />
                            </span>
                            <Badge label="Paling Populer" variant="blue" />
                        </HStack>
                    )}
                    {saving > 0 && <Badge label={`Hemat ${saving}%`} variant="green" />}
                </HStack>
                {pkg.tagline && (
                    <Text type="body" color="secondary" display="block">
                        {pkg.tagline}
                    </Text>
                )}
            </VStack>

            <VStack gap={1}>
                <AnimatedPrice
                    amount={price.label}
                    suffix={months === 1 ? '/bulan' : `/ ${months} bulan`}
                    animKey={period}
                />
                <Text type="supporting" color="secondary" display="block">
                    {months === 1 ? (
                        'Ditagih bulanan'
                    ) : (
                        <>
                            Setara{' '}
                            <span className="whitespace-nowrap tabular-nums">{formatRupiah(perMonth)}/bulan</span>,
                            ditagih {months} bulanan
                        </>
                    )}
                </Text>
            </VStack>

            <Divider />

            <VStack gap={2}>
                <Text type="label" weight="semibold" color="secondary" className="uppercase tracking-[0.14em]">
                    Kuota termasuk
                </Text>
                <Text type="body" color="secondary" display="block">
                    {pkg.max_pages} halaman · {pkg.max_services} layanan · {pkg.max_products} produk ·{' '}
                    {pkg.max_portfolios} portofolio · {pkg.max_galleries} foto · {pkg.max_articles} artikel
                </Text>
            </VStack>

            <VStack gap={2}>
                {pkg.features.map((feature) => (
                    <HStack key={feature} gap={2} vAlign="start">
                        <Icon icon={CheckIcon} size="sm" color="accent" />
                        <Text type="body">{feature}</Text>
                    </HStack>
                ))}
            </VStack>

            <Button
                label={`Mulai dengan ${pkg.name}`}
                variant={popular ? 'primary' : 'secondary'}
                size="lg"
                href="/register"
                as={Link}
                className={popular ? 'bnd-cta' : 'bnd-cta-soft'}
                endContent={
                    popular ? (
                        <Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />
                    ) : undefined
                }
            />
            <Text type="supporting" color="secondary" className="text-center">
                Uji coba gratis 7 hari sebelum berlangganan
            </Text>
        </VStack>
    );
}

export default function Pricing({ packages, addons, wa_center_link }: Props) {
    const entranceRef = useEntrance<HTMLDivElement>();
    const revealRef = useScrollReveal<HTMLDivElement>();
    const setRootRef = (el: HTMLDivElement | null) => {
        entranceRef.current = el;
        revealRef.current = el;
    };
    const [period, setPeriod] = useState<Period>('1');
    const sortedPackages = [...packages].sort((a, b) => a.sort_order - b.sort_order);
    const comparisonRows = buildComparisonRows(sortedPackages);

    const addonCategories: { label: string; items: BndAddon[] }[] = [];
    for (const addon of [...addons].sort((a, b) => a.sort_order - b.sort_order)) {
        const existing = addonCategories.find((group) => group.label === addon.category_label);
        if (existing) {
            existing.items.push(addon);
        } else {
            addonCategories.push({ label: addon.category_label, items: [addon] });
        }
    }

    return (
        <PublicLayout>
            <div ref={setRootRef}>
                {/* Header harga */}
                <section className="bnd-hero-band border-b border-line">
                    <Section
                        variant="transparent"
                        padding={0}
                        maxWidth={1280}
                        className="mx-auto w-full px-4 sm:px-6 lg:px-8"
                    >
                        <VStack gap={0} paddingBlock={10}>
                            <Grid columns={{ minWidth: 560, max: 2 }} gap={8} align="center">
                                <VStack gap={5}>
                                    <HStack gap={2} wrap="wrap" data-enter="">
                                        <Badge label="Harga" variant="blue" />
                                        <Badge label="Uji Coba Gratis 7 Hari" variant="green" />
                                    </HStack>
                                    {/* Skala judul diturunkan di ponsel agar "Tersembunyi"
                            tidak patah di tengah kata. */}
                                    <Heading
                                        level={1}
                                        type="display-1"
                                        textWrap="balance"
                                        className="text-4xl sm:text-5xl lg:text-6xl"
                                    >
                                        {/* Judul + subcopy adalah elemen LCP: tanpa
                                data-enter agar terlukis seketika dari
                                SSR, tidak menunggu animasi masuk. */}
                                        <span className="block">Harga yang Jelas,</span>{' '}
                                        <span className="block text-accent-text">Tanpa Biaya Tersembunyi</span>
                                    </Heading>
                                    <Text type="large" weight="normal" color="secondary" display="block">
                                        Pilih paket sesuai kebutuhan bisnis Anda. Semua paket termasuk editor tanpa
                                        coding, template profesional, tombol WhatsApp, dan pratinjau responsif.
                                        Berlangganan lebih lama, lebih hemat.
                                    </Text>
                                    {/* Label pendek di ponsel agar tidak terpotong elipsis;
                            label penuh mulai sm. Keduanya terikat state sama. */}
                                    <span className="block sm:hidden" data-enter="">
                                        <SegmentedRadio
                                            value={period}
                                            onChange={(value) => setPeriod(value as Period)}
                                            label="Periode langganan"
                                            size="lg"
                                            layout="fill"
                                            options={[
                                                { value: '1', label: '1 bln' },
                                                { value: '3', label: '3 bln' },
                                                { value: '6', label: '6 bln' },
                                                { value: '12', label: '12 bln' },
                                            ]}
                                        />
                                    </span>
                                    <span className="hidden sm:block" data-enter="">
                                        <SegmentedRadio
                                            value={period}
                                            onChange={(value) => setPeriod(value as Period)}
                                            label="Periode langganan"
                                            size="lg"
                                            options={[
                                                { value: '1', label: '1 Bulan' },
                                                { value: '3', label: '3 Bulan' },
                                                { value: '6', label: '6 Bulan' },
                                                { value: '12', label: '12 Bulan' },
                                            ]}
                                        />
                                    </span>
                                </VStack>
                                {/* Kartu ringkasan mengisi separuh kanan hero
                                (sebelumnya kosong); di ponsel ia menumpuk
                                di bawah kontrol periode. */}
                                <Card padding={6} elevation="low" data-enter="scale">
                                    <VStack gap={4}>
                                        <HStack gap={3} vAlign="center">
                                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft">
                                                <Icon icon={SparklesIcon} size="md" color="accent" />
                                            </span>
                                            {/* Judul kartu hero bukan heading dokumen:
                                                h3 langsung sesudah h1 hero melompati
                                                urutan heading (REG-A11Y-1 F7). */}
                                            <Text type="large" weight="semibold">
                                                Semua paket termasuk
                                            </Text>
                                        </HStack>
                                        <VStack gap={2}>
                                            {[
                                                'Editor tanpa coding',
                                                'Template siap pakai',
                                                'SEO Basic',
                                                'Tombol WhatsApp',
                                                'Google Maps',
                                                'Formulir kontak',
                                                'Pratinjau responsif',
                                            ].map((item) => (
                                                <HStack key={item} gap={2} vAlign="start">
                                                    <Icon icon={CheckIcon} size="sm" color="accent" />
                                                    <Text type="body">{item}</Text>
                                                </HStack>
                                            ))}
                                        </VStack>
                                        <VStack gap={2}>
                                            <Button
                                                label="Mulai Uji Coba Gratis"
                                                variant="primary"
                                                size="lg"
                                                href="/register"
                                                as={Link}
                                                className="bnd-cta"
                                                endContent={
                                                    <Icon
                                                        icon={ArrowRightIcon}
                                                        size="sm"
                                                        color="inherit"
                                                        className="bnd-cta-arrow"
                                                    />
                                                }
                                            />
                                            <Text type="supporting" color="secondary">
                                                Uji coba gratis 7 hari · Tanpa kartu kredit
                                            </Text>
                                        </VStack>
                                    </VStack>
                                </Card>
                            </Grid>
                        </VStack>
                    </Section>
                </section>

                {/* Kartu paket */}
                <Section
                    variant="transparent"
                    padding={0}
                    maxWidth={1280}
                    className="bnd-cv bnd-cv-paket mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
                >
                    <VStack gap={8}>
                        {/* Judul bagian untuk struktur dokumen: nama paket
                            adalah h3 di dalam kartu, jadi h2 ini menjaga
                            urutan heading h1 → h2 → h3 (heading-order). */}
                        <Heading level={2} className="sr-only">
                            Pilih paket
                        </Heading>
                        {sortedPackages.length > 0 ? (
                            <Grid columns={{ minWidth: 300, max: 3 }} gap={5} align="start" data-reveal-group="">
                                {sortedPackages.map((pkg) => (
                                    <PricingCard key={pkg.id} pkg={pkg} period={period} />
                                ))}
                            </Grid>
                        ) : (
                            <EmptyState
                                title="Paket segera hadir"
                                description="Informasi paket dan harga akan ditampilkan di sini."
                                actions={
                                    <Button
                                        label="Mulai Uji Coba Gratis"
                                        variant="primary"
                                        href="/register"
                                        as={Link}
                                        className="bnd-cta"
                                        endContent={
                                            <Icon
                                                icon={ArrowRightIcon}
                                                size="sm"
                                                color="inherit"
                                                className="bnd-cta-arrow"
                                            />
                                        }
                                    />
                                }
                            />
                        )}
                    </VStack>
                </Section>

                {/* Tabel perbandingan */}
                <section className="bnd-cv bnd-cv-banding border-y border-line bg-surface">
                    <Section
                        variant="transparent"
                        padding={0}
                        maxWidth={1280}
                        className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
                    >
                        <VStack gap={8}>
                            <VStack gap={0} data-reveal="">
                                <SectionHeading
                                    eyebrow="Perbandingan Paket"
                                    title="Bandingkan kuota dan fitur setiap paket."
                                    description="Angka menunjukkan batas maksimum yang termasuk dalam paket. Kuota tambahan dapat ditambah lewat add-on kapan saja."
                                />
                            </VStack>
                            <Card padding={0} data-reveal="">
                                {/* Tabel semantik polos (diet JS): komponen
                                    Table Astryx menarik chunk dropdown/
                                    scrollable ~35KB gzip untuk tabel
                                    perbandingan statis di bawah lipatan.
                                    Token yang sama (inset sel 20px =
                                    --spacing-4 tema, garis --color-border)
                                    menjaga paritas visual terang/gelap;
                                    pembungkus overflow-x-auto + petunjuk
                                    bayangan tepi dipertahankan untuk 390px. */}
                                <VStack
                                    gap={0}
                                    className="bnd-scroll-hint overflow-x-auto"
                                    tabIndex={0}
                                    role="region"
                                    aria-label="Tabel perbandingan paket, dapat digeser mendatar"
                                >
                                    {sortedPackages.length > 0 ? (
                                        <table
                                            aria-label="Perbandingan kuota dan fitur setiap paket"
                                            className="w-full min-w-[520px] border-collapse text-left"
                                        >
                                            <thead>
                                                <tr className="border-b border-line bg-muted">
                                                    <th
                                                        scope="col"
                                                        className="min-w-[200px] px-5 py-4 text-sm font-semibold uppercase tracking-[0.08em] text-ink-2"
                                                    >
                                                        Kuota &amp; Fitur
                                                    </th>
                                                    {sortedPackages.map((pkg) => (
                                                        <th
                                                            key={pkg.id}
                                                            scope="col"
                                                            className="min-w-[170px] px-5 py-4 text-center text-sm font-semibold uppercase tracking-[0.08em] text-ink-2"
                                                        >
                                                            {pkg.name}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {comparisonRows.map((row) => (
                                                    <tr
                                                        key={row.id}
                                                        className="border-b border-line transition-colors duration-200 last:border-b-0 hover:bg-muted motion-reduce:transition-none"
                                                    >
                                                        <th scope="row" className="px-5 py-4 text-left">
                                                            <Text type="body" weight="semibold">
                                                                {row.label}
                                                            </Text>
                                                        </th>
                                                        {sortedPackages.map((pkg, packageIndex) => {
                                                            const value = row.values[packageIndex];
                                                            return (
                                                                <td key={pkg.id} className="px-5 py-4 text-center">
                                                                    {typeof value === 'boolean' ? (
                                                                        value ? (
                                                                            <Icon
                                                                                icon={CheckIcon}
                                                                                size="md"
                                                                                color="accent"
                                                                                label="Termasuk"
                                                                                className="mx-auto"
                                                                            />
                                                                        ) : (
                                                                            <Icon
                                                                                icon={MinusIcon}
                                                                                size="md"
                                                                                color="secondary"
                                                                                label="Tidak termasuk"
                                                                                className="mx-auto"
                                                                            />
                                                                        )
                                                                    ) : (
                                                                        <Text
                                                                            type="body"
                                                                            weight={
                                                                                pkg.slug === 'business'
                                                                                    ? 'semibold'
                                                                                    : undefined
                                                                            }
                                                                        >
                                                                            {value}
                                                                        </Text>
                                                                    )}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <EmptyState
                                            title="Belum ada paket"
                                            description="Perbandingan paket akan ditampilkan di sini."
                                        />
                                    )}
                                </VStack>
                            </Card>
                            <HStack gap={3} wrap="wrap" vAlign="center" data-reveal="">
                                <HStack gap={1} vAlign="center">
                                    <Icon icon={CheckIcon} size="sm" color="accent" />
                                    <Text type="supporting" color="secondary">
                                        Termasuk dalam paket
                                    </Text>
                                </HStack>
                                <HStack gap={1} vAlign="center">
                                    <Icon icon={MinusIcon} size="sm" color="secondary" />
                                    <Text type="supporting" color="secondary">
                                        Tidak termasuk — tersedia lewat paket lebih tinggi atau add-on
                                    </Text>
                                </HStack>
                            </HStack>
                        </VStack>
                    </Section>
                </section>

                {/* Katalog add-on */}
                <Section
                    variant="transparent"
                    padding={0}
                    maxWidth={1280}
                    className="bnd-cv bnd-cv-addon-harga mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
                >
                    <VStack gap={8}>
                        <VStack gap={0} data-reveal="">
                            <SectionHeading
                                eyebrow="Katalog Add-on"
                                title="Tambah kapasitas dan fitur premium kapan saja."
                                description="Add-on dapat ditambahkan ke paket aktif Anda tanpa harus berganti paket. Harga ditampilkan sesuai skema masing-masing add-on."
                            />
                        </VStack>
                        {addonCategories.length > 0 ? (
                            <VStack gap={8}>
                                {addonCategories.map((group) => (
                                    <VStack key={group.label} gap={4} data-reveal="">
                                        <HStack gap={2} vAlign="center" wrap="wrap">
                                            <Heading level={3}>{group.label}</Heading>
                                            <Badge label={`${group.items.length} add-on`} variant="neutral" />
                                        </HStack>
                                        <AddonPriceList addons={group.items} />
                                    </VStack>
                                ))}
                            </VStack>
                        ) : (
                            <EmptyState
                                title="Belum ada add-on"
                                description="Katalog add-on akan ditampilkan di sini."
                            />
                        )}
                    </VStack>
                </Section>

                {/* Catatan pembayaran */}
                <section className="bnd-cv bnd-cv-faq-harga border-y border-line bg-surface">
                    <Section
                        variant="transparent"
                        padding={0}
                        maxWidth={1280}
                        className="mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
                    >
                        <VStack gap={8}>
                            <VStack gap={0} data-reveal="">
                                <SectionHeading
                                    eyebrow="Pembayaran"
                                    title="Pembayaran manual yang aman dan terverifikasi."
                                    description="Kami menggunakan pembayaran manual agar Anda tidak perlu memberikan data kartu. Setiap pembayaran diverifikasi oleh tim kami sebelum langganan aktif."
                                />
                            </VStack>
                            <Grid columns={{ minWidth: 240, max: 4 }} gap={4} data-reveal-group="">
                                {[
                                    {
                                        title: 'Pilih Paket',
                                        description:
                                            'Daftar, mulai uji coba gratis, lalu pilih paket dan add-on yang Anda butuhkan.',
                                    },
                                    {
                                        title: 'Terima Invoice',
                                        description:
                                            'Invoice diterbitkan dengan rincian paket, periode, dan total pembayaran Anda.',
                                    },
                                    {
                                        title: 'Bayar & Unggah Bukti',
                                        description:
                                            'Lakukan pembayaran manual sesuai instruksi invoice, lalu unggah bukti pembayaran.',
                                    },
                                    {
                                        title: 'Verifikasi & Aktif',
                                        description:
                                            'Tim kami memverifikasi bukti pembayaran dan langganan Anda langsung aktif.',
                                    },
                                ].map((step, index) => (
                                    <Card key={step.title} padding={6} elevation="low">
                                        <VStack gap={3}>
                                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-dawn">
                                                <Text type="body" weight="bold" className="text-on-dawn">
                                                    {index + 1}
                                                </Text>
                                            </span>
                                            <Heading level={3}>{step.title}</Heading>
                                            <Text type="body" color="secondary" display="block">
                                                {step.description}
                                            </Text>
                                        </VStack>
                                    </Card>
                                ))}
                            </Grid>
                            <Grid columns={{ minWidth: 300, max: 2 }} gap={4} data-reveal-group="">
                                <Card padding={6} variant="blue">
                                    <HStack gap={3} vAlign="start">
                                        <Icon icon={CreditCardIcon} size="lg" color="accent" />
                                        <VStack gap={1}>
                                            <Heading level={3}>Uji coba gratis 7 hari</Heading>
                                            <Text type="body" color="secondary" display="block">
                                                Coba dulu tanpa membayar. Anda dapat membangun dan mempratinjau website
                                                selama masa uji coba, lalu berlangganan untuk mempublikasikannya secara
                                                penuh.
                                            </Text>
                                        </VStack>
                                    </HStack>
                                </Card>
                                <Card padding={6} variant="blue">
                                    <HStack gap={3} vAlign="start">
                                        <Icon icon={ShieldCheckIcon} size="lg" color="accent" />
                                        <VStack gap={1}>
                                            <Heading level={3}>Tanpa biaya tersembunyi</Heading>
                                            <Text type="body" color="secondary" display="block">
                                                Harga yang Anda lihat adalah harga yang Anda bayar sesuai invoice.
                                                Add-on bersifat opsional dan hanya ditagihkan bila Anda memilihnya.
                                            </Text>
                                        </VStack>
                                    </HStack>
                                </Card>
                            </Grid>
                        </VStack>
                    </Section>
                </section>

                {/* CTA penutup */}
                <Section
                    variant="transparent"
                    padding={0}
                    maxWidth={1280}
                    className="bnd-cv bnd-cv-cta mx-auto w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
                >
                    <VStack
                        gap={5}
                        padding={6}
                        className="rounded-3xl bg-hero text-on-hero shadow-(--shadow-med) sm:p-10"
                        data-reveal=""
                    >
                        <SectionHeading
                            eyebrow="Mulai Sekarang"
                            title="Siap membuat website company profile bisnis Anda?"
                            description="Mulai uji coba gratis 7 hari hari ini. Pilih paket kapan saja setelah Anda yakin."
                            tone="hero"
                        />
                        <HStack gap={3} wrap="wrap" vAlign="center">
                            <Button
                                label="Mulai Uji Coba Gratis"
                                variant="dawn"
                                size="lg"
                                href="/register"
                                as={Link}
                                className="bnd-cta"
                                endContent={
                                    <Icon icon={ArrowRightIcon} size="sm" color="inherit" className="bnd-cta-arrow" />
                                }
                            />
                            {/* Ghost putih di atas band biru hero: secondary
                            (teks gelap) tidak terbaca di permukaan ini. */}
                            <Button
                                label="Lihat Fitur & Template"
                                variant="ghost"
                                size="lg"
                                href="/#fitur"
                                as={Link}
                                className="bnd-cta-soft text-white ring-1 ring-white/50 hover:bg-white/10"
                            />
                            {wa_center_link && (
                                <Button
                                    label="Tanya via WhatsApp"
                                    variant="ghost"
                                    size="lg"
                                    href={wa_center_link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bnd-cta-soft text-white ring-1 ring-white/50 hover:bg-white/10"
                                />
                            )}
                        </HStack>
                        <HStack gap={4} wrap="wrap">
                            {['Uji coba gratis 7 hari', 'Tanpa kartu kredit', 'Pembayaran manual terverifikasi'].map(
                                (item) => (
                                    <HStack key={item} gap={1} vAlign="center">
                                        <Icon icon={CheckCircleIcon} size="sm" color="inherit" />
                                        <Text type="supporting" color="inherit" className="text-on-hero-2">
                                            {item}
                                        </Text>
                                    </HStack>
                                ),
                            )}
                        </HStack>
                    </VStack>
                </Section>
            </div>
        </PublicLayout>
    );
}
