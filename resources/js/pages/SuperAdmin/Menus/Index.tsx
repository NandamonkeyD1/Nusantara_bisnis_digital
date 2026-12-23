import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PageHeader from '../../../components/PageHeader';
import SectionBlock from '../../../components/SectionBlock';
import StatusText from '../../../components/StatusText';
import AppLayout from '../../../layouts/AppLayout';
import { NAV_ICON_OPTIONS } from '../../../lib/nav';
import { useConfirm } from '../../../lib/toast';

type MenuRow = {
    id: number;
    key: string;
    label: string;
    path: string;
    icon: string | null;
    group_label: string | null;
    sort_order: number;
    is_active: boolean;
    role_access: { umkm: boolean; admin: boolean; super_admin: boolean };
};

type UserOption = { id: number; name: string; email: string; role: string };

type OverrideRow = {
    menu_id: number;
    key: string;
    label: string;
    role_default: boolean;
    override_access: boolean | null;
    effective: boolean;
};

type Props = {
    menus: MenuRow[];
    users: UserOption[];
    selectedUser: UserOption | null;
    overrides: OverrideRow[];
};

const roleLabels: Record<string, string> = {
    umkm: 'Admin Tenant',
    admin: 'Admin Dinas (lama)',
    super_admin: 'Super Admin',
};

function iconLabel(icon: string | null): string {
    return NAV_ICON_OPTIONS.find((option) => option.value === icon)?.label ?? 'Otomatis';
}

