import { Link } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PageHeader from '../../components/PageHeader';
import PriceTag from '../../components/PriceTag';
import SectionBlock from '../../components/SectionBlock';
import StatCard, { statIcons } from '../../components/StatCard';
import StatusText, { invoiceStatusTones, tenantStatusTones } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';

type Stats = {
    tenants_total: number;
    tenants_active: number;
    websites_published: number;
    trials: number;
    subscriptions_active: number;
    subscriptions_expired: number;
    invoices_waiting: number;
    invoices_pending: number;
    revenue_total_label: string;
    revenue_month_label: string;
    mrr_label: string;
};

type PopularRow = { name: string; count: number };

type RecentInvoice = {
    id: number;
    number: string;
    company_name: string;
    status: string;
    status_label: string;
    total_label: string;
    created_at: string | null;
};

type RecentTenant = {
    id: number;
    company_name: string;
    slug: string;
    status: string;
    created_at: string | null;
};

type Props = {
    stats: Stats;
    popular_packages: PopularRow[];
    popular_addons: PopularRow[];
    recent_invoices: RecentInvoice[];
    recent_tenants: RecentTenant[];
};

const tenantLabels: Record<string, string> = {
    active: 'Aktif',
    suspended: 'Ditangguhkan',
    terminated: 'Diakhiri',
};

