import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import StatCard, { statIcons } from '../../components/StatCard';
import StatusText, { invoiceStatusTones, subscriptionStatusTones } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';

type MonthRow = {
    month: string;
    revenue: number;
    revenue_label: string;
    invoices_verified: number;
};

type PackageRow = {
    name: string;
    active_subscriptions: number;
    revenue: number;
    revenue_label: string;
};

type StatusRow = {
    status: string;
    label: string;
    count: number;
};

type Props = {
    months: MonthRow[];
    packages: PackageRow[];
    invoice_statuses: StatusRow[];
    subscription_statuses: StatusRow[];
    tenants_total: number;
    revenue_total_label: string;
    mrr_label: string;
};

const MONTH_NAMES = [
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

function monthLabel(value: string): string {
    const [year, month] = value.split('-');
    const name = MONTH_NAMES[Number(month) - 1];
    return name ? `${name} ${year}` : value;
}

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
    // Nilai 0 harus tampil 0% (bar minimum hanya untuk nilai > 0 agar
    // bar kecil tetap terlihat, tanpa mengarang pendapatan).
    const pct = max > 0 && value > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
    return (
        <ProgressBar
            value={pct}
            label={`${label}: ${pct}% dari nilai terbesar`}
            isLabelHidden
            hasValueLabel
            formatValueLabel={(current) => `${current}%`}
        />
    );
}

export default function Reports({
    months,
    packages,
    invoice_statuses,
    subscription_statuses,
    tenants_total,
    revenue_total_label,
    mrr_label,
}: Props) {
    const maxMonthRevenue = Math.max(0, ...months.map((row) => row.revenue));
    const maxPackageRevenue = Math.max(0, ...packages.map((row) => row.revenue));
    const maxInvoiceCount = Math.max(0, ...invoice_statuses.map((row) => row.count));
    const maxSubscriptionCount = Math.max(0, ...subscription_statuses.map((row) => row.count));

    return (
        <AppLayout title="Laporan">
            <PageHeader
                title="Laporan"
                description="Pendapatan dari invoice terverifikasi dan sebaran status langganan."
            />

            <Grid columns={{ minWidth: 240, max: 3 }} gap={5}>
                <StatCard
                    label="Total Tenant"
                    value={String(tenants_total)}
                    note="Seluruh tenant terdaftar"
                    tone="blue"
                    icon={statIcons.users}
                />
                <StatCard
                    label="Total Pendapatan"
                    value={revenue_total_label}
                    note="Akumulasi invoice terverifikasi"
                    tone="green"
                    icon={statIcons.chart}
                />
                <StatCard
                    label="MRR"
                    value={mrr_label}
                    note="Pendapatan bulanan berulang dari langganan aktif"
                    tone="purple"
                    icon={statIcons.chart}
                />
            </Grid>

            <SectionBlock title="Pendapatan 6 Bulan Terakhir" description="Invoice terverifikasi per bulan.">
                <Table
                    data={months}
                    idKey="month"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Belum ada data pendapatan"
                            description="Pendapatan akan muncul setelah ada invoice terverifikasi."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'bulan',
                            header: 'BULAN',
                            width: proportional(1, { minWidth: 160 }),
                            renderCell: (row: MonthRow) => monthLabel(row.month),
                        },
                        {
                            key: 'pendapatan',
                            header: 'PENDAPATAN',
                            width: pixel(170),
                            align: 'end',
                            renderCell: (row: MonthRow) => row.revenue_label,
                        },
                        {
                            key: 'invoice',
                            header: 'INVOICE TERVERIFIKASI',
                            width: pixel(205),
                            align: 'end',
                            renderCell: (row: MonthRow) => String(row.invoices_verified),
                        },
                        {
                            key: 'grafik',
                            header: 'GRAFIK',
                            width: pixel(220),
                            renderCell: (row: MonthRow) => (
                                <Bar value={row.revenue} max={maxMonthRevenue} label={`Pendapatan ${monthLabel(row.month)}`} />
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <SectionBlock title="Pendapatan per Paket" description="Kontribusi setiap paket terhadap pendapatan.">
                <Table
                    data={packages}
                    idKey={(row: PackageRow) => row.name}
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Belum ada paket"
                            description="Paket yang dibuat Super Admin akan muncul di sini."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'paket',
                            header: 'PAKET',
                            width: proportional(1, { minWidth: 180 }),
                            renderCell: (row: PackageRow) => row.name,
                        },
                        {
                            key: 'langganan',
                            header: 'LANGGANAN AKTIF',
                            width: pixel(170),
                            align: 'end',
                            renderCell: (row: PackageRow) => String(row.active_subscriptions),
                        },
                        {
                            key: 'pendapatan',
                            header: 'PENDAPATAN',
                            width: pixel(170),
                            align: 'end',
                            renderCell: (row: PackageRow) => row.revenue_label,
                        },
                        {
                            key: 'grafik',
                            header: 'GRAFIK',
                            width: pixel(220),
                            renderCell: (row: PackageRow) => (
                                <Bar value={row.revenue} max={maxPackageRevenue} label={`Pendapatan paket ${row.name}`} />
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <Grid columns={{ minWidth: 380, max: 2 }} gap={5}>
                <SectionBlock title="Status Invoice" description="Sebaran invoice menurut status pembayaran.">
                    <Table
                        data={invoice_statuses}
                        idKey="status"
                        hasHover
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Belum ada invoice"
                                description="Invoice dari pembelian tenant akan muncul di sini."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: proportional(1.2, { minWidth: 200 }),
                                renderCell: (row: StatusRow) => (
                                    <StatusText
                                        label={row.label}
                                        tone={invoiceStatusTones[row.status] ?? subscriptionStatusTones[row.status] ?? 'neutral'}
                                    />
                                ),
                            },
                            {
                                key: 'jumlah',
                                header: 'JUMLAH',
                                width: pixel(120),
                                align: 'end',
                                renderCell: (row: StatusRow) => String(row.count),
                            },
                            {
                                key: 'grafik',
                                header: 'GRAFIK',
                                width: pixel(190),
                                renderCell: (row: StatusRow) => (
                                    <Bar value={row.count} max={maxInvoiceCount} label={`Invoice ${row.label}`} />
                                ),
                            },
                        ]}
                    />
                </SectionBlock>

                <SectionBlock title="Status Langganan" description="Sebaran tenant menurut status langganan.">
                    <Table
                        data={subscription_statuses}
                        idKey="status"
                        hasHover
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Belum ada langganan"
                                description="Langganan tenant akan muncul setelah tenant mendaftar."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: proportional(1.2, { minWidth: 200 }),
                                renderCell: (row: StatusRow) => (
                                    <StatusText
                                        label={row.label}
                                        tone={subscriptionStatusTones[row.status] ?? invoiceStatusTones[row.status] ?? 'neutral'}
                                    />
                                ),
                            },
                            {
                                key: 'jumlah',
                                header: 'JUMLAH',
                                width: pixel(120),
                                align: 'end',
                                renderCell: (row: StatusRow) => String(row.count),
                            },
                            {
                                key: 'grafik',
                                header: 'GRAFIK',
                                width: pixel(190),
                                renderCell: (row: StatusRow) => (
                                    <Bar value={row.count} max={maxSubscriptionCount} label={`Langganan ${row.label}`} />
                                ),
                            },
                        ]}
                    />
                </SectionBlock>
            </Grid>
        </AppLayout>
    );
}
