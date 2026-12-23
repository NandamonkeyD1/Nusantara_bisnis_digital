import { useRef } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import AuthLayout from '../../layouts/AuthLayout';
import { shakeElement } from '../../lib/css-motion';
import { useAppToast } from '../../lib/toast';

export default function ForgotPassword() {
    const form = useForm({ email: '' });
    const toast = useAppToast();
    const formRef = useRef<HTMLFormElement | null>(null);

    return (
        <AuthLayout title="Lupa Password" subtitle="Atur ulang password akun Anda">
            <span data-enter className="block w-full">
                <Text type="body" color="secondary" display="block">
                    Lupa password? Tidak masalah. Masukkan alamat email akun Anda dan kami akan mengirimkan link untuk
                    mengatur ulang password.
                </Text>
            </span>
            <form
                ref={formRef}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/forgot-password', {
                        onError: () => {
                            toast.error('Gagal mengirim link', 'Periksa alamat email Anda lalu coba lagi.');
                            shakeElement(formRef.current);
                        },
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
                        <Button
                            label={form.processing ? 'Memproses…' : 'Kirim Link Reset Password'}
                            type="submit"
                            variant="primary"
                            width="100%"
                            isLoading={form.processing}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <HStack gap={2} hAlign="center">
                            <Text type="body" color="secondary">
                                Ingat password Anda?
                            </Text>
                            <Link href="/login">
                                <Text type="body" color="accent" weight="semibold">
                                    Kembali masuk
                                </Text>
                            </Link>
                        </HStack>
                    </span>
                </VStack>
            </form>
        </AuthLayout>
    );
}
