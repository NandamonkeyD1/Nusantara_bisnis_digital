import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../../lib/toast';
import type { BndEntitlement, BndSeminar, BndSeminarSettings, BndTenant } from '../../../types';

type Props = {
    tenant: BndTenant;
    seminars: BndSeminar[];
    settings: BndSeminarSettings;
    entitlement: BndEntitlement;
};

const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

/** "2026-12-20 09:00" / ISO → "20 Desember 2026, 09.00" tanpa geser zona waktu. */
function formatDateTime(value: string | null): string {
    if (!value) {
        return '—';
    }
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (!match) {
        return value.slice(0, 16);
    }
    const [, year, month, day, hour, minute] = match;
    return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}, ${hour}.${minute}`;
}

/** Nilai backend → format DateTimeInput (YYYY-MM-DDTHH:MM). */
function toInputValue(value: string | null): string {
    return value ? value.replace(' ', 'T').slice(0, 16) : '';
}

/** String form (YYYY-MM-DDTHH:MM) → tipe branded DateTimeInput. */
function isoOrUndefined(value: string): ISODateTimeString | undefined {
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) ? (value as ISODateTimeString) : undefined;
}

function statusBadge(seminar: BndSeminar) {
    if (!seminar.is_open) {
        return <Badge label="Tutup" variant="neutral" />;
    }
    if (seminar.is_full) {
        return <Badge label="Penuh" variant="warning" />;
    }
    return <Badge label="Buka" variant="success" />;
}

export default function Index({ tenant, seminars, settings, entitlement }: Props) {
    const canEdit = entitlement.can_edit;
    const confirm = useConfirm();
    const toast = useAppToast();
    const [editing, setEditing] = useState<BndSeminar | null>(null);

    const settingsForm = useForm({
        seminar_enabled: settings.seminar_enabled,
        seminar_bubble_enabled: settings.seminar_bubble_enabled,
        seminar_bubble_label: settings.seminar_bubble_label,
    });

    const form = useForm({
        title: '',
        description: '',
        location: '',
        starts_at: '',
        ends_at: '',
        quota: 50,
        is_open: true,
    });

    function saveSettings() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengubah pengaturan seminar.');
            return;
        }
        settingsForm.post('/app/seminar/pengaturan', { preserveScroll: true });
    }

    function resetForm() {
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function startEdit(seminar: BndSeminar) {
        setEditing(seminar);
        form.setData({
            title: seminar.title,
            description: seminar.description ?? '',
            location: seminar.location ?? '',
            starts_at: toInputValue(seminar.starts_at),
            ends_at: toInputValue(seminar.ends_at),
            quota: seminar.quota,
            is_open: seminar.is_open,
        });
        form.clearErrors();
    }

    function submit() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengelola seminar.');
            return;
        }
        const url = editing ? `/app/seminar/${editing.id}` : '/app/seminar';
        form.post(url, { preserveScroll: true, onSuccess: () => resetForm() });
    }

    async function destroy(seminar: BndSeminar) {
        const ok = await confirm({
            title: 'Hapus Seminar?',
            description: `Seminar "${seminar.title}" beserta ${seminar.registered_count} data pendaftarnya akan dihapus. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Seminar',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        if (editing?.id === seminar.id) {
            resetForm();
        }
        router.delete(`/app/seminar/${seminar.id}`, { preserveScroll: true });
    }

    return (
        <AppLayout title="Seminar">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Seminar</Heading>
                    <Text type="body" color="secondary">
                        Kelola seminar {tenant.company_name} dan pendaftaran pesertanya melalui website.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Seminar hanya dapat diubah saat langganan aktif. Data peserta tetap dapat dilihat dan diekspor."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>Pengaturan Pendaftaran Seminar</Heading>
                        <Text type="supporting" color="secondary">
                            Tombol melayang (bubble) pendaftaran tampil di website Anda selama ada seminar yang dibuka
                            dan kuotanya belum penuh.
                        </Text>
                    </VStack>
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <Switch
                            label="Aktifkan Fitur Seminar"
                            value={settingsForm.data.seminar_enabled}
                            onChange={(checked) => settingsForm.setData('seminar_enabled', checked)}
                            isDisabled={!canEdit}
                        />
                        <Switch
                            label="Tampilkan Bubble Pendaftaran"
                            value={settingsForm.data.seminar_bubble_enabled}
                            onChange={(checked) => settingsForm.setData('seminar_bubble_enabled', checked)}
                            isDisabled={!canEdit || !settingsForm.data.seminar_enabled}
                        />
                    </Grid>
                    <TextInput
                        label="Teks Bubble Pendaftaran"
                        value={settingsForm.data.seminar_bubble_label}
                        onChange={(value) => settingsForm.setData('seminar_bubble_label', value)}
                        placeholder="Pendaftaran peserta"
                        isDisabled={!canEdit || !settingsForm.data.seminar_enabled}
                        status={
                            settingsForm.errors.seminar_bubble_label
                                ? { type: 'error', message: settingsForm.errors.seminar_bubble_label }
                                : undefined
                        }
                    />
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label="Simpan Pengaturan"
                            variant="primary"
                            isLoading={settingsForm.processing}
                            isDisabled={!canEdit}
                            onClick={saveSettings}
                        />
                    </HStack>
                </VStack>
            </Card>

            <Card padding={5}>
                <VStack gap={4}>
                    <Heading level={3}>{editing ? `Edit Seminar: ${editing.title}` : 'Tambah Seminar'}</Heading>
                    <TextInput
                        label="Judul Seminar"
                        value={form.data.title}
                        onChange={(value) => form.setData('title', value)}
                        placeholder="Seminar Digital Marketing untuk UMKM"
                        isRequired
                        isDisabled={!canEdit}
                        status={form.errors.title ? { type: 'error', message: form.errors.title } : undefined}
                    />
                    <TextArea
                        label="Deskripsi"
                        value={form.data.description}
                        onChange={(value) => form.setData('description', value)}
                        placeholder="Materi, pembicara, dan manfaat mengikuti seminar ini."
                        rows={3}
                        isOptional
                        isDisabled={!canEdit}
                        status={
                            form.errors.description ? { type: 'error', message: form.errors.description } : undefined
                        }
                    />
                    <TextInput
                        label="Lokasi"
                        value={form.data.location}
                        onChange={(value) => form.setData('location', value)}
                        placeholder="Aula Kantor Kecamatan / Online via Zoom"
                        isOptional
                        isDisabled={!canEdit}
                        status={form.errors.location ? { type: 'error', message: form.errors.location } : undefined}
                    />
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <DateTimeInput
                            label="Waktu Mulai"
                            value={isoOrUndefined(form.data.starts_at)}
                            onChange={(value) => form.setData('starts_at', value ?? '')}
                            isRequired
                            isDisabled={!canEdit}
                            status={
                                form.errors.starts_at ? { type: 'error', message: form.errors.starts_at } : undefined
                            }
                        />
                        <DateTimeInput
                            label="Waktu Selesai"
                            value={isoOrUndefined(form.data.ends_at)}
                            onChange={(value) => form.setData('ends_at', value ?? '')}
                            isOptional
                            hasClear
                            isDisabled={!canEdit}
                            status={form.errors.ends_at ? { type: 'error', message: form.errors.ends_at } : undefined}
                        />
                    </Grid>
                    <Grid columns={{ minWidth: 240, max: 2 }} gap={5} align="start">
                        <NumberInput
                            label="Kuota Peserta"
                            min={1}
                            value={form.data.quota}
                            onChange={(value) => form.setData('quota', value)}
                            isRequired
                            isDisabled={!canEdit}
                            status={form.errors.quota ? { type: 'error', message: form.errors.quota } : undefined}
                        />
                        <Switch
                            label="Pendaftaran Dibuka"
                            value={form.data.is_open}
                            onChange={(checked) => form.setData('is_open', checked)}
                            isDisabled={!canEdit}
                        />
                    </Grid>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        <Button
                            label={editing ? 'Simpan Seminar' : 'Tambah Seminar'}
                            variant="primary"
                            isLoading={form.processing}
                            isDisabled={!canEdit}
                            onClick={submit}
                        />
                        {editing && <Button label="Batal Edit" variant="secondary" onClick={resetForm} />}
                    </HStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Daftar Seminar</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={seminars}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada seminar"
                                    description="Tambahkan seminar pertama Anda pada formulir di atas, lalu buka pendaftarannya agar bubble pendaftaran tampil di website."
                                />
                            }
                            columns={[
                                {
                                    key: 'title',
                                    header: 'SEMINAR',
                                    width: proportional(1.4, { minWidth: 220 }),
                                    renderCell: (row: BndSeminar) => (
                                        <VStack gap={0}>
                                            <Text type="body" weight="semibold">
                                                {row.title}
                                            </Text>
                                            {row.description && (
                                                <Text type="supporting" color="secondary" maxLines={2}>
                                                    {row.description}
                                                </Text>
                                            )}
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'tanggal',
                                    header: 'TANGGAL',
                                    width: proportional(1, { minWidth: 200 }),
                                    renderCell: (row: BndSeminar) => (
                                        <VStack gap={0}>
                                            <Text type="body">{formatDateTime(row.starts_at)}</Text>
                                            {row.ends_at && (
                                                <Text type="supporting" color="secondary">
                                                    s.d. {formatDateTime(row.ends_at)}
                                                </Text>
                                            )}
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'location',
                                    header: 'LOKASI',
                                    width: proportional(1, { minWidth: 160 }),
                                    renderCell: (row: BndSeminar) => row.location ?? '—',
                                },
                                {
                                    key: 'quota',
                                    header: 'KUOTA',
                                    width: pixel(180),
                                    renderCell: (row: BndSeminar) => (
                                        <VStack gap={1}>
                                            <Text type="body" weight="semibold">
                                                {row.registered_count}/{row.quota} terisi
                                            </Text>
                                            <ProgressBar
                                                label={`Kuota ${row.title}`}
                                                value={row.registered_count}
                                                max={Math.max(row.quota, 1)}
                                                variant={row.is_full ? 'warning' : 'accent'}
                                            />
                                            <Text type="supporting" color="secondary">
                                                {row.is_full ? 'Kuota penuh' : `Sisa ${row.remaining} kursi`}
                                            </Text>
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: pixel(120),
                                    renderCell: (row: BndSeminar) => statusBadge(row),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 280 }),
                                    renderCell: (row: BndSeminar) => (
                                        <HStack gap={2} wrap="wrap">
                                            <Button
                                                label={`Peserta (${row.registered_count})`}
                                                size="sm"
                                                variant="secondary"
                                                href={`/app/seminar/${row.id}/peserta`}
                                                as={Link}
                                            />
                                            {/* Export CSV: anchor biasa agar browser mengunduh file,
                                                bukan navigasi Inertia. */}
                                            <Button
                                                label="Export CSV"
                                                size="sm"
                                                variant="ghost"
                                                href={`/app/seminar/${row.id}/export`}
                                            />
                                            <Button
                                                label="Edit"
                                                size="sm"
                                                variant="secondary"
                                                isDisabled={!canEdit}
                                                onClick={() => startEdit(row)}
                                            />
                                            <Button
                                                label="Hapus"
                                                size="sm"
                                                variant="destructive"
                                                isDisabled={!canEdit}
                                                onClick={() => void destroy(row)}
                                            />
                                        </HStack>
                                    ),
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
