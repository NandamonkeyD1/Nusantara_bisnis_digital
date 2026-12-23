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
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndEntitlement, BndTenant, BndTestimonial } from '../../types';

type Props = {
    tenant: BndTenant;
    testimonials: BndTestimonial[];
    entitlement: BndEntitlement;
};

function stars(rating: number): string {
    const safe = Math.min(5, Math.max(0, rating));
    return `${'★'.repeat(safe)}${'☆'.repeat(5 - safe)}`;
}

export default function Testimonials({ tenant, testimonials, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const quota = entitlement.quotas.find((item) => item.key === 'testimonials');
    const quotaFull = quota ? quota.used >= quota.limit : false;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndTestimonial | null>(null);

    const form = useForm({
        name: '',
        content: '',
        rating: 5,
        is_published: true,
        photo: null as File | null,
    });

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(testimonial: BndTestimonial) {
        setEditing(testimonial);
        form.setData({
            name: testimonial.name,
            content: testimonial.content,
            rating: testimonial.rating,
            is_published: testimonial.is_published,
            photo: null,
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
        const url = editing ? `/app/konten/testimoni/${editing.id}` : '/app/konten/testimoni';
        form.post(url, { forceFormData: true, preserveScroll: true, onSuccess: () => resetForm() });
    }

    async function destroy(testimonial: BndTestimonial) {
        const ok = await confirm({
            title: 'Hapus Testimoni?',
            description: `Testimoni dari "${testimonial.name}" akan dihapus dari website Anda. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Testimoni',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/konten/testimoni/${testimonial.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Testimoni">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Testimoni</Heading>
                    <Text type="body" color="secondary">
                        Ulasan pelanggan {tenant.company_name} yang ditampilkan di website.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Testimoni hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Banner
                status="info"
                title="Testimoni diisi manual dari pelanggan asli"
                description="Salin ulasan asli dari pelanggan Anda (mis. dari WhatsApp atau Google) beserta izin mereka. Hindari membuat testimoni palsu agar kepercayaan pengunjung terjaga."
            />

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>{editing ? `Edit Testimoni: ${editing.name}` : 'Tambah Testimoni'}</Heading>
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
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5}>
                        <TextInput
                            label="Nama Pelanggan"
                            value={form.data.name}
                            onChange={(value) => form.setData('name', value)}
                            placeholder="Budi Santoso"
                            isRequired
                            isDisabled={!canEdit}
                            status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                        />
                        <Selector
                            label="Rating"
                            value={String(form.data.rating)}
                            options={[
                                { value: '5', label: '5 — Sangat Puas' },
                                { value: '4', label: '4 — Puas' },
                                { value: '3', label: '3 — Cukup' },
                                { value: '2', label: '2 — Kurang' },
                                { value: '1', label: '1 — Kecewa' },
                            ]}
                            onChange={(value) => form.setData('rating', Number(value ?? 5))}
                            isDisabled={!canEdit}
                            status={form.errors.rating ? { type: 'error', message: form.errors.rating } : undefined}
                        />
                    </Grid>
                    <TextArea
                        label="Isi Testimoni"
                        value={form.data.content}
                        onChange={(value) => form.setData('content', value)}
                        placeholder="Pelayanan cepat dan hasilnya memuaskan. Sangat direkomendasikan!"
                        rows={4}
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.content ? { type: 'error', message: form.errors.content } : undefined}
                    />
                    {editing?.photo_url && (
                        <img
                            src={editing.photo_url}
                            alt={editing.name}
                            className="h-20 w-20 rounded-xl border border-line object-cover"
                        />
                    )}
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <FileInput
                            label="Foto Pelanggan"
                            value={form.data.photo}
                            onChange={(files) => form.setData('photo', files instanceof File ? files : null)}
                            accept="image/*"
                            isOptional
                            isDisabled={!canEdit}
                            status={form.errors.photo ? { type: 'error', message: form.errors.photo } : undefined}
                        />
                        <Switch
                            label="Terbitkan Testimoni"
                            value={form.data.is_published}
                            onChange={(checked) => form.setData('is_published', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Testimoni' : 'Tambah Testimoni'}
                            variant="primary"
                            isLoading={form.processing}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                        {!editing && quotaFull && (
                            <Text type="supporting" color="secondary">
                                Kuota testimoni penuh. Tambah add-on kuota di menu Langganan &amp; Tagihan.
                            </Text>
                        )}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Testimoni</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={testimonials}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada testimoni"
                                    description="Tambahkan testimoni pelanggan pertama Anda di atas."
                                />
                            }
                            columns={[
                                {
                                    key: 'name',
                                    header: 'PELANGGAN',
                                    width: proportional(1, { minWidth: 152 }),
                                    renderCell: (row: BndTestimonial) => (
                                        <HStack gap={3} vAlign="center">
                                            {row.photo_url && (
                                                <img
                                                    src={row.photo_url}
                                                    alt={row.name}
                                                    className="h-12 w-12 shrink-0 rounded-full border border-line object-cover"
                                                />
                                            )}
                                            <Text type="body" weight="semibold">
                                                {row.name}
                                            </Text>
                                        </HStack>
                                    ),
                                },
                                {
                                    key: 'content',
                                    header: 'TESTIMONI',
                                    width: proportional(1, { minWidth: 152 }),
                                    renderCell: (row: BndTestimonial) => (
                                        <Text type="body" maxLines={3}>
                                            {row.content}
                                        </Text>
                                    ),
                                },
                                {
                                    key: 'rating',
                                    header: 'RATING',
                                    width: proportional(1, { minWidth: 116 }),
                                    renderCell: (row: BndTestimonial) => (
                                        <VStack gap={0}>
                                            <Text type="body" weight="semibold">
                                                {stars(row.rating)}
                                            </Text>
                                            <Text type="supporting" color="secondary">
                                                {row.rating} dari 5
                                            </Text>
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndTestimonial) => (
                                        <Badge
                                            label={row.is_published ? 'Terbit' : 'Draf'}
                                            variant={row.is_published ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 170 }),
                                    renderCell: (row: BndTestimonial) => {
                                        const index = testimonials.findIndex((item) => item.id === row.id);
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
                                                            `/app/konten/testimoni/${row.id}/move`,
                                                            { direction: 'up' },
                                                            { preserveScroll: true },
                                                        )
                                                    }
                                                />
                                                <Button
                                                    label="Turun"
                                                    size="sm"
                                                    variant="ghost"
                                                    isDisabled={!canEdit || index >= testimonials.length - 1}
                                                    onClick={() =>
                                                        router.post(
                                                            `/app/konten/testimoni/${row.id}/move`,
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
