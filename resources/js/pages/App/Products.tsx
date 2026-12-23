import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndEntitlement, BndProduct, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    products: BndProduct[];
    entitlement: BndEntitlement;
    products_page_active: boolean;
};

export default function Products({ tenant, products, entitlement, products_page_active }: Props) {
    const canEdit = entitlement.can_edit;
    const quota = entitlement.quotas.find((item) => item.key === 'products');
    const quotaFull = quota ? quota.used >= quota.limit : false;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndProduct | null>(null);

    const form = useForm({
        name: '',
        description: '',
        category: '',
        price_label: '',
        is_active: true,
        image: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(product: BndProduct) {
        setEditing(product);
        form.setData({
            name: product.name,
            description: product.description ?? '',
            category: product.category ?? '',
            price_label: product.price_label ?? '',
            is_active: product.is_active,
            image: null,
        });
        form.clearErrors();
    }

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        if (!editing && quotaFull) {
            toast.warning(
                'Kuota tercapai',
                `Kuota ${quota?.label.toLowerCase() ?? 'konten'} paket Anda sudah penuh. Tambah add-on atau naik paket untuk menambah.`,
            );
            return;
        }
        const url = editing ? `/app/konten/produk/${editing.id}` : '/app/konten/produk';
        form.post(url, { forceFormData: true, preserveScroll: true, onSuccess: () => resetForm() });
    }

    async function destroy(product: BndProduct) {
        const ok = await confirm({
            title: 'Hapus Produk?',
            description: `Produk "${product.name}" akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Produk',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/produk/${product.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Produk">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Produk</Heading>
                    <Text type="body" color="secondary">
                        Produk yang ditampilkan di halaman Produk website {tenant.company_name}. Aktifkan halaman Produk di menu Halaman &amp; Section agar tampil ke pengunjung.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Produk hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            {products.length > 0 && !products_page_active && (
                <Banner
                    status="info"
                    title="Halaman Produk belum aktif di website"
                    description="Produk Anda sudah tersimpan, tetapi halaman Produk masih nonaktif sehingga belum tampil ke pengunjung. Aktifkan halaman Produk di menu Halaman & Section agar produk Anda terlihat."
                    endContent={<Button label="Aktifkan Halaman Produk" size="sm" href="/app/konten/halaman" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>{editing ? `Edit Produk: ${editing.name}` : 'Tambah Produk'}</Heading>
                        {quota && (
                            <VStack gap={1}>
                                <Text type="supporting" color="secondary">
                                    Kuota {quota.label}: terpakai {quota.used} dari {quota.limit}
                                    {quotaFull ? ' — kuota penuh.' : ''}
                                </Text>
                                <ProgressBar
                                    label={`Kuota ${quota.label}`}
                                    value={quota.used}
                                    max={Math.max(quota.limit, 1)}
                                    variant={quotaFull ? 'warning' : 'accent'}
                                />
                            </VStack>
                        )}
                    </VStack>
                    <TextInput
                        label="Nama Produk"
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        placeholder="Paket Nasi Ayam Geprek"
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                    />
                    <TextArea
                        label="Deskripsi Produk"
                        value={form.data.description}
                        onChange={(value) => form.setData('description', value)}
                        placeholder="Jelaskan produk ini, isi paket, dan keunggulannya."
                        rows={4}
                        isOptional
                        isDisabled={!canEdit}
                        status={
                            form.errors.description ? { type: 'error', message: form.errors.description } : undefined
                        }
                    />
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <TextInput
                            label="Kategori"
                            value={form.data.category}
                            onChange={(value) => form.setData('category', value)}
                            placeholder="Makanan, Minuman, Paket Hemat…"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.category ? { type: 'error', message: form.errors.category } : undefined}
                        />
                        <TextInput
                            label="Label Harga"
                            value={form.data.price_label}
                            onChange={(value) => form.setData('price_label', value)}
                            placeholder="Rp15.000 / porsi"
                            description="Teks bebas yang tampil di kartu produk, misalnya harga atau “Mulai Rp50.000”."
                            isOptional
                            isDisabled={!canEdit}
                            status={
                                form.errors.price_label ? { type: 'error', message: form.errors.price_label } : undefined
                            }
                        />
                    </Grid>
                    {editing?.image_url && (
                        <img
                            src={editing.image_url}
                            alt={editing.name}
                            className="h-24 w-40 rounded-xl border border-line object-cover"
                        />
                    )}
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <FileInput
                            label="Gambar Produk"
                            value={form.data.image}
                            onChange={(files) => form.setData('image', files instanceof File ? files : null)}
                            accept="image/*"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.image ? { type: 'error', message: form.errors.image } : undefined}
                        />
                        <Switch
                            label="Produk Aktif"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Produk' : 'Tambah Produk'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                        {!editing && quotaFull && (
                            <Text type="supporting" color="secondary">
                                Kuota produk penuh. Tambah add-on kuota di menu Langganan &amp; Tagihan.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Produk</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={products}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada produk"
                                    description="Tambahkan produk pertama Anda di atas, lalu aktifkan halaman Produk."
                                />
                            }
                            columns={[
                                {
                                    key: 'product',
                                    header: 'PRODUK',
                                    width: proportional(1, { minWidth: 220 }),
                                    renderCell: (row: BndProduct) => (
                                        <HStack gap={3} vAlign="center">
                                            {row.image_url && (
                                                <img
                                                    src={row.image_url}
                                                    alt={row.name}
                                                    className="h-12 w-16 shrink-0 rounded-lg border border-line object-cover"
                                                />
                                            )}
                                            <VStack gap={0}>
                                                <Text type="body" weight="semibold">
                                                    {row.name}
                                                </Text>
                                                {row.description && (
                                                    <Text type="supporting" color="secondary" maxLines={2}>
                                                        {row.description}
                                                    </Text>
                                                )}
                                            </VStack>
                                        </HStack>
                                    ),
                                },
                                {
                                    key: 'kategori',
                                    header: 'KATEGORI',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndProduct) =>
                                        row.category ? <Badge label={row.category} variant="neutral" /> : '—',
                                },
                                {
                                    key: 'harga',
                                    header: 'HARGA',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndProduct) => row.price_label ?? '—',
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndProduct) => (
                                        <Badge
                                            label={row.is_active ? 'Aktif' : 'Nonaktif'}
                                            variant={row.is_active ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 170 }),
                                    renderCell: (row: BndProduct) => {
                                        const index = products.findIndex((product) => product.id === row.id);
                                        return (
                                            <HStack gap={2} wrap="wrap">
                                                <Button
                                                    label="Edit"
                                                    size="sm"
                                                    variant="secondary"
                                                    isDisabled={!canEdit}
                                                    onClick={() => startEdit(row)}
                                                />
                                                <Button
                                                    label="Naik"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index <= 0}
                                                    onClick={() =>
                                                        router.post(
                                                            `/app/konten/produk/${row.id}/move`,
                                                            { direction: 'up' },
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                />
                                                <Button
                                                    label="Turun"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index >= products.length - 1}
                                                    onClick={() =>
                                                        router.post(
                                                            `/app/konten/produk/${row.id}/move`,
                                                            { direction: 'down' },
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                />
                                                <Button
                                                    label="Hapus"
                                                    size="sm"
                                                    variant="destructive"
                                                    isDisabled={!canEdit}
                                                    onClick={() => void destroy(row)}
                                                />
                                            </HStack>
                                        );
                                    },
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
