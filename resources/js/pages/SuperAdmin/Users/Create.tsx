import { Link, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../../layouts/AppLayout';

export default function Create() {
    const form = useForm({
        name: '',
        email: '',
        password: '',
        role: '',
        company_name: '',
        phone: '',
    });

    return (
        <AppLayout title="Tambah User Baru">
            <Button label="← Kembali" variant="ghost" href="/superadmin/users" as={Link} />
            <Heading level={1}>Tambah User Baru</Heading>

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
                        label="Password"
                        type="password"
                        value={form.data.password}
                        onChange={(value) => form.setData('password', value)}
                        status={form.errors.password ? { type: 'error', message: form.errors.password } : undefined}
                    />
                    <Selector
                        label="Role"
                        value={form.data.role || null}
                        hasClear
                        placeholder="Pilih Role"
                        options={[
                            { value: 'umkm', label: 'Admin Tenant' },
                            { value: 'super_admin', label: 'Super Admin' },
                        ]}
                        onChange={(value) => form.setData('role', value ?? '')}
                        status={form.errors.role ? { type: 'error', message: form.errors.role } : undefined}
                    />
                    {form.data.role === 'umkm' && (
                        <>
                            <TextInput
                                label="Nama Perusahaan"
                                value={form.data.company_name}
                                onChange={(value) => form.setData('company_name', value)}
                                placeholder="PT Contoh Sejahtera"
                                description="Tenant, website, dan masa trial 7 hari dibuat otomatis untuk Admin Tenant ini."
                                isRequired
                                status={
                                    form.errors.company_name
                                        ? { type: 'error', message: form.errors.company_name }
                                        : undefined
                                }
                            />
                            <TextInput
                                label="Nomor Telepon / WhatsApp"
                                value={form.data.phone}
                                onChange={(value) => form.setData('phone', value)}
                                placeholder="08xxxxxxxxxx"
                                isOptional
                                status={form.errors.phone ? { type: 'error', message: form.errors.phone } : undefined}
                            />
                        </>
                    )}
                    <HStack gap={2}>
                        <Button
                            label="Simpan User"
                            onClick={() => form.post('/superadmin/users')}
                            isLoading={form.processing}
                        />
                        <Button label="Batal" variant="secondary" href="/superadmin/users" as={Link} />
                    </HStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
