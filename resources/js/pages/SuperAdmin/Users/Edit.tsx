import { Link, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../../layouts/AppLayout';

type UserData = {
    id: number;
    name: string;
    email: string;
    role: string;
    company_name: string;
};

export default function Edit({ user }: { user: UserData }) {
    const form = useForm({
        name: user.name,
        email: user.email,
        password: '',
        role: user.role === 'admin' ? 'umkm' : user.role,
        company_name: user.company_name ?? '',
    });

    return (
        <AppLayout title="Edit User">
            <Button label="← Kembali" variant="ghost" href="/superadmin/users" as={Link} />
            <Heading level={1}>Edit User</Heading>

            <Card padding={5}>
                <VStack gap={4}>
                    <TextInput
                        label="Nama Lengkap"
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                    />
                    <TextInput
                        label="Email"
                        type="email"
                        value={form.data.email}
                        onChange={(value) => form.setData('email', value)}
                        status={form.errors.email ? { type: 'error', message: form.errors.email } : undefined}
                    />
                    <TextInput
                        label="Password Baru"
                        type="password"
                        value={form.data.password}
                        onChange={(value) => form.setData('password', value)}
                        description="Kosongkan jika tidak ingin mengubah password."
                        status={form.errors.password ? { type: 'error', message: form.errors.password } : undefined}
                    />
                    <Selector
                        label="Role"
                        value={form.data.role}
                        options={[
                            { value: 'umkm', label: 'Admin Tenant' },
                            { value: 'super_admin', label: 'Super Admin' },
                        ]}
                        onChange={(value) => form.setData('role', value ?? '')}
                        status={form.errors.role ? { type: 'error', message: form.errors.role } : undefined}
                    />
                    {form.data.role === 'umkm' && (
                        <TextInput
                            label="Nama Perusahaan"
                            value={form.data.company_name}
                            onChange={(value) => form.setData('company_name', value)}
                            placeholder="PT Contoh Sejahtera"
                            description="Dipakai bila user ini belum memiliki tenant; tenant dan trial dibuat otomatis saat disimpan."
                            isOptional
                            status={
                                form.errors.company_name
                                    ? { type: 'error', message: form.errors.company_name }
                                    : undefined
                            }
                        />
                    )}
                    <HStack gap={2}>
                        <Button
                            label="Simpan Perubahan"
                            onClick={() => form.put(`/superadmin/users/${user.id}`)}
                            isLoading={form.processing}
                        />
                        <Button label="Batal" variant="secondary" href="/superadmin/users" as={Link} />
                    </HStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
