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
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import StatusText from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndAddon, BndPackage } from '../../types';

type Props = { addons: BndAddon[]; packages: BndPackage[] };

const KIND_LABELS: Record<string, string> = {
    quota: 'Kuota',
    feature: 'Fitur',
    one_time: 'Sekali Bayar',
};

const QUOTA_OPTIONS = [
    { value: 'pages', label: 'Halaman' },
    { value: 'services', label: 'Layanan' },
    { value: 'portfolios', label: 'Portofolio' },
    { value: 'galleries', label: 'Galeri' },
    { value: 'testimonials', label: 'Testimoni' },
    { value: 'articles', label: 'Artikel' },
    { value: 'sections', label: 'Section' },
];

type FormData = {
    name: string;
    description: string;
    category: string;
    kind: string;
    quota_key: string;
    quota_amount: number | null;
    feature_key: string;
    compatible_package_slugs: string[];
    price_monthly: number | null;
    price_yearly: number | null;
    price_one_time: number | null;
    is_active: boolean;
    is_sellable: boolean;
    sort_order: number | null;
};

const EMPTY_FORM: FormData = {
    name: '',
    description: '',
    category: 'content',
    kind: 'quota',
    quota_key: '',
    quota_amount: null,
    feature_key: '',
    compatible_package_slugs: [],
    price_monthly: null,
    price_yearly: null,
    price_one_time: null,
    is_active: true,
    is_sellable: true,
    sort_order: 0,
};

function priceSummary(addon: BndAddon): string {
    const parts: string[] = [];
    if (addon.price_monthly_label) parts.push(`${addon.price_monthly_label}/bln`);
    if (addon.price_yearly_label) parts.push(`${addon.price_yearly_label}/thn`);
    if (addon.price_one_time_label) parts.push(`${addon.price_one_time_label} sekali bayar`);
    return parts.length > 0 ? parts.join(' · ') : '-';
}

