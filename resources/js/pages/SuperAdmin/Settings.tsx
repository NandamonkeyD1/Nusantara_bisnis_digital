import { useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import AppLayout from '../../layouts/AppLayout';

type SettingsData = {
    platform_name: string;
    trial_days: number;
    grace_days: number;
    invoice_due_days: number;
    retention_days: number;
    wa_center_number: string | null;
    require_email_verification: boolean;
    email_delivery_configured: boolean;
};

type Props = { settings: SettingsData };

export default function Settings({ settings }: Props) {
    const form = useForm({
        platform_name: settings.platform_name,
        trial_days: settings.trial_days as number | null,
        grace_days: settings.grace_days as number | null,
        invoice_due_days: settings.invoice_due_days as number | null,
        retention_days: settings.retention_days as number | null,
        wa_center_number: settings.wa_center_number ?? '',
        require_email_verification: settings.require_email_verification,
    });

    function submit() {
        form.transform((data) => ({
            ...data,
            trial_days: data.trial_days ?? 0,
            grace_days: data.grace_days ?? 0,
            invoice_due_days: data.invoice_due_days ?? 1,
            retention_days: data.retention_days ?? 0,
        }));
        form.post('/superadmin/settings', { preserveScroll: true });
    }

    return (
        <AppLayout title="Pengaturan Platform">
            <PageHeader
                title="Pengaturan Platform"
                description="Pengaturan global Nusantara Bisnis Digital. Perubahan berlaku untuk tenant baru dan invoice berikutnya."
            />

            <SectionBlock title="Umum" description="Identitas platform dan kanal bantuan tenant.">
                <VStack gap={5} padding={5}>
                    <Grid columns={{ minWidth: 260, max: 2 }} gap={5}>
                        <TextInput
                            label="NAMA PLATFORM"
                            value={form.data.platform_name}
                            onChange={(value) => form.setData('platform_name', value)}
                            status={
                                form.errors.platform_name
                                    ? { type: 'error', message: form.errors.platform_name }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="NOMOR WHATSAPP CENTER"
                            value={form.data.wa_center_number}
                            onChange={(value) => form.setData('wa_center_number', value)}
                            placeholder="62812xxxxxxx"
                            status={
                                form.errors.wa_center_number
                                    ? { type: 'error', message: form.errors.wa_center_number }
                                    : undefined
                            }
                        />
                    </Grid>
                    <Text type="supporting" color="secondary">
                        Nomor WhatsApp center dipakai sebagai tombol bantuan di halaman publik dan halaman pembayaran
                        tenant. Kosongkan untuk menyembunyikan tombol.
                    </Text>
                </VStack>
            </SectionBlock>

            <SectionBlock title="Masa Berlaku & Tagihan" description="Trial, masa tenggang, jatuh tempo invoice, dan retensi data tenant.">
                <VStack gap={5} padding={5}>
                    <Grid columns={{ minWidth: 220, max: 2 }} gap={5}>
                        <VStack gap={1}>
                            <NumberInput
                                label="MASA UJI COBA (HARI)"
                                min={0}
                                value={form.data.trial_days}
                                onChange={(value) => form.setData('trial_days', value)}
                                status={
                                    form.errors.trial_days
                                        ? { type: 'error', message: form.errors.trial_days }
                                        : undefined
                                }
                            />
                            <Text type="supporting" color="secondary">
                                Lama trial gratis untuk tenant yang baru mendaftar.
                            </Text>
                        </VStack>
                        <VStack gap={1}>
                            <NumberInput
                                label="MASA TENGGANG (HARI)"
                                min={0}
                                value={form.data.grace_days}
                                onChange={(value) => form.setData('grace_days', value)}
                                status={
                                    form.errors.grace_days
                                        ? { type: 'error', message: form.errors.grace_days }
                                        : undefined
                                }
                            />
                            <Text type="supporting" color="secondary">
                                Website tetap online setelah langganan berakhir, sebelum dibatasi.
                            </Text>
                        </VStack>
                        <VStack gap={1}>
                            <NumberInput
                                label="JATUH TEMPO INVOICE (HARI)"
                                min={1}
                                value={form.data.invoice_due_days}
                                onChange={(value) => form.setData('invoice_due_days', value)}
                                status={
                                    form.errors.invoice_due_days
                                        ? { type: 'error', message: form.errors.invoice_due_days }
                                        : undefined
                                }
                            />
                            <Text type="supporting" color="secondary">
                                Batas waktu pembayaran sejak invoice dibuat.
                            </Text>
                        </VStack>
                        <VStack gap={1}>
                            <NumberInput
                                label="RETENSI DATA (HARI)"
                                min={0}
                                value={form.data.retention_days}
                                onChange={(value) => form.setData('retention_days', value)}
                                status={
                                    form.errors.retention_days
                                        ? { type: 'error', message: form.errors.retention_days }
                                        : undefined
                                }
                            />
                            <Text type="supporting" color="secondary">
                                Lama data tenant disimpan setelah akun diakhiri.
                            </Text>
                        </VStack>
                    </Grid>

                    <Button label="Simpan Pengaturan" onClick={submit} isLoading={form.processing} />
                </VStack>
            </SectionBlock>

            <SectionBlock
                title="Keamanan Akun"
                description="Penegakan verifikasi email untuk tenant yang mendaftar mandiri."
            >
                <VStack gap={5} padding={5}>
                    <CheckboxInput
                        label="Wajibkan verifikasi email"
                        description={
                            settings.email_delivery_configured
                                ? 'Tenant baru wajib memverifikasi email sebelum mempublikasikan website dan melakukan checkout. Workspace tetap bisa dijelajahi dan konten disiapkan sebelum terverifikasi. Akun yang dibuat Super Admin lahir terverifikasi.'
                                : 'PERINGATAN: layanan email (MAIL_MAILER) belum aktif, jadi link verifikasi tidak pernah sampai ke tenant baru. Selama kewajiban ini menyala, tenant baru tidak akan bisa mempublikasikan website atau checkout. Aktifkan email (Resend/SES) atau matikan kewajiban ini sampai email siap.'
                        }
                        value={form.data.require_email_verification}
                        onChange={(checked) => form.setData('require_email_verification', checked === true)}
                    />
                    <Button label="Simpan Pengaturan" onClick={submit} isLoading={form.processing} />
                </VStack>
            </SectionBlock>
        </AppLayout>
    );
}
