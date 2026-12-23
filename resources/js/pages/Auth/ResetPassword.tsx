import { useRef } from 'react';
import { useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import PasswordInput from '../../components/PasswordInput';
import AuthLayout from '../../layouts/AuthLayout';
import { shakeElement } from '../../lib/css-motion';
import { useAppToast } from '../../lib/toast';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const form = useForm({ token, email, password: '', password_confirmation: '' });
    const toast = useAppToast();
    const formRef = useRef<HTMLFormElement | null>(null);

    return (
        <AuthLayout title="Atur Ulang Password" subtitle="Buat password baru untuk akun Anda">
            <form
                ref={formRef}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/reset-password', {
                        onError: () => {
                            toast.error('Gagal mengatur ulang password', 'Periksa isian yang ditandai lalu coba lagi.');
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
                            autoComplete="username"
                            hasAutoFocus
                            width="100%"
                            status={form.errors.email ? { type: 'error', message: form.errors.email } : undefined}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Password Baru"
                            value={form.data.password}
                            onChange={(value) => form.setData('password', value)}
                            placeholder="Minimal 8 karakter"
                            autoComplete="new-password"
                            error={form.errors.password}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Konfirmasi Password Baru"
                            value={form.data.password_confirmation}
                            onChange={(value) => form.setData('password_confirmation', value)}
                            placeholder="Ulangi password baru"
                            autoComplete="new-password"
                            error={form.errors.password_confirmation}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <Button
                            label={form.processing ? 'Memproses…' : 'Simpan Password Baru'}
                            type="submit"
                            variant="primary"
                            width="100%"
                            isLoading={form.processing}
                        />
                    </span>
                </VStack>
            </form>
        </AuthLayout>
    );
}
