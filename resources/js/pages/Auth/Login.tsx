import { useEffect, useRef } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PasswordInput from '../../components/PasswordInput';
import AuthLayout from '../../layouts/AuthLayout';
import { shakeElement } from '../../lib/css-motion';
import { useAppToast } from '../../lib/toast';

export default function Login() {
    const form = useForm({ email: '', password: '', remember: false });
    const toast = useAppToast();
    const formRef = useRef<HTMLFormElement | null>(null);

    // Pindahkan fokus ke field pertama yang salah setelah error
    // ter-render, agar pengguna keyboard/SR langsung tiba di
    // masalahnya (REG-A11Y-1 F15). Efek berjalan sesudah render
    // status error (aria-invalid terpasang), bukan rAF di onError
    // yang bisa mendahului pembaruan DOM.
    const emailError = form.errors.email;
    const passwordError = form.errors.password;
    useEffect(() => {
        if (!emailError && !passwordError) return;
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }, [emailError, passwordError]);

    return (
        <AuthLayout
            title="Masuk ke Akun"
            subtitle="Kelola website bisnis Anda"
            brandingTitle="Website Company Profile Profesional untuk Bisnis Anda"
            brandingSubtitle="Nusantara Bisnis Digital membantu UMKM dan perusahaan Indonesia tampil profesional di internet — tanpa coding, tanpa ribet."
            brandingPoints={[
                {
                    title: 'Template Siap Pakai',
                    description: 'Desain profesional yang tinggal diisi profil bisnis Anda',
                },
                { title: 'Editor Tanpa Coding', description: 'Ubah teks, foto, dan layanan lewat formulir sederhana' },
                {
                    title: 'SEO Basic & Tombol WhatsApp',
                    description: 'Mudah ditemukan di Google dan dihubungi pelanggan',
                },
                {
                    title: 'Pembayaran Manual Terverifikasi',
                    description: 'Bayar, unggah bukti, langganan aktif setelah verifikasi',
                },
            ]}
        >
            <form
                ref={formRef}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/login', {
                        onError: () => {
                            toast.error(
                                'Login gagal',
                                'Email atau password tidak cocok. Periksa kembali lalu coba lagi.',
                            );
                            shakeElement(formRef.current);
                        },
                        onSuccess: () => toast.success('Selamat datang kembali', 'Anda berhasil masuk ke dashboard.'),
                    });
                }}
            >
                <VStack gap={4}>
                    <span data-enter className="block w-full">
                        <TextInput
                            label="Email"
                            type="email"
                            value={form.data.email}
                            onChange={(value) => form.setData('email', value)}
                            placeholder="nama@email.com"
                            autoComplete="username"
                            hasAutoFocus
                            width="100%"
                            status={form.errors.email ? { type: 'error', message: form.errors.email } : undefined}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Password"
                            value={form.data.password}
                            onChange={(value) => form.setData('password', value)}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            error={form.errors.password}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <HStack hAlign="between" vAlign="center">
                            <CheckboxInput
                                label="Ingat saya"
                                value={form.data.remember}
                                onChange={(checked) => form.setData('remember', checked)}
                            />
                            <Link href="/forgot-password" className="bnd-touch-link">
                                <Text type="body" color="accent">
                                    Lupa password?
                                </Text>
                            </Link>
                        </HStack>
                    </span>
                    <span data-enter className="block w-full">
                        <Button
                            label={form.processing ? 'Memproses…' : 'Masuk'}
                            type="submit"
                            variant="primary"
                            width="100%"
                            isLoading={form.processing}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <HStack gap={2} hAlign="center">
                            <Text type="body" color="secondary">
                                Belum punya akun?
                            </Text>
                            <Link href="/register" className="bnd-touch-link">
                                <Text type="body" color="accent" weight="semibold">
                                    Daftar sekarang
                                </Text>
                            </Link>
                        </HStack>
                    </span>
                </VStack>
            </form>
        </AuthLayout>
    );
}
