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
import SectionBlock from '../../components/SectionBlock';
import StatusText, { subscriptionStatusTones, tenantStatusTones } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import type { Paginator } from '../../types';

type TenantRow = {
    id: number;
    company_name: string;
    slug: string;
    site_path: string;
    owner_name: string;
    owner_email: string;
    status: string;
    status_label: string;
    package_name: string | null;
    subscription_state: string;
    subscription_label: string;
    ends_at: string | null;
    is_published: boolean;
    created_at: string | null;
};

type Props = {
    tenants: Paginator<TenantRow>;
    filters: { search: string; status: string };
};

export default function Tenants({ tenants, filters: initialFilters }: Props) {
    const [search, setSearch] = useState(initialFilters.search);
    const [status, setStatus] = useState(initialFilters.status);
    const hasFilter = Boolean(initialFilters.search || initialFilters.status);

    function apply() {
        const params: Record<string, string> = {};
        if (search) params.search = search;
        if (status) params.status = status;
        router.get('/superadmin/tenants', params, { preserveState: true, preserveScroll: true });
    }

    return (
        <AppLayout title="Kelola Tenant">
            <PageHeader
                title="Tenant"
                description="Semua perusahaan yang terdaftar di Nusantara Bisnis Digital."
                actions={<Button label="Tambah Admin Tenant" href="/superadmin/users/create" as={Link} />}
            />

            <FilterBar
                label="Filter tenant"
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Cari nama perusahaan atau slug…"
                selectors={[
                    {
                        label: 'Status',
                        value: status,
                        placeholder: 'Semua Status',
                        options: [
                            { value: 'active', label: 'Aktif' },
                            { value: 'suspended', label: 'Ditangguhkan' },
                            { value: 'terminated', label: 'Diakhiri' },
                        ],
                        onChange: setStatus,
                    },
                ]}
                onApply={apply}
                resetHref="/superadmin/tenants"
            />

            <SectionBlock title="Daftar Tenant" description={`${tenants.total} tenant terdaftar.`}>
                <Table
                    data={tenants.data}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title={hasFilter ? 'Tidak ada tenant yang cocok' : 'Belum ada tenant'}
                            description={
                                hasFilter
                                    ? 'Coba ubah kata kunci atau hapus filter untuk melihat semua tenant.'
                                    : 'Tenant yang mendaftar akan muncul di sini.'
                            }
                            isCompact
                            actions={
                                hasFilter ? (
                                    <Button label="Hapus Filter" size="sm" href="/superadmin/tenants" as={Link} />
                                ) : undefined
                            }
                        />
                    }
                    columns={[
                        {
                            key: 'tenant',
                            header: 'PERUSAHAAN',
                            width: proportional(1.4, { minWidth: 170 }),
                            renderCell: (row: TenantRow) => (
                                <VStack gap={0}>
                                    <AstryxLink href={`/superadmin/tenants/${row.id}`} as={Link} type="body">
                                        {row.company_name}
                                    </AstryxLink>
                                    <Text type="supporting" color="secondary" className="break-all">
                                        {row.site_path}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'pemilik',
                            header: 'PEMILIK',
                            width: proportional(1.2, { minWidth: 150 }),
                            renderCell: (row: TenantRow) => (
                                <VStack gap={0}>
                                    <Text type="body">{row.owner_name || '-'}</Text>
                                    <Text type="supporting" color="secondary" className="break-all">
                                        {row.owner_email || '-'}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(120),
                            renderCell: (row: TenantRow) => (
                                <StatusText label={row.status_label} tone={tenantStatusTones[row.status] ?? 'neutral'} />
                            ),
                        },
                        {
                            key: 'paket',
                            header: 'PAKET',
                            width: pixel(105),
                            renderCell: (row: TenantRow) => row.package_name ?? '-',
                        },
                        {
                            key: 'langganan',
                            header: 'LANGGANAN',
                            width: pixel(155),
                            renderCell: (row: TenantRow) => (
                                <VStack gap={0}>
                                    <StatusText
                                        label={row.subscription_label}
                                        tone={subscriptionStatusTones[row.subscription_state] ?? 'neutral'}
                                    />
                                    {row.ends_at && (
                                        <Text type="supporting" color="secondary">
                                            s/d {row.ends_at}
                                        </Text>
                                    )}
                                </VStack>
                            ),
                        },
                        {
                            key: 'publikasi',
                            header: 'WEBSITE',
                            width: pixel(130),
                            renderCell: (row: TenantRow) => (
                                <StatusText
                                    label={row.is_published ? 'Terpublikasi' : 'Draft'}
                                    tone={row.is_published ? 'success' : 'neutral'}
                                />
                            ),
                        },
                        {
                            key: 'terdaftar',
                            header: 'TERDAFTAR',
                            width: pixel(155),
                            renderCell: (row: TenantRow) => row.created_at ?? '-',
                        },
                    ]}
                />
            </SectionBlock>

            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                <Text type="supporting" color="secondary">
                    Menampilkan {tenants.data.length} dari {tenants.total} tenant.
                </Text>
                <PaginationBar paginator={tenants} />
            </HStack>
        </AppLayout>
    );
}
