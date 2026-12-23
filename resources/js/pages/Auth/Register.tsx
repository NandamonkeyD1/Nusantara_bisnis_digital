import { useRef } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PasswordInput from '../../components/PasswordInput';
import AuthLayout from '../../layouts/AuthLayout';
import { shakeElement } from '../../lib/css-motion';
import { useAppToast } from '../../lib/toast';

export default function Register() {
    const form = useForm({ name: '', email: '', phone: '', company_name: '', password: '', password_confirmation: '' });
    const toast = useAppToast();
    const formRef = useRef<HTMLFormElement | null>(null);

    return (
        <AuthLayout
            title="Buat Akun Baru"
            subtitle="Buat website company profile perusahaan Anda"
            brandingTitle="Buat Website Profesional untuk Bisnis Anda"
            brandingSubtitle="Daftar dalam hitungan menit, isi profil perusahaan, dan publikasikan website Anda — semua tanpa coding."
            brandingPoints={[
                { title: 'Uji Coba Gratis 7 Hari', description: 'Semua fitur paket Starter, tanpa kartu kredit' },
                { title: 'Tanpa Coding', description: 'Pilih template, isi profil, publikasikan. Semudah itu' },
                { title: 'Template Profesional', description: 'Desain bersih dan responsif untuk semua perangkat' },
                {
                    title: 'Mulai Rp59.000/bulan',
                    description: 'Harga terjangkau untuk UMKM dan perusahaan Indonesia',
                },
            ]}
        >
            <form
                ref={formRef}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/register', {
                        onError: () => {
                            toast.error('Pendaftaran gagal', 'Periksa isian yang ditandai lalu coba lagi.');
                            shakeElement(formRef.current);
                        },
                        onSuccess: () =>
                            toast.success(
                                'Akun berhasil dibuat',
                                'Uji coba gratis 7 hari Anda sudah dimulai. Periksa banner verifikasi email di dashboard.',
                            ),
                    });
                }}
            >
                <VStack gap={4}>
                    <span data-enter className="block w-full">
                        <TextInput
                            label="Nama Lengkap"
                            value={form.data.name}
                            onChange={(value) => form.setData('name', value)}
                            placeholder="Nama Anda"
                            autoComplete="name"
                            hasAutoFocus
                            width="100%"
                            status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <TextInput
                            label="Email"
                            type="email"
                            value={form.data.email}
                            onChange={(value) => form.setData('email', value)}
                            placeholder="nama@email.com"
                            autoComplete="username"
                            width="100%"
                            status={form.errors.email ? { type: 'error', message: form.errors.email } : undefined}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <TextInput
                            label="Nomor Telepon / WhatsApp"
                            type="tel"
                            value={form.data.phone}
                            onChange={(value) => form.setData('phone', value)}
                            placeholder="08xxxxxxxxxx"
                            autoComplete="tel"
                            width="100%"
                            status={form.errors.phone ? { type: 'error', message: form.errors.phone } : undefined}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <TextInput
                            label="Nama Perusahaan"
                            value={form.data.company_name}
                            onChange={(value) => form.setData('company_name', value)}
                            placeholder="PT Contoh Sejahtera"
                            autoComplete="organization"
                            width="100%"
                            status={
                                form.errors.company_name
                                    ? { type: 'error', message: form.errors.company_name }
                                    : undefined
                            }
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Password"
                            value={form.data.password}
                            onChange={(value) => form.setData('password', value)}
                            placeholder="Minimal 8 karakter"
                            autoComplete="new-password"
                            error={form.errors.password}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Konfirmasi Password"
                            value={form.data.password_confirmation}
                            onChange={(value) => form.setData('password_confirmation', value)}
                            placeholder="Ulangi password"
                            autoComplete="new-password"
                            error={form.errors.password_confirmation}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <Button
                            label={form.processing ? 'Memproses…' : 'Buat Akun & Mulai Uji Coba'}
                            type="submit"
                            variant="primary"
                            width="100%"
                            isLoading={form.processing}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <HStack gap={2} hAlign="center">
                            <Text type="body" color="secondary">
                                Sudah punya akun?
                            </Text>
                            <Link href="/login" className="bnd-touch-link">
                                <Text type="body" color="accent" weight="semibold">
                                    Masuk di sini
                                </Text>
                            </Link>
                        </HStack>
                    </span>
                </VStack>
            </form>
        </AuthLayout>
    );
}
