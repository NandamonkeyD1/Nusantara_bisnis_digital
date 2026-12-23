import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import StatusText from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndPackage } from '../../types';

type Props = { packages: BndPackage[] };

const FEATURE_FIELDS = [
    { key: 'custom_color', label: 'Warna Kustom' },
    { key: 'custom_font', label: 'Font Kustom' },
    { key: 'custom_domain', label: 'Custom Domain' },
    { key: 'per_page_seo', label: 'SEO per Halaman' },
    { key: 'open_graph', label: 'Open Graph Kustom' },
    { key: 'sitemap', label: 'Sitemap' },
    { key: 'page_slug', label: 'Slug Halaman' },
    { key: 'redirects', label: 'Redirect' },
    { key: 'remove_branding', label: 'Hapus Branding' },
    { key: 'priority_support', label: 'Dukungan Prioritas' },
    { key: 'custom_banner', label: 'Banner Kustom' },
    { key: 'premium_hero', label: 'Hero Premium' },
] as const;

type FeatureKey = (typeof FEATURE_FIELDS)[number]['key'];

const TIER_LABELS: Record<string, string> = {
    standard: 'Standar',
    business: 'Bisnis',
    premium: 'Premium',
};

type FormData = {
    name: string;
    tagline: string;
    price_1m: number | null;
    price_3m: number | null;
    price_6m: number | null;
    price_12m: number | null;
    max_pages: number | null;
    max_services: number | null;
    max_products: number | null;
    max_portfolios: number | null;
    max_galleries: number | null;
    max_testimonials: number | null;
    max_articles: number | null;
    max_sections: number | null;
    template_tier: string;
    is_active: boolean;
    sort_order: number | null;
} & Record<FeatureKey, boolean>;

const EMPTY_FORM: FormData = {
    name: '',
    tagline: '',
    price_1m: null,
    price_3m: null,
    price_6m: null,
    price_12m: null,
    max_pages: null,
    max_services: null,
    max_products: null,
    max_portfolios: null,
    max_galleries: null,
    max_testimonials: null,
    max_articles: null,
    max_sections: null,
    custom_color: false,
    custom_font: false,
    custom_domain: false,
    per_page_seo: false,
    open_graph: false,
    sitemap: false,
    page_slug: false,
    redirects: false,
    remove_branding: false,
    priority_support: false,
    custom_banner: false,
    premium_hero: false,
    template_tier: 'standard',
    is_active: true,
    sort_order: 0,
};