export default function Index({ menus, users, selectedUser, overrides }: Props) {
    const createForm = useForm({ key: '', label: '', path: '', icon: 'grid', group_label: '', sort_order: '0' });
    const editForm = useForm({ label: '', path: '', icon: 'grid', group_label: '', sort_order: '0', is_active: true });
    const [editing, setEditing] = useState<MenuRow | null>(null);
    const confirm = useConfirm();

    function toggleRole(menu: MenuRow, role: 'umkm' | 'admin' | 'super_admin', canAccess: boolean) {
        router.post(
            `/superadmin/menus/${menu.id}/role-access`,
            { role, can_access: canAccess },
            { preserveScroll: true },
        );
    }

    function openEdit(menu: MenuRow) {
        setEditing(menu);
        editForm.setData({
            label: menu.label,
            path: menu.path,
            icon: menu.icon ?? 'grid',
            group_label: menu.group_label ?? '',
            sort_order: String(menu.sort_order),
            is_active: menu.is_active,
        });
        editForm.clearErrors();
    }

    async function destroy(menu: MenuRow) {
        const ok = await confirm({
            title: 'Hapus Menu?',
            description: `Menu "${menu.label}" (${menu.key}) akan dihapus. Pengaturan akses role dan override user untuk menu ini ikut terhapus.`,
            actionLabel: 'Hapus Menu',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/menus/${menu.id}`, { preserveScroll: true });
    }

    function setOverride(row: OverrideRow, value: string) {
        if (!selectedUser) return;
        if (value === 'inherit') {
            router.post(
                `/superadmin/menus/${row.menu_id}/user-access`,
                { user_id: selectedUser.id, clear: true },
                { preserveScroll: true },
            );
        } else {
            router.post(
                `/superadmin/menus/${row.menu_id}/user-access`,
                { user_id: selectedUser.id, can_access: value === 'allow' },
                { preserveScroll: true },
            );
        }
    }

    return (
        <AppLayout title="Kelola Menu & Akses">
            <PageHeader
                title="Kelola Menu & Akses"
                description="Tentukan halaman yang dapat diakses setiap role dan user. Perubahan berlaku seketika; Super Admin selalu memiliki akses penuh."
            />

            <SectionBlock title="Daftar Menu" description={`${menus.length} menu terdaftar. Ikon dan grup menentukan tampilan sidebar.`}>
                <Table
                    data={menus}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Belum ada menu"
                            description="Menu yang ditambahkan akan muncul di sidebar sesuai grup dan urutannya."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'menu',
                            header: 'MENU',
                            width: proportional(1.5, { minWidth: 240 }),
                            renderCell: (row: MenuRow) => (
                                <VStack gap={0}>
                                    <HStack gap={2} vAlign="center">
                                        <Text type="body" weight="semibold">
                                            {row.label}
                                        </Text>
                                        <Badge
                                            label={
                                                row.key.startsWith('superadmin.')
                                                    ? 'Super Admin'
                                                    : row.key.startsWith('account.')
                                                      ? 'Akun'
                                                      : 'Tenant'
                                            }
                                            variant={row.key.startsWith('superadmin.') ? 'blue' : 'neutral'}
                                        />
                                    </HStack>
                                    <Text type="supporting" color="secondary">
                                        {row.key} · {row.path}
                                        {row.group_label ? ` · ${row.group_label}` : ''} · ikon {iconLabel(row.icon)} · urutan{' '}
                                        {row.sort_order}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'aktif',
                            header: 'AKTIF',
                            width: pixel(110),
                            renderCell: (row: MenuRow) => (
                                <StatusText label={row.is_active ? 'Aktif' : 'Nonaktif'} tone={row.is_active ? 'success' : 'neutral'} />
                            ),
                        },
                        {
                            key: 'umkm',
                            header: 'UMKM',
                            width: pixel(125),
                            renderCell: (row: MenuRow) => (
                                <CheckboxInput
                                    label="UMKM"
                                    value={row.role_access.umkm}
                                    onChange={(checked) => toggleRole(row, 'umkm', checked === true)}
                                />
                            ),
                        },
                        {
                            key: 'admin',
                            header: 'ADMIN',
                            width: pixel(125),
                            renderCell: (row: MenuRow) => (
                                <CheckboxInput
                                    label="Admin"
                                    value={row.role_access.admin}
                                    onChange={(checked) => toggleRole(row, 'admin', checked === true)}
                                />
                            ),
                        },
                        {
                            key: 'super_admin',
                            header: 'SUPER ADMIN',
                            width: pixel(150),
                            renderCell: (row: MenuRow) => (
                                <CheckboxInput
                                    label="Super Admin"
                                    value={row.role_access.super_admin}
                                    onChange={(checked) => toggleRole(row, 'super_admin', checked === true)}
                                />
                            ),
                        },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: pixel(200),
                            renderCell: (row: MenuRow) => (
                                <HStack gap={2} wrap="wrap">
                                    <Button label="Edit" size="sm" variant="secondary" onClick={() => openEdit(row)} />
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

            <SectionBlock title="Tambah Menu" description="Path harus diawali garis miring dan menunjuk halaman internal yang sudah terdaftar.">
                <VStack gap={4} padding={4}>
                    <Grid columns={{ minWidth: 220, max: 3 }} gap={5}>
                        <TextInput
                            label="KEY"
                            value={createForm.data.key}
                            onChange={(value) => createForm.setData('key', value)}
                            placeholder="contoh: superadmin.laporan"
                            status={
                                createForm.errors.key
                                    ? { type: 'error', message: createForm.errors.key }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="LABEL"
                            value={createForm.data.label}
                            onChange={(value) => createForm.setData('label', value)}
                            status={
                                createForm.errors.label
                                    ? { type: 'error', message: createForm.errors.label }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="PATH"
                            value={createForm.data.path}
                            onChange={(value) => createForm.setData('path', value)}
                            placeholder="/superadmin/reports"
                            status={
                                createForm.errors.path
                                    ? { type: 'error', message: createForm.errors.path }
                                    : undefined
                            }
                        />
                        <Selector
                            label="IKON"
                            value={createForm.data.icon}
                            options={NAV_ICON_OPTIONS}
                            onChange={(value) => createForm.setData('icon', value ?? 'grid')}
                            status={
                                createForm.errors.icon
                                    ? { type: 'error', message: createForm.errors.icon }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="GRUP"
                            value={createForm.data.group_label}
                            onChange={(value) => createForm.setData('group_label', value)}
                            placeholder="contoh: Sistem"
                        />
                        <TextInput
                            label="URUTAN"
                            value={createForm.data.sort_order}
                            onChange={(value) => createForm.setData('sort_order', value)}
                        />
                    </Grid>
                    <HStack gap={2}>
                        <Button
                            label="Tambah Menu"
                            onClick={() => {
                                createForm.transform((data) => ({ ...data, sort_order: Number(data.sort_order) || 0 }));
                                createForm.post('/superadmin/menus', { onSuccess: () => createForm.reset() });
                            }}
                            isLoading={createForm.processing}
                        />
                    </HStack>
                </VStack>
            </SectionBlock>

            <SectionBlock title="Override per User" description="Override user mengalahkan akses default role-nya. Pilih user untuk mengatur pengecualian.">
                <VStack gap={4} padding={4}>
                    <Selector
                        label="USER"
                        value={selectedUser ? String(selectedUser.id) : null}
                        hasClear
                        placeholder="Pilih user"
                        options={users.map((user) => ({
                            value: String(user.id),
                            label: `${user.name} (${user.email}) — ${roleLabels[user.role] ?? user.role}`,
                        }))}
                        onChange={(value) =>
                            router.get('/superadmin/menus', value ? { user_id: value } : {}, {
                                preserveScroll: true,
                            })
                        }
                    />

                    {selectedUser ? (
                        <Table
                            data={overrides}
                            idKey="menu_id"
                            hasHover
                            density="balanced"
                            emptyState={
                                <EmptyState
                                    title="Tidak ada menu untuk diatur"
                                    description="Menu aktif akan muncul di sini."
                                    isCompact
                                />
                            }
                            columns={[
                                {
                                    key: 'menu',
                                    header: 'MENU',
                                    width: proportional(1.4, { minWidth: 240 }),
                                    renderCell: (row: OverrideRow) => (
                                        <VStack gap={0}>
                                            <Text type="body" weight="semibold">
                                                {row.label}
                                            </Text>
                                            <Text type="supporting" color="secondary">
                                                {row.key}
                                            </Text>
                                        </VStack>
                                    ),
                                },
                                {
                                    key: 'default',
                                    header: 'DEFAULT ROLE',
                                    width: pixel(170),
                                    renderCell: (row: OverrideRow) => (
                                        <StatusText
                                            label={row.role_default ? 'Diizinkan' : 'Ditolak'}
                                            tone={row.role_default ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'override',
                                    header: 'OVERRIDE',
                                    width: pixel(220),
                                    renderCell: (row: OverrideRow) => (
                                        <Selector
                                            label="Override"
                                            value={
                                                row.override_access === null
                                                    ? 'inherit'
                                                    : row.override_access
                                                      ? 'allow'
                                                      : 'deny'
                                            }
                                            options={[
                                                { value: 'inherit', label: 'Ikuti Role' },
                                                { value: 'allow', label: 'Izinkan' },
                                                { value: 'deny', label: 'Tolak' },
                                            ]}
                                            onChange={(value) => setOverride(row, value ?? 'inherit')}
                                        />
                                    ),
                                },
                                {
                                    key: 'efektif',
                                    header: 'AKSES EFEKTIF',
                                    width: pixel(170),
                                    renderCell: (row: OverrideRow) => (
                                        <StatusText
                                            label={row.effective ? 'Diizinkan' : 'Ditolak'}
                                            tone={row.effective ? 'success' : 'error'}
                                        />
                                    ),
                                },
                            ]}
                        />
                    ) : (
                        <Text type="body" color="secondary">
                            Pilih user untuk melihat dan mengubah pengecualian aksesnya.
                        </Text>
                    )}
                </VStack>
            </SectionBlock>

            <Dialog
                isOpen={editing !== null}
                onOpenChange={(open) => {
                    if (!open) setEditing(null);
                }}
                purpose="form"
                width={520}
            >
                <VStack gap={4} padding={4}>
                    <Heading level={2}>Edit Menu</Heading>
                    <TextInput
                        label="LABEL"
                        value={editForm.data.label}
                        onChange={(value) => editForm.setData('label', value)}
                        status={editForm.errors.label ? { type: 'error', message: editForm.errors.label } : undefined}
                    />
                    <TextInput
                        label="PATH"
                        value={editForm.data.path}
                        onChange={(value) => editForm.setData('path', value)}
                        status={editForm.errors.path ? { type: 'error', message: editForm.errors.path } : undefined}
                    />
                    <Selector
                        label="IKON"
                        value={editForm.data.icon}
                        options={NAV_ICON_OPTIONS}
                        onChange={(value) => editForm.setData('icon', value ?? 'grid')}
                        status={editForm.errors.icon ? { type: 'error', message: editForm.errors.icon } : undefined}
                    />
                    <TextInput
                        label="GRUP"
                        value={editForm.data.group_label}
                        onChange={(value) => editForm.setData('group_label', value)}
                    />
                    <TextInput
                        label="URUTAN"
                        value={editForm.data.sort_order}
                        onChange={(value) => editForm.setData('sort_order', value)}
                    />
                    <CheckboxInput
                        label="Menu aktif"
                        value={editForm.data.is_active}
                        onChange={(checked) => editForm.setData('is_active', checked === true)}
                    />
                    <HStack gap={2}>
                        <Button
                            label="Simpan"
                            onClick={() => {
                                if (editing) {
                                    editForm.transform((data) => ({
                                        ...data,
                                        sort_order: Number(data.sort_order) || 0,
                                    }));
                                    editForm.put(`/superadmin/menus/${editing.id}`, {
                                        onSuccess: () => setEditing(null),
                                    });
                                }
                            }}
                            isLoading={editForm.processing}
                        />
                        <Button label="Batal" variant="secondary" onClick={() => setEditing(null)} />
                    </HStack>
                </VStack>
            </Dialog>
        </AppLayout>
    );
}