export default function Addons({ addons, packages }: Props) {
    const form = useForm<FormData>({ ...EMPTY_FORM });
    const [editing, setEditing] = useState<BndAddon | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const confirm = useConfirm();

    function openCreate() {
        setEditing(null);
        form.setData({ ...EMPTY_FORM });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function openEdit(addon: BndAddon) {
        setEditing(addon);
        form.setData({
            name: addon.name,
            description: addon.description ?? '',
            category: addon.category,
            kind: addon.kind,
            quota_key: addon.quota_key ?? '',
            quota_amount: addon.quota_amount || null,
            feature_key: addon.feature_key ?? '',
            compatible_package_slugs: addon.compatible_package_slugs ?? [],
            price_monthly: addon.price_monthly,
            price_yearly: addon.price_yearly,
            price_one_time: addon.price_one_time,
            is_active: addon.is_active,
            is_sellable: addon.is_sellable,
            sort_order: addon.sort_order,
        });
        form.clearErrors();
        setIsFormOpen(true);
    }

    function togglePackage(slug: string, checked: boolean) {
        const current = form.data.compatible_package_slugs;
        form.setData(
            'compatible_package_slugs',
            checked ? [...current, slug] : current.filter((item) => item !== slug),
        );
    }

    function submit() {
        form.transform((data) => ({ ...data, sort_order: data.sort_order ?? 0 }));
        const options = { onSuccess: () => setIsFormOpen(false) };
        if (editing) {
            form.post(`/superadmin/addons/${editing.id}`, options);
        } else {
            form.post('/superadmin/addons', options);
        }
    }

    async function deactivate(addon: BndAddon) {
        const ok = await confirm({
            title: 'Nonaktifkan Add-on?',
            description: `Add-on "${addon.name}" akan dinonaktifkan dan tidak lagi ditawarkan untuk dibeli tenant.`,
            actionLabel: 'Nonaktifkan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/addons/${addon.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Kelola Add-on">
            <PageHeader
                title="Add-on"
                description="Tambahan kuota, fitur, dan layanan sekali bayar yang dapat dibeli tenant."
                actions={<Button label="Tambah Add-on" onClick={openCreate} />}
            />

            <SectionBlock title="Daftar Add-on" description={`${addons.length} add-on terdaftar.`}>
                <Table
                    data={addons}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={<EmptyState title="Belum ada add-on." isCompact />}
                    columns={[
                        {
                            key: 'addon',
                            header: 'ADD-ON',
                            width: proportional(1.4, { minWidth: 240 }),
                            renderCell: (row: BndAddon) => (
                                <VStack gap={1}>
                                    <Text type="body" weight="semibold">
                                        {row.name}
                                    </Text>
                                    <Text type="supporting" color="secondary">
                                        {row.category_label}
                                        {row.description ? ` · ${row.description}` : ''}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'jenis',
                            header: 'JENIS',
                            width: proportional(1, { minWidth: 110 }),
                            renderCell: (row: BndAddon) => (
                                <VStack gap={0}>
                                    <Text type="body">{KIND_LABELS[row.kind] ?? row.kind}</Text>
                                    {row.kind === 'quota' && row.quota_key && (
                                        <Text type="supporting" color="secondary">
                                            +{row.quota_amount}{' '}
                                            {QUOTA_OPTIONS.find((option) => option.value === row.quota_key)?.label ??
                                                row.quota_key}
                                        </Text>
                                    )}
                                    {row.kind === 'feature' && row.feature_key && (
                                        <Text type="supporting" color="secondary">
                                            {row.feature_key}
                                        </Text>
                                    )}
                                </VStack>
                            ),
                        },
                        { key: 'harga', header: 'HARGA', width: proportional(1, { minWidth: 150 }), renderCell: (row: BndAddon) => priceSummary(row) },
                        {
                            key: 'kompatibel',
                            header: 'PAKET KOMPATIBEL',
                            width: proportional(1, { minWidth: 200 }),
                            renderCell: (row: BndAddon) =>
                                row.compatible_package_slugs && row.compatible_package_slugs.length > 0 ? (
                                    <Text type="supporting" color="secondary">
                                        {row.compatible_package_slugs
                                            .map((slug) => packages.find((pkg) => pkg.slug === slug)?.name ?? slug)
                                            .join(', ')}
                                    </Text>
                                ) : (
                                    <Badge label="Semua Paket" variant="info" />
                                ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: proportional(1, { minWidth: 150 }),
                            renderCell: (row: BndAddon) => (
                                <HStack gap={1} wrap="wrap">
                                    {row.is_active ? (
                                        <StatusText label="Aktif" tone="success" />
                                    ) : (
                                        <StatusText label="Nonaktif" tone="neutral" />
                                    )}
                                    {row.is_sellable ? (
                                        <StatusText label="Dijual" tone="accent" />
                                    ) : (
                                        <StatusText label="Tidak Dijual" tone="warning" />
                                    )}
                                </HStack>
                            ),
                        },
                        { key: 'urutan', header: 'URUTAN', width: proportional(1, { minWidth: 116 }), renderCell: (row: BndAddon) => String(row.sort_order) },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: proportional(1, { minWidth: 170 }),
                            renderCell: (row: BndAddon) => (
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
                width={720}
                maxHeight="88dvh"
            >
                <VStack gap={4} padding={4}>
                    <Heading level={3}>{editing ? `Edit Add-on: ${editing.name}` : 'Tambah Add-on'}</Heading>

                    <TextInput
                        label="NAMA ADD-ON"
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                    />
                    <TextArea
                        label="DESKRIPSI"
                        value={form.data.description}
                        onChange={(value) => form.setData('description', value)}
                        rows={2}
                        status={
                            form.errors.description ? { type: 'error', message: form.errors.description } : undefined
                        }
                    />

                    <Grid columns={{ minWidth: 200, max: 2 }} gap={5}>
                        <Selector
                            label="KATEGORI"
                            value={form.data.category}
                            placeholder="Pilih kategori"
                            options={[
                                { value: 'content', label: 'Konten' },
                                { value: 'design', label: 'Desain' },
                                { value: 'domain', label: 'Domain' },
                                { value: 'seo', label: 'SEO' },
                            ]}
                            onChange={(value) => form.setData('category', value ?? 'content')}
                            status={form.errors.category ? { type: 'error', message: form.errors.category } : undefined}
                        />
                        <Selector
                            label="JENIS"
                            value={form.data.kind}
                            placeholder="Pilih jenis"
                            options={[
                                { value: 'quota', label: 'Kuota' },
                                { value: 'feature', label: 'Fitur' },
                                { value: 'one_time', label: 'Sekali Bayar' },
                            ]}
                            onChange={(value) => form.setData('kind', value ?? 'quota')}
                            status={form.errors.kind ? { type: 'error', message: form.errors.kind } : undefined}
                        />
                    </Grid>

                    {form.data.kind === 'quota' && (
                        <Grid columns={{ minWidth: 200, max: 2 }} gap={5}>
                            <Selector
                                label="JENIS KUOTA"
                                value={form.data.quota_key || null}
                                hasClear
                                placeholder="Pilih kuota"
                                options={QUOTA_OPTIONS}
                                onChange={(value) => form.setData('quota_key', value ?? '')}
                                status={
                                    form.errors.quota_key
                                        ? { type: 'error', message: form.errors.quota_key }
                                        : undefined
                                }
                            />
                            <NumberInput
                                label="JUMLAH TAMBAHAN KUOTA"
                                min={0}
                                value={form.data.quota_amount}
                                onChange={(value) => form.setData('quota_amount', value)}
                                status={
                                    form.errors.quota_amount
                                        ? { type: 'error', message: form.errors.quota_amount }
                                        : undefined
                                }
                            />
                        </Grid>
                    )}

                    {form.data.kind === 'feature' && (
                        <TextInput
                            label="KUNCI FITUR"
                            value={form.data.feature_key}
                            onChange={(value) => form.setData('feature_key', value)}
                            placeholder="contoh: custom_domain, per_page_seo"
                            status={
                                form.errors.feature_key
                                    ? { type: 'error', message: form.errors.feature_key }
                                    : undefined
                            }
                        />
                    )}

                    <VStack gap={2}>
                        <Text type="body" weight="semibold">
                            Paket Kompatibel
                        </Text>
                        <Text type="supporting" color="secondary">
                            Kosongkan semua untuk membuat add-on tersedia di semua paket.
                        </Text>
                        <HStack gap={3} wrap="wrap">
                            {packages.map((pkg) => (
                                <CheckboxInput
                                    key={pkg.id}
                                    label={pkg.name}
                                    value={form.data.compatible_package_slugs.includes(pkg.slug)}
                                    onChange={(checked) => togglePackage(pkg.slug, checked === true)}
                                />
                            ))}
                        </HStack>
                    </VStack>

                    <Text type="body" weight="semibold">
                        Harga (kosongkan bila tidak ditawarkan)
                    </Text>
                    <Grid columns={{ minWidth: 160, max: 3 }} gap={5}>
                        <NumberInput
                            label="HARGA BULANAN (RP)"
                            min={0}
                            value={form.data.price_monthly}
                            onChange={(value) => form.setData('price_monthly', value)}
                            status={
                                form.errors.price_monthly
                                    ? { type: 'error', message: form.errors.price_monthly }
                                    : undefined
                            }
                        />
                        <NumberInput
                            label="HARGA TAHUNAN (RP)"
                            min={0}
                            value={form.data.price_yearly}
                            onChange={(value) => form.setData('price_yearly', value)}
                            status={
                                form.errors.price_yearly
                                    ? { type: 'error', message: form.errors.price_yearly }
                                    : undefined
                            }
                        />
                        <NumberInput
                            label="HARGA SEKALI BAYAR (RP)"
                            min={0}
                            value={form.data.price_one_time}
                            onChange={(value) => form.setData('price_one_time', value)}
                            status={
                                form.errors.price_one_time
                                    ? { type: 'error', message: form.errors.price_one_time }
                                    : undefined
                            }
                        />
                    </Grid>

                    <Grid columns={{ minWidth: 180, max: 3 }} gap={5}>
                        <CheckboxInput
                            label="Add-on aktif"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked === true)}
                        />
                        <CheckboxInput
                            label="Dapat dibeli tenant"
                            value={form.data.is_sellable}
                            onChange={(checked) => form.setData('is_sellable', checked === true)}
                        />
                        <NumberInput
                            label="URUTAN TAMPIL"
                            min={0}
                            value={form.data.sort_order}
                            onChange={(value) => form.setData('sort_order', value)}
                        />
                    </Grid>

                    <HStack gap={2}>
                        <Button label="Simpan Add-on" onClick={submit} isLoading={form.processing} />
                        <Button label="Batal" variant="secondary" onClick={() => setIsFormOpen(false)} />
                    </HStack>
                </VStack>
            </Dialog>
        </AppLayout>
    );
}
