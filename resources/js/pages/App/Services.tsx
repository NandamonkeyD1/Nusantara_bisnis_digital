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
import type { BndEntitlement, BndService, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    services: BndService[];
    entitlement: BndEntitlement;
};

export default function Services({ tenant, services, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const quota = entitlement.quotas.find((item) => item.key === 'services');
    const quotaFull = quota ? quota.used >= quota.limit : false;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndService | null>(null);

    const form = useForm({
        name: '',
        description: '',
        is_active: true,
        image: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(service: BndService) {
        setEditing(service);
        form.setData({
            name: service.name,
            description: service.description ?? '',
            is_active: service.is_active,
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
        const url = editing ? `/app/konten/layanan/${editing.id}` : '/app/konten/layanan';
        form.post(url, { forceFormData: true, preserveScroll: true, onSuccess: () => resetForm() });
    }

    async function destroy(service: BndService) {
        const ok = await confirm({
            title: 'Hapus Layanan?',
            description: `Layanan "${service.name}" akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Layanan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/layanan/${service.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Layanan">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Layanan</Heading>
                    <Text type="body" color="secondary">
                        Layanan yang ditampilkan di website {tenant.company_name}.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Layanan hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>{editing ? `Edit Layanan: ${editing.name}` : 'Tambah Layanan'}</Heading>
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
                        label="Nama Layanan"
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        placeholder="Konsultasi Bisnis"
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                    />
                    <TextArea
                        label="Deskripsi Layanan"
                        value={form.data.description}
                        onChange={(value) => form.setData('description', value)}
                        placeholder="Jelaskan layanan ini dan manfaatnya bagi pelanggan."
                        rows={4}
                        isOptional
                        isDisabled={!canEdit}
                        status={
                            form.errors.description ? { type: 'error', message: form.errors.description } : undefined
                        }
                    />
                    {editing?.image_url && (
                        <img
                            src={editing.image_url}
                            alt={editing.name}
                            className="h-24 w-40 rounded-xl border border-line object-cover"
                        />
                    )}
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <FileInput
                            label="Gambar Layanan"
                            value={form.data.image}
                            onChange={(files) => form.setData('image', files instanceof File ? files : null)}
                            accept="image/*"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.image ? { type: 'error', message: form.errors.image } : undefined}
                        />
                        <Switch
                            label="Layanan Aktif"
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Layanan' : 'Tambah Layanan'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                        {!editing && quotaFull && (
                            <Text type="supporting" color="secondary">
                                Kuota layanan penuh. Tambah add-on kuota di menu Langganan &amp; Tagihan.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Layanan</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={services}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada layanan"
                                    description="Tambahkan layanan pertama Anda di atas."
                                />
                            }
                            columns={[
                                {
                                    key: 'service',
                                    header: 'LAYANAN',
                                    width: proportional(1, { minWidth: 220 }),
                                    renderCell: (row: BndService) => (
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
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndService) => (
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
                                    renderCell: (row: BndService) => {
                                        const index = services.findIndex((service) => service.id === row.id);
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
                                                            `/app/konten/layanan/${row.id}/move`,
                                                            { direction: 'up' },
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                />
                                                <Button
                                                    label="Turun"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index >= services.length - 1}
                                                    onClick={() =>
                                                        router.post(
                                                            `/app/konten/layanan/${row.id}/move`,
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
