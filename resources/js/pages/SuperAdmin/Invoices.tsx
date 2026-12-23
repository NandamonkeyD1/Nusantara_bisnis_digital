import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import FilterBar from '../../components/FilterBar';
import PageHeader from '../../components/PageHeader';
import PaginationBar from '../../components/PaginationBar';
import PriceTag from '../../components/PriceTag';
import SectionBlock from '../../components/SectionBlock';
import StatusText, { invoiceStatusTones } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import type { BndInvoice, Paginator } from '../../types';

type Props = {
    invoices: Paginator<BndInvoice>;
    filters: { status: string; search: string };
};

export default function Invoices({ invoices, filters: initialFilters }: Props) {
    const [status, setStatus] = useState(initialFilters.status);
    const [search, setSearch] = useState(initialFilters.search);
    const hasFilter = Boolean(initialFilters.status || initialFilters.search);

    function apply() {
        const params: Record<string, string> = {};
        if (status) params.status = status;
        if (search) params.search = search;
        router.get('/superadmin/invoices', params, { preserveState: true, preserveScroll: true });
    }

    return (
        <AppLayout title="Kelola Invoice">
            <PageHeader
                title="Invoice"
                description="Periksa bukti pembayaran tenant dan verifikasi langganan yang masuk."
                actions={
                    <Button
                        label="Antrean Verifikasi"
                        variant="secondary"
                        href="/superadmin/invoices?status=waiting_verification"
                        as={Link}
                    />
                }
            />

            <FilterBar
                label="Filter invoice"
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Cari nomor invoice…"
                selectors={[
                    {
                        label: 'Status',
                        value: status,
                        placeholder: 'Semua Status',
                        options: [
                            { value: 'pending_payment', label: 'Menunggu Pembayaran' },
                            { value: 'waiting_verification', label: 'Menunggu Verifikasi' },
                            { value: 'verified', label: 'Terverifikasi' },
                            { value: 'rejected', label: 'Ditolak' },
                            { value: 'expired', label: 'Kedaluwarsa' },
                            { value: 'refunded', label: 'Refund' },
                        ],
                        onChange: setStatus,
                    },
                ]}
                onApply={apply}
                resetHref="/superadmin/invoices"
            />

            <SectionBlock title="Daftar Invoice" description={`${invoices.total} invoice tercatat.`}>
                <Table
                    data={invoices.data}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title={hasFilter ? 'Tidak ada invoice yang cocok' : 'Belum ada invoice'}
                            description={
                                hasFilter
                                    ? 'Coba ubah filter untuk melihat invoice lain.'
                                    : 'Invoice dari pembelian tenant akan muncul di sini.'
                            }
                            isCompact
                            actions={
                                hasFilter ? (
                                    <Button label="Hapus Filter" size="sm" href="/superadmin/invoices" as={Link} />
                                ) : undefined
                            }
                        />
                    }
                    columns={[
                        {
                            key: 'invoice',
                            header: 'INVOICE',
                            width: proportional(1.3, { minWidth: 220 }),
                            renderCell: (row: BndInvoice) => (
                                <VStack gap={0}>
                                    <AstryxLink href={`/superadmin/invoices/${row.id}`} as={Link} type="body">
                                        {row.number}
                                    </AstryxLink>
                                    <Text type="supporting" color="secondary">
                                        {row.items.length} item
                                        {row.created_at ? ` · ${row.created_at}` : ''}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'perusahaan',
                            header: 'PERUSAHAAN',
                            width: proportional(1, { minWidth: 180 }),
                            renderCell: (row: BndInvoice) => row.company_name ?? '-',
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(200),
                            renderCell: (row: BndInvoice) => (
                                <StatusText label={row.status_label} tone={invoiceStatusTones[row.status] ?? 'neutral'} />
                            ),
                        },
                        {
                            key: 'total',
                            header: 'TOTAL',
                            width: pixel(150),
                            align: 'end',
                            renderCell: (row: BndInvoice) => <PriceTag amount={row.total_label} size="sm" />,
                        },
                        {
                            key: 'jatuh_tempo',
                            header: 'JATUH TEMPO',
                            width: pixel(140),
                            renderCell: (row: BndInvoice) => row.due_at ?? '-',
                        },
                        {
                            key: 'bukti',
                            header: 'BUKTI BAYAR',
                            width: pixel(150),
                            renderCell: (row: BndInvoice) => (
                                <StatusText
                                    label={row.proof_url ? 'Terunggah' : 'Belum ada'}
                                    tone={row.proof_url ? 'accent' : 'neutral'}
                                />
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                <Text type="supporting" color="secondary">
                    Menampilkan {invoices.data.length} dari {invoices.total} invoice.
                </Text>
                <PaginationBar paginator={invoices} />
            </HStack>
        </AppLayout>
    );
}
