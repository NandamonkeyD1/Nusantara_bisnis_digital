import { useEffect, useRef, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PaginationBar from '../../../components/PaginationBar';
import AppLayout from '../../../layouts/AppLayout';
import type { BndSeminar, BndSeminarRegistration, BndTenant, Paginator } from '../../../types';

type Props = {
    tenant: BndTenant;
    seminar: BndSeminar;
    registrations: Paginator<BndSeminarRegistration>;
    q: string;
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

function waLink(whatsapp: string): string {
    return `https://wa.me/${whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62')}`;
}

export default function Peserta({ tenant, seminar, registrations, q }: Props) {
    const [search, setSearch] = useState(q);
    const firstRender = useRef(true);

    // Pencarian debounce: ketik → GET ?q= tanpa reload penuh.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        const timer = setTimeout(() => {
            router.get(`/app/seminar/${seminar.id}/peserta`, search ? { q: search } : {}, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        }, 400);
        return () => clearTimeout(timer);
    }, [search, seminar.id]);

    const status = !seminar.is_open
        ? { label: 'Tutup', variant: 'neutral' as const }
        : seminar.is_full
          ? { label: 'Penuh', variant: 'warning' as const }
          : { label: 'Buka', variant: 'success' as const };

    return (
        <AppLayout title={`Peserta Seminar: ${seminar.title}`}>
            <VStack gap={3}>
                <HStack gap={2} wrap="wrap">
                    <Button
                        label="← Kembali ke Daftar Seminar"
                        size="sm"
                        variant="ghost"
                        href="/app/seminar"
                        as={Link}
                    />
                </HStack>
                <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                    <VStack gap={1}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                            <Heading level={1}>{seminar.title}</Heading>
                            <Badge label={status.label} variant={status.variant} />
                        </HStack>
                        <Text type="body" color="secondary">
                            {formatDateTime(seminar.starts_at)}
                            {seminar.ends_at ? ` s.d. ${formatDateTime(seminar.ends_at)}` : ''}
                            {seminar.location ? ` · ${seminar.location}` : ''} · {tenant.company_name}
                        </Text>
                        <Text type="body" color="secondary">
                            Terdaftar {seminar.registered_count} dari kuota {seminar.quota} peserta
                            {seminar.is_full ? ' — kuota penuh.' : ` — sisa ${seminar.remaining} kursi.`}
                        </Text>
                    </VStack>
                    {/* Export CSV: anchor biasa agar browser mengunduh file,
                        bukan navigasi Inertia. */}
                    <Button label="Export CSV" variant="secondary" href={`/app/seminar/${seminar.id}/export`} />
                </HStack>
            </VStack>

            <Card padding={5}>
                <HStack gap={3} vAlign="end" wrap="wrap">
                    <VStack gap={0} className="min-w-56 flex-1">
                        <TextInput
                            label="Cari Peserta"
                            type="search"
                            value={search}
                            onChange={setSearch}
                            placeholder="Nama, usaha, WhatsApp, atau email…"
                            hasClear
                        />
                    </VStack>
                    <Text type="supporting" color="secondary">
                        Menampilkan {registrations.data.length} dari {registrations.total} peserta
                        {q ? ` untuk pencarian “${q}”` : ''}.
                    </Text>
                </HStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0} className="overflow-x-auto">
                    <Table
                        data={registrations.data}
                        idKey="id"
                        hasHover
                        emptyState={
                            <EmptyState
                                title={q ? 'Peserta tidak ditemukan' : 'Belum ada peserta'}
                                description={
                                    q
                                        ? `Tidak ada peserta yang cocok dengan pencarian “${q}”. Coba kata kunci lain.`
                                        : 'Peserta yang mendaftar melalui bubble pendaftaran di website akan muncul di sini.'
                                }
                            />
                        }
                        columns={[
                            {
                                key: 'name',
                                header: 'NAMA',
                                width: proportional(1.1, { minWidth: 180 }),
                                renderCell: (row: BndSeminarRegistration) => (
                                    <Text type="body" weight="semibold">
                                        {row.name}
                                    </Text>
                                ),
                            },
                            {
                                key: 'business_name',
                                header: 'USAHA',
                                width: proportional(1, { minWidth: 160 }),
                                renderCell: (row: BndSeminarRegistration) => row.business_name,
                            },
                            {
                                key: 'address',
                                header: 'ALAMAT',
                                width: proportional(1.4, { minWidth: 220 }),
                                renderCell: (row: BndSeminarRegistration) => (
                                    <Text type="body" maxLines={3}>
                                        {row.address}
                                    </Text>
                                ),
                            },
                            {
                                key: 'whatsapp',
                                header: 'WHATSAPP',
                                width: pixel(180),
                                renderCell: (row: BndSeminarRegistration) => (
                                    <Button
                                        label={row.whatsapp}
                                        size="sm"
                                        variant="ghost"
                                        href={waLink(row.whatsapp)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    />
                                ),
                            },
                            {
                                key: 'email',
                                header: 'EMAIL',
                                width: proportional(1.1, { minWidth: 200 }),
                                renderCell: (row: BndSeminarRegistration) => (
                                    <Button label={row.email} size="sm" variant="ghost" href={`mailto:${row.email}`} />
                                ),
                            },
                            {
                                key: 'created_at',
                                header: 'TERDAFTAR',
                                width: pixel(190),
                                renderCell: (row: BndSeminarRegistration) => formatDateTime(row.created_at),
                            },
                        ]}
                    />
                </VStack>
            </Card>

            <PaginationBar paginator={registrations} />
        </AppLayout>
    );
}
