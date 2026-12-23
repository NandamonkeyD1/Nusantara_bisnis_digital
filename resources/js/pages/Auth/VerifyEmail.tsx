import { router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import AuthLayout from '../../layouts/AuthLayout';
import { useAppToast } from '../../lib/toast';

export default function VerifyEmail({ email_delivery_configured = true }: { email_delivery_configured?: boolean }) {
    const toast = useAppToast();

    return (
        <AuthLayout title="Verifikasi Email" subtitle="Satu langkah lagi untuk mengaktifkan akun Anda">
            <VStack gap={4}>
                <span data-enter className="block w-full">
                    <Text type="body" color="secondary" display="block">
                        {email_delivery_configured
                            ? 'Terima kasih sudah mendaftar! Verifikasi alamat email Anda dengan mengklik link yang kami kirimkan. Anda sudah bisa menjelajahi workspace dan menyiapkan konten sekarang; mempublikasikan website dan checkout menunggu email terverifikasi. Jika belum menerima emailnya, kami akan mengirimkan lagi.'
                            : 'Terima kasih sudah mendaftar! Layanan email kami sedang belum aktif, jadi link verifikasi belum bisa terkirim saat ini. Anda sudah bisa menjelajahi workspace dan menyiapkan konten sekarang; mempublikasikan website dan checkout menunggu verifikasi email aktif. Hubungi admin bila perlu dibantu.'}
                    </Text>
                </span>

                <span data-enter className="block w-full">
                    <HStack hAlign="between" vAlign="center">
                        {email_delivery_configured ? (
                            <Button
                                label="Kirim Ulang Email Verifikasi"
                                variant="primary"
                                onClick={() =>
                                    router.post(
                                        '/email/verification-notification',
                                        {},
                                        {
                                            onError: () =>
                                                toast.error('Gagal mengirim ulang', 'Coba lagi beberapa saat lagi.'),
                                        },
                                    )
                                }
                            />
                        ) : null}
                        <Button label="Keluar" variant="ghost" onClick={() => router.post('/logout')} />
                    </HStack>
                    <HStack hAlign="start">
                        <Button label="Jelajahi Workspace Dulu" variant="secondary" href="/app/dashboard" />
                    </HStack>
                </span>
            </VStack>
        </AuthLayout>
    );
}