export default function Packages({ packages }: Props) {
    const form = useForm<FormData>({ ...EMPTY_FORM });
    const [editing, setEditing] = useState<BndPackage | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const confirm = useConfirm();

    function openCreate() {
        setEditing(null);
        form.setData({ ...EMPTY_FORM });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function openEdit(pkg: BndPackage) {
        setEditing(pkg);
        form.setData({
            name: pkg.name,
            tagline: pkg.tagline ?? '',
            price_1m: pkg.price_1m,
            price_3m: pkg.price_3m,
            price_6m: pkg.price_6m,
            price_12m: pkg.price_12m,
            max_pages: pkg.max_pages,
            max_services: pkg.max_services,
            max_products: pkg.max_products,
            max_portfolios: pkg.max_portfolios,
            max_galleries: pkg.max_galleries,
            max_testimonials: pkg.max_testimonials,
            max_articles: pkg.max_articles,
            max_sections: pkg.max_sections,
            custom_color: pkg.feature_flags.custom_color,
            custom_font: pkg.feature_flags.custom_font,
            custom_domain: pkg.feature_flags.custom_domain,
            per_page_seo: pkg.feature_flags.per_page_seo,
            open_graph: pkg.feature_flags.open_graph,
            sitemap: pkg.feature_flags.sitemap,
            page_slug: pkg.feature_flags.page_slug,
            redirects: pkg.feature_flags.redirects,
            remove_branding: pkg.feature_flags.remove_branding,
            priority_support: pkg.feature_flags.priority_support,
            custom_banner: pkg.feature_flags.custom_banner,
            premium_hero: pkg.feature_flags.premium_hero,
            template_tier: pkg.feature_flags.template_tier,
            is_active: pkg.is_active,
            sort_order: pkg.sort_order,
        });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function submit() {
        form.transform((data) => ({
            ...data,
            price_1m: data.price_1m ?? 0,
            price_3m: data.price_3m ?? 0,
            price_6m: data.price_6m ?? 0,
            price_12m: data.price_12m ?? 0,
            max_pages: data.max_pages ?? 0,
            max_services: data.max_services ?? 0,
            max_products: data.max_products ?? 0,
            max_portfolios: data.max_portfolios ?? 0,
            max_galleries: data.max_galleries ?? 0,
            max_testimonials: data.max_testimonials ?? 0,
            max_articles: data.max_articles ?? 0,
            max_sections: data.max_sections ?? 0,
            sort_order: data.sort_order ?? 0,
        }));
        const options = { onSuccess: () => setIsFormOpen(false) };
        if (editing) {
            form.post(`/superadmin/packages/${editing.id}`, options);
        } else {
            form.post('/superadmin/packages', options);
        }
    }

    async function deactivate(pkg: BndPackage) {
        const ok = await confirm({
            title: 'Nonaktifkan Paket?',
            description: `Paket "${pkg.name}" akan dinonaktifkan dan tidak lagi dapat dipilih tenant untuk pembelian baru. Invoice lama tidak berubah.`,
            actionLabel: 'Nonaktifkan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/packages/${pkg.id}`, { preserveScroll: true });
    }

    const priceFields = [
        { key: 'price_1m', label: 'HARGA 1 BULAN (RP)' },
        { key: 'price_3m', label: 'HARGA 3 BULAN (RP)' },
        { key: 'price_6m', label: 'HARGA 6 BULAN (RP)' },
        { key: 'price_12m', label: 'HARGA 12 BULAN (RP)' },
    ] as const;

    const quotaFields = [
        { key: 'max_pages', label: 'MAKS HALAMAN' },
        { key: 'max_services', label: 'MAKS LAYANAN' },
        { key: 'max_products', label: 'MAKS PRODUK' },
        { key: 'max_portfolios', label: 'MAKS PORTOFOLIO' },
        { key: 'max_galleries', label: 'MAKS GALERI' },
        { key: 'max_testimonials', label: 'MAKS TESTIMONI' },
        { key: 'max_articles', label: 'MAKS ARTIKEL' },
        { key: 'max_sections', label: 'MAKS SECTION' },
    ] as const;

    return (
        <AppLayout title="Kelola Paket">
            <PageHeader
                title="Paket Langganan"
                description="Harga, kuota, dan fitur setiap paket. Perubahan harga berlaku untuk invoice berikutnya."
                actions={<Button label="Tambah Paket" onClick={openCreate} />}
            />

            <SectionBlock title="Daftar Paket" description={`${packages.length} paket terdaftar.`}>
                <Table
                    data={packages}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={<EmptyState title="Belum ada paket." isCompact />}
                    columns={[
                        {
                            key: 'paket',
                            header: 'PAKET',
                            width: proportional(1.3, { minWidth: 220 }),
                            renderCell: (row: BndPackage) => (
                                <VStack gap={1}>
                                    <Text type="body" weight="semibold">
                                        {row.name}
                                    </Text>
                                    {row.tagline && (
                                        <Text type="supporting" color="secondary">
                                            {row.tagline}
                                        </Text>
                                    )}
                                    <Badge
                                        label={`Template ${TIER_LABELS[row.feature_flags.template_tier] ?? row.feature_flags.template_tier}`}
                                        variant="info"
                                    />
                                </VStack>
                            ),
                        },
                        {
                            key: 'harga',
                            header: 'HARGA',
                            width: proportional(1, { minWidth: 150 }),
                            renderCell: (row: BndPackage) => (
                                <VStack gap={0}>
                                    <Text type="body">{row.price_1m_label}/bulan</Text>
                                    <Text type="supporting" color="secondary">
                                        12 bulan: {row.price_12m_label}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'kuota',
                            header: 'KUOTA',
                            width: proportional(1, { minWidth: 160 }),
                            renderCell: (row: BndPackage) => (
                                <Text type="supporting" color="secondary">
                                    {row.max_pages} halaman · {row.max_services} layanan · {row.max_products} produk · {row.max_portfolios}{' '}
                                    portofolio · {row.max_galleries} galeri · {row.max_testimonials} testimoni ·{' '}
                                    {row.max_articles} artikel · {row.max_sections} section
                                </Text>
                            ),
                        },
                        {
                            key: 'fitur',
                            header: 'FITUR',
                            width: proportional(1, { minWidth: 220 }),
                            renderCell: (row: BndPackage) => (
                                <Badge label={`${row.features.length} fitur`} variant="neutral" />
                            ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: proportional(1, { minWidth: 150 }),
                            renderCell: (row: BndPackage) =>
                                row.is_active ? (
                                    <StatusText label="Aktif" tone="success" />
                                ) : (
                                    <StatusText label="Nonaktif" tone="neutral" />
                                ),
                        },
                        { key: 'urutan', header: 'URUTAN', width: proportional(1, { minWidth: 116 }), renderCell: (row: BndPackage) => String(row.sort_order) },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: proportional(1, { minWidth: 170 }),
                            renderCell: (row: BndPackage) => (
                                <HStack gap={2}>
                                    <Button label="Edit" size="sm" variant="secondary" onClick={() => openEdit(row)} />
                                    {row.is_active && (
                                        <Button
                                            label="Nonaktifkan"
                                            size="sm"
                                            variant="destructive"
                                            onClick={() => void deactivate(row)}
                                        />
                                    )}
                                </HStack>
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <Dialog
                isOpen={isFormOpen}
                onOpenChange={(open) => setIsFormOpen(open)}
                purpose="form"
                width={760}
                maxHeight="88dvh"
            >
                <VStack gap={4} padding={4}>
                    <Heading level={3}>{editing ? `Edit Paket: ${editing.name}` : 'Tambah Paket'}</Heading>

                    <Grid columns={{ minWidth: 220, max: 2 }} gap={5}>
                        <TextInput
                            label="NAMA PAKET"
                            value={form.data.name}
                            onChange={(value) => form.setData('name', value)}
                            status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                        />
                        <TextInput
                            label="TAGLINE"
                            value={form.data.tagline}
                            onChange={(value) => form.setData('tagline', value)}
                            status={form.errors.tagline ? { type: 'error', message: form.errors.tagline } : undefined}
                        />
                    </Grid>

                    <Text type="body" weight="semibold">
                        Harga per Periode
                    </Text>
                    <Grid columns={{ minWidth: 160, max: 4 }} gap={5}>
                        {priceFields.map((field) => (
                            <NumberInput
                                key={field.key}
                                label={field.label}
                                min={0}
                                value={form.data[field.key]}
                                onChange={(value) => form.setData(field.key, value)}
                                status={
                                    form.errors[field.key]
                                        ? { type: 'error', message: form.errors[field.key] }
                                        : undefined
                                }
                            />
                        ))}
                    </Grid>

                    <Text type="body" weight="semibold">
                        Kuota Konten
                    </Text>
                    <Grid columns={{ minWidth: 140, max: 4 }} gap={5}>
                        {quotaFields.map((field) => (
                            <NumberInput
                                key={field.key}
                                label={field.label}
                                min={0}
                                value={form.data[field.key]}
                                onChange={(value) => form.setData(field.key, value)}
                                status={
                                    form.errors[field.key]
                                        ? { type: 'error', message: form.errors[field.key] }
                                        : undefined
                                }
                            />
                        ))}
                    </Grid>

                    <Text type="body" weight="semibold">
                        Fitur Paket
                    </Text>
                    <Grid columns={{ minWidth: 180, max: 3 }} gap={4}>
                        {FEATURE_FIELDS.map((field) => (
                            <CheckboxInput
                                key={field.key}
                                label={field.label}
                                value={form.data[field.key]}
                                onChange={(checked) => form.setData(field.key, checked === true)}
                            />
                        ))}
                    </Grid>

                    <Grid columns={{ minWidth: 200, max: 3 }} gap={5}>
                        <Selector
                            label="TIER TEMPLATE"
                            value={form.data.template_tier}
                            placeholder="Pilih tier"
                            options={[
                                { value: 'standard', label: 'Standar' },
                                { value: 'business', label: 'Bisnis' },
                                { value: 'premium', label: 'Premium' },
                            ]}
                            onChange={(value) => form.setData('template_tier', value ?? 'standard')}
                            status={
                                form.errors.template_tier
                                    ? { type: 'error', message: form.errors.template_tier }
                                    : undefined
                            }
                        />
                        <NumberInput
                            label="URUTAN TAMPIL"
                            min={0}
                            value={form.data.sort_order}
                            onChange={(value) => form.setData('sort_order', value)}
                        />
                        <CheckboxInput
                            label="Paket aktif (dapat dibeli)"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked === true)}
                        />
                    </Grid>

                    <HStack gap={2}>
                        <Button label="Simpan Paket" onClick={submit} isLoading={form.processing} />
                        <Button label="Batal" variant="secondary" onClick={() => setIsFormOpen(false)} />
                    </HStack>
                </VStack>
            </Dialog>
        </AppLayout>
    );
}
