import { useRef } from 'react';
import { useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import PasswordInput from '../../components/PasswordInput';
import AuthLayout from '../../layouts/AuthLayout';
import { shakeElement } from '../../lib/css-motion';
import { useAppToast } from '../../lib/toast';

export default function ConfirmPassword() {
    const form = useForm({ password: '' });
    const toast = useAppToast();
    const formRef = useRef<HTMLFormElement | null>(null);

    return (
        <AuthLayout title="Konfirmasi Password" subtitle="Area aman — konfirmasi password untuk melanjutkan">
            <span data-enter className="block w-full">
                <Text type="body" color="secondary" display="block">
                    Ini adalah area aman aplikasi. Silakan konfirmasi password Anda sebelum melanjutkan.
                </Text>
            </span>
            <form
                ref={formRef}
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/confirm-password', {
                        onError: () => {
                            toast.error('Password tidak cocok', 'Periksa kembali password Anda lalu coba lagi.');
                            shakeElement(formRef.current);
                        },
                        onSuccess: () => toast.success('Password terkonfirmasi', 'Anda dapat melanjutkan.'),
                    });
                }}
            >
                <VStack gap={4}>
                    <span data-enter className="block w-full">
                        <PasswordInput
                            label="Password"
                            value={form.data.password}
                            onChange={(value) => form.setData('password', value)}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            hasAutoFocus
                            error={form.errors.password}
                        />
                    </span>
                    <span data-enter className="block w-full">
                        <Button
                            label={form.processing ? 'Memproses…' : 'Konfirmasi'}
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
