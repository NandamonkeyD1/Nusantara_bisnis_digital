import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import FilterBar from '../../../components/FilterBar';
import PageHeader from '../../../components/PageHeader';
import PaginationBar from '../../../components/PaginationBar';
import SectionBlock from '../../../components/SectionBlock';
import StatusText, { type StatusTone } from '../../../components/StatusText';
import AppLayout from '../../../layouts/AppLayout';
import { useConfirm } from '../../../lib/toast';
import type { Paginator } from '../../../types';

type UserRow = {
    id: number;
    name: string;
    email: string;
    role: string;
    has_profile: boolean;
    created_at: string;
};

type Props = {
    users: Paginator<UserRow>;
    filters: { role: string; search: string };
};

const roleLabels: Record<string, { label: string; tone: StatusTone }> = {
    umkm: { label: 'Admin Tenant', tone: 'accent' },
    admin: { label: 'Admin Dinas (lama)', tone: 'warning' },
    super_admin: { label: 'Super Admin', tone: 'success' },
};

export default function Index({ users, filters: initialFilters }: Props) {
    const [role, setRole] = useState(initialFilters.role);
    const [search, setSearch] = useState(initialFilters.search);
    const hasFilter = Boolean(initialFilters.role || initialFilters.search);
    const confirm = useConfirm();

    function apply() {
        const params: Record<string, string> = {};
        if (role) params.role = role;
        if (search) params.search = search;
        router.get('/superadmin/users', params, { preserveState: true, preserveScroll: true });
    }

    async function destroy(row: UserRow) {
        const ok = await confirm({
            title: 'Hapus User?',
            description: `User "${row.name}" (${row.email}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus User',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/users/${row.id}`);
    }

    return (
        <AppLayout title="Kelola Users">
            <PageHeader
                title="Kelola Users"
                description="Akun Super Admin dan Admin Tenant yang dapat masuk ke Nusantara Bisnis Digital."
                actions={<Button label="Tambah User" href="/superadmin/users/create" as={Link} />}
            />

            <FilterBar
                label="Filter user"
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Cari nama atau email…"
                selectors={[
                    {
                        label: 'Role',
                        value: role,
                        placeholder: 'Semua Role',
                        options: [
                            { value: 'umkm', label: 'Admin Tenant' },
                            { value: 'admin', label: 'Admin Dinas (lama)' },
                            { value: 'super_admin', label: 'Super Admin' },
                        ],
                        onChange: setRole,
                    },
                ]}
                onApply={apply}
                resetHref="/superadmin/users"
            />

            <SectionBlock title="Daftar User" description={`${users.total} user terdaftar.`}>
                <Table
                    data={users.data}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title={hasFilter ? 'Tidak ada user yang cocok' : 'Belum ada user'}
                            description={
                                hasFilter
                                    ? 'Coba ubah kata kunci atau hapus filter untuk melihat semua user.'
                                    : 'User yang dibuat akan muncul di sini.'
                            }
                            isCompact
                            actions={
                                hasFilter ? (
                                    <Button label="Hapus Filter" size="sm" href="/superadmin/users" as={Link} />
                                ) : undefined
                            }
                        />
                    }
                    columns={[
                        {
                            key: 'user',
                            header: 'USER',
                            width: proportional(1.3, { minWidth: 220 }),
                            renderCell: (row: UserRow) => (
                                <VStack gap={0}>
                                    <AstryxLink href={`/superadmin/users/${row.id}/edit`} as={Link} type="body">
                                        {row.name}
                                    </AstryxLink>
                                    {row.has_profile && (
                                        <Text type="supporting" color="secondary">
                                            Memiliki profil UMKM
                                        </Text>
                                    )}
                                </VStack>
                            ),
                        },
                        {
                            key: 'email',
                            header: 'EMAIL',
                            width: proportional(1.2, { minWidth: 220 }),
                            renderCell: (row: UserRow) => row.email,
                        },
                        {
                            key: 'role',
                            header: 'ROLE',
                            width: pixel(190),
                            renderCell: (row: UserRow) => {
                                const roleInfo = roleLabels[row.role] ?? { label: row.role, tone: 'neutral' as const };
                                return <StatusText label={roleInfo.label} tone={roleInfo.tone} />;
                            },
                        },
                        {
                            key: 'terdaftar',
                            header: 'TERDAFTAR',
                            width: pixel(155),
                            renderCell: (row: UserRow) => row.created_at,
                        },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: pixel(180),
                            renderCell: (row: UserRow) => (
                                <HStack gap={2}>
                                    <Button
                                        label="Edit"
                                        size="sm"
                                        variant="secondary"
                                        href={`/superadmin/users/${row.id}/edit`}
                                        as={Link}
                                    />
                                    <Button
                                        label="Hapus"
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => void destroy(row)}
                                    />
                                </HStack>
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                <Text type="supporting" color="secondary">
                    Menampilkan {users.data.length} dari {users.total} user.
                </Text>
                <PaginationBar paginator={users} />
            </HStack>
        </AppLayout>
    );
}