export default function Dashboard({ stats, popular_packages, popular_addons, recent_invoices, recent_tenants }: Props) {
    const summaryRows = [
        { label: 'Total tenant terdaftar', value: String(stats.tenants_total) },
        { label: 'Tenant dalam masa trial', value: String(stats.trials) },
        { label: 'Langganan aktif', value: String(stats.subscriptions_active) },
        { label: 'Langganan kedaluwarsa', value: String(stats.subscriptions_expired) },
        { label: 'Invoice belum dibayar', value: String(stats.invoices_pending) },
        { label: 'Pendapatan 30 hari terakhir', value: stats.revenue_month_label },
        { label: 'Total pendapatan', value: stats.revenue_total_label },
    ];

    return (
        <AppLayout title="Dashboard Super Admin">
            <PageHeader
                title="Dashboard"
                description="Ringkasan tenant, langganan, dan pembayaran Nusantara Bisnis Digital."
                actions={
                    stats.invoices_waiting > 0 ? (
                        <Button
                            label={`${stats.invoices_waiting} Invoice Menunggu Verifikasi`}
                            href="/superadmin/invoices?status=waiting_verification"
                            as={Link}
                        />
                    ) : undefined
                }
            />

            <Grid columns={{ minWidth: 200, max: 4 }} gap={5}>
                <StatCard
                    label="Tenant Aktif"
                    value={String(stats.tenants_active)}
                    note={`dari ${stats.tenants_total} tenant terdaftar`}
                    tone="blue"
                    icon={statIcons.users}
                />
                <StatCard
                    label="MRR"
                    value={stats.mrr_label}
                    note="Pendapatan berulang bulanan"
                    tone="green"
                    icon={statIcons.chart}
                />
                <StatCard
                    label="Invoice Menunggu Verifikasi"
                    value={String(stats.invoices_waiting)}
                    note="Bukti pembayaran perlu diperiksa"
                    tone="gold"
                    icon={statIcons.check}
                    action={
                        stats.invoices_waiting > 0 ? (
                            <Button
                                label="Periksa Sekarang"
                                size="sm"
                                variant="ghost"
                                href="/superadmin/invoices?status=waiting_verification"
                                as={Link}
                            />
                        ) : undefined
                    }
                />
                <StatCard
                    label="Website Terpublikasi"
                    value={String(stats.websites_published)}
                    note="Website tenant yang sudah online"
                    tone="teal"
                    icon={statIcons.store}
                />
            </Grid>

            <Grid columns={{ minWidth: 420, max: 2 }} gap={5}>
                <SectionBlock
                    title="Invoice Terbaru"
                    action={<Button label="Lihat Semua" size="sm" variant="ghost" href="/superadmin/invoices" as={Link} />}
                >
                    <Table
                        data={recent_invoices}
                        idKey="id"
                        hasHover
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Belum ada invoice"
                                description="Invoice baru dari tenant akan muncul di sini."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'invoice',
                                header: 'INVOICE',
                                width: proportional(1, { minWidth: 165 }),
                                renderCell: (row: RecentInvoice) => (
                                    <VStack gap={0}>
                                        <AstryxLink href={`/superadmin/invoices/${row.id}`} as={Link} type="body">
                                            {row.number}
                                        </AstryxLink>
                                        <Text type="supporting" color="secondary">
                                            {row.company_name}
                                            {row.created_at ? ` · ${row.created_at}` : ''}
                                        </Text>
                                    </VStack>
                                ),
                            },
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: pixel(150),
                                renderCell: (row: RecentInvoice) => (
                                    <StatusText label={row.status_label} tone={invoiceStatusTones[row.status] ?? 'neutral'} />
                                ),
                            },
                            {
                                key: 'total',
                                header: 'TOTAL',
                                width: pixel(120),
                                align: 'end',
                                renderCell: (row: RecentInvoice) => <PriceTag amount={row.total_label} size="sm" />,
                            },
                        ]}
                    />
                </SectionBlock>

                <SectionBlock
                    title="Tenant Terbaru"
                    action={<Button label="Lihat Semua" size="sm" variant="ghost" href="/superadmin/tenants" as={Link} />}
                >
                    <Table
                        data={recent_tenants}
                        idKey="id"
                        hasHover
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Belum ada tenant"
                                description="Tenant yang mendaftar akan muncul di sini."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'tenant',
                                header: 'TENANT',
                                width: proportional(1, { minWidth: 165 }),
                                renderCell: (row: RecentTenant) => (
                                    <VStack gap={0}>
                                        <AstryxLink href={`/superadmin/tenants/${row.id}`} as={Link} type="body">
                                            {row.company_name}
                                        </AstryxLink>
                                        <Text type="supporting" color="secondary" className="break-all">
                                            /s/{row.slug}
                                            {row.created_at ? ` · ${row.created_at}` : ''}
                                        </Text>
                                    </VStack>
                                ),
                            },
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: pixel(130),
                                renderCell: (row: RecentTenant) => (
                                    <StatusText
                                        label={tenantLabels[row.status] ?? row.status}
                                        tone={tenantStatusTones[row.status] ?? 'neutral'}
                                    />
                                ),
                            },
                        ]}
                    />
                </SectionBlock>
            </Grid>

            <Grid columns={{ minWidth: 320, max: 3 }} gap={5}>
                <SectionBlock title="Ringkasan Platform">
                    <List hasDividers density="balanced">
                        {summaryRows.map((row) => (
                            <ListItem
                                key={row.label}
                                label={row.label}
                                endContent={
                                    <Text type="body" weight="semibold" hasTabularNumbers>
                                        {row.value}
                                    </Text>
                                }
                            />
                        ))}
                    </List>
                </SectionBlock>

                <SectionBlock title="Paket Populer">
                    <List hasDividers density="balanced">
                        {popular_packages.length === 0 ? (
                            <ListItem label="Belum ada paket aktif" />
                        ) : (
                            popular_packages.map((row) => (
                                <ListItem
                                    key={row.name}
                                    label={row.name}
                                    description={`${row.count} langganan aktif`}
                                    endContent={
                                        <Text type="body" weight="semibold" hasTabularNumbers>
                                            {row.count}
                                        </Text>
                                    }
                                />
                            ))
                        )}
                    </List>
                </SectionBlock>

                <SectionBlock title="Add-on Populer">
                    <List hasDividers density="balanced">
                        {popular_addons.length === 0 ? (
                            <ListItem label="Belum ada add-on aktif" />
                        ) : (
                            popular_addons.map((row) => (
                                <ListItem
                                    key={row.name}
                                    label={row.name}
                                    description={`${row.count} tenant aktif`}
                                    endContent={
                                        <Text type="body" weight="semibold" hasTabularNumbers>
                                            {row.count}
                                        </Text>
                                    }
                                />
                            ))
                        )}
                    </List>
                </SectionBlock>
            </Grid>

            <HStack gap={2} wrap="wrap">
                <Button label="Kelola Tenant" variant="secondary" href="/superadmin/tenants" as={Link} />
                <Button label="Lihat Laporan" variant="secondary" href="/superadmin/reports" as={Link} />
                <Button label="Pengaturan Platform" variant="secondary" href="/superadmin/settings" as={Link} />
            </HStack>
        </AppLayout>
    );
}
