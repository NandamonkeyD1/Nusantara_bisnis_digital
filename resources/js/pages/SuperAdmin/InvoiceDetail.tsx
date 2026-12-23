import { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import PageHeader from '../../components/PageHeader';
import PriceTag from '../../components/PriceTag';
import SectionBlock from '../../components/SectionBlock';
import StatusText, { invoiceStatusTones } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndInvoice, BndInvoiceItem, BndTenant } from '../../types';

type Props = {
    invoice: BndInvoice;
    tenant: BndTenant | null;
};

const kindLabels: Record<string, string> = {
    package: 'Paket',
    addon: 'Add-on',
    service: 'Layanan Profesional',
};

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <VStack gap={0}>
            <Text type="supporting" color="secondary">
                {label}
            </Text>
            <Text type="body" weight="medium">
                {value}
            </Text>
        </VStack>
    );
}

function ProofImage({ src, alt, className }: { src: string; alt: string; className: string }) {
    const [broken, setBroken] = useState(false);
    if (broken) {
        return (
            <Text type="body" color="secondary">
                Berkas bukti tidak dapat ditampilkan sebagai gambar. Gunakan tombol di bawah untuk membuka berkasnya.
            </Text>
        );
    }
    return <img src={src} alt={alt} className={className} onError={() => setBroken(true)} />;
}

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url);
}

export default function InvoiceDetail({ invoice, tenant }: Props) {
    const rejectForm = useForm({ reason: '' });
    const confirm = useConfirm();

    const isWaiting = invoice.status === 'waiting_verification';
    const isVerified = invoice.status === 'verified';
    const companyName = invoice.company_name ?? tenant?.company_name ?? 'tenant ini';

    async function verify() {
        const ok = await confirm({
            title: 'Verifikasi Pembayaran?',
            description: `Pembayaran invoice ${invoice.number} dari ${companyName} sebesar ${invoice.total_label} akan diverifikasi dan langganan tenant langsung aktif.`,
            actionLabel: 'Verifikasi Pembayaran',
            variant: 'primary',
        });
        if (!ok) {
            return;
        }
        router.post(`/superadmin/invoices/${invoice.id}/verify`, {}, { preserveScroll: true });
    }

    async function refund() {
        const ok = await confirm({
            title: 'Tandai Refund?',
            description: `Invoice ${invoice.number} dari ${companyName} sebesar ${invoice.total_label} akan ditandai Refunded.`,
            actionLabel: 'Tandai Refund',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.post(`/superadmin/invoices/${invoice.id}/refund`, {}, { preserveScroll: true });
    }

    async function reject() {
        const ok = await confirm({
            title: 'Tolak Pembayaran?',
            description: `Bukti pembayaran invoice ${invoice.number} dari ${companyName} akan ditolak. Tenant dapat mengunggah bukti pembayaran baru.`,
            actionLabel: 'Tolak Pembayaran',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        rejectForm.post(`/superadmin/invoices/${invoice.id}/reject`, {
            preserveScroll: true,
            onSuccess: () => rejectForm.reset(),
        });
    }

    return (
        <AppLayout title={`Invoice ${invoice.number}`}>
            <PageHeader
                title={invoice.number}
                description={`${invoice.company_name ?? tenant?.company_name ?? '-'}${invoice.created_at ? ` · Dibuat ${invoice.created_at}` : ''}`}
                breadcrumbs={[
                    { label: 'Dashboard', href: '/superadmin/dashboard' },
                    { label: 'Invoice', href: '/superadmin/invoices' },
                    { label: invoice.number },
                ]}
                actions={
                    tenant ? (
                        <Button
                            label="Lihat Tenant"
                            variant="secondary"
                            href={`/superadmin/tenants/${tenant.id}`}
                            as={Link}
                        />
                    ) : undefined
                }
            />

            <StatusText label={invoice.status_label} tone={invoiceStatusTones[invoice.status] ?? 'neutral'} />

            {invoice.status === 'rejected' && invoice.rejection_reason && (
                <Banner
                    status="error"
                    title="Pembayaran ditolak"
                    description={`Alasan: ${invoice.rejection_reason}. Tenant dapat mengunggah bukti pembayaran baru.`}
                    isDismissable={false}
                />
            )}
            {invoice.status === 'pending_payment' && (
                <Banner
                    status="info"
                    title="Menunggu pembayaran"
                    description="Tenant belum mengunggah bukti pembayaran untuk invoice ini."
                    isDismissable={false}
                />
            )}

            <Grid columns={{ minWidth: 340, max: 2 }} gap={5}>
                <VStack gap={4}>
                    <SectionBlock title="Rincian Invoice" description="Total, jatuh tempo, dan status verifikasi.">
                        <VStack gap={4} padding={6}>
                            <Grid columns={{ minWidth: 150, max: 2 }} gap={5}>
                                <InfoRow
                                    label="Perusahaan"
                                    value={invoice.company_name ?? tenant?.company_name ?? '-'}
                                />
                                <VStack gap={0}>
                                    <Text type="supporting" color="secondary">
                                        Total
                                    </Text>
                                    <PriceTag amount={invoice.total_label} />
                                </VStack>
                                <InfoRow label="Jatuh Tempo" value={invoice.due_at ?? '-'} />
                                <InfoRow label="Dibuat" value={invoice.created_at ?? '-'} />
                                <InfoRow label="Terverifikasi Pada" value={invoice.verified_at ?? '-'} />
                                <VStack gap={1}>
                                    <Text type="supporting" color="secondary">
                                        Status
                                    </Text>
                                    <StatusText
                                        label={invoice.status_label}
                                        tone={invoiceStatusTones[invoice.status] ?? 'neutral'}
                                    />
                                </VStack>
                            </Grid>
                        </VStack>
                    </SectionBlock>

                </VStack>

                <VStack gap={4}>
                    <SectionBlock title="Bukti Pembayaran" description="Bukti transfer yang diunggah tenant.">
                        <VStack gap={3} padding={6}>
                            {invoice.proof_url ? (
                                <VStack gap={3}>
                                    {invoice.proof_is_image && (
                                        <ProofImage
                                            src={invoice.proof_url}
                                            alt="Bukti pembayaran tenant"
                                            className="max-h-96 w-full rounded-lg border border-line object-contain"
                                        />
                                    )}
                                    <Button
                                        label="Buka Bukti di Tab Baru"
                                        variant="secondary"
                                        href={invoice.proof_url}
                                        target="_blank"
                                        rel="noreferrer"
                                    />
                                </VStack>
                            ) : (
                                <Text type="body" color="secondary">
                                    Tenant belum mengunggah bukti pembayaran.
                                </Text>
                            )}
                        </VStack>
                    </SectionBlock>

                    <SectionBlock title="Aksi Verifikasi" description="Keputusan Super Admin untuk invoice ini.">
                        <VStack gap={4} padding={6}>
                            {isWaiting && (
                                <VStack gap={4}>
                                    <Text type="body" color="secondary">
                                        Periksa bukti pembayaran di atas. Verifikasi akan langsung mengaktifkan
                                        langganan tenant.
                                    </Text>
                                    <Button label="Verifikasi Pembayaran" onClick={() => void verify()} />

                                    <VStack gap={2}>
                                        <TextArea
                                            label="ALASAN PENOLAKAN"
                                            value={rejectForm.data.reason}
                                            onChange={(value) => rejectForm.setData('reason', value)}
                                            placeholder="Contoh: nominal transfer tidak sesuai total invoice"
                                            rows={3}
                                            status={
                                                rejectForm.errors.reason
                                                    ? { type: 'error', message: rejectForm.errors.reason }
                                                    : undefined
                                            }
                                        />
                                        <Button
                                            label="Tolak Pembayaran"
                                            variant="destructive"
                                            onClick={() => void reject()}
                                            isLoading={rejectForm.processing}
                                        />
                                    </VStack>
                                </VStack>
                            )}

                            {isVerified && (
                                <VStack gap={3}>
                                    <Text type="body" color="secondary">
                                        Pembayaran sudah terverifikasi dan langganan tenant aktif.
                                    </Text>
                                    <Button label="Tandai Refund" variant="destructive" onClick={() => void refund()} />
                                </VStack>
                            )}

                            {!isWaiting && !isVerified && (
                                <Text type="body" color="secondary">
                                    Tidak ada aksi verifikasi untuk status invoice ini.
                                </Text>
                            )}
                        </VStack>
                    </SectionBlock>
                </VStack>
            </Grid>

                <SectionBlock title="Item Invoice" description={`${invoice.items.length} item ditagihkan.`}>
                    <Table
                        data={invoice.items}
                        idKey="id"
                        hasHover
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Tidak ada item invoice"
                                description="Item pembelian akan muncul di sini."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'item',
                                header: 'ITEM',
                                width: proportional(1.4, { minWidth: 240 }),
                                renderCell: (row: BndInvoiceItem) => (
                                    <VStack gap={0}>
                                        <Text type="body" weight="medium">
                                            {row.description}
                                        </Text>
                                        <Text type="supporting" color="secondary">
                                            {kindLabels[row.kind] ?? row.kind}
                                        </Text>
                                    </VStack>
                                ),
                            },
                            {
                                key: 'qty',
                                header: 'QTY',
                                width: pixel(80),
                                align: 'end',
                                renderCell: (row: BndInvoiceItem) => String(row.quantity),
                            },
                            {
                                key: 'periode',
                                header: 'PERIODE',
                                width: pixel(150),
                                renderCell: (row: BndInvoiceItem) =>
                                    row.period_months > 0 ? `${row.period_months} bulan` : 'Sekali bayar',
                            },
                            {
                                key: 'harga',
                                header: 'HARGA SATUAN',
                                width: pixel(150),
                                align: 'end',
                                renderCell: (row: BndInvoiceItem) => (
                                    <PriceTag amount={row.unit_price_label} size="sm" />
                                ),
                            },
                            {
                                key: 'total',
                                header: 'TOTAL',
                                width: pixel(150),
                                align: 'end',
                                renderCell: (row: BndInvoiceItem) => (
                                    <PriceTag amount={row.total_label} size="sm" />
                                ),
                            },
                        ]}
                    />
                    <HStack gap={2} hAlign="end" vAlign="center" padding={6}>
                        <Text type="body" color="secondary">
                            Total tagihan
                        </Text>
                        <PriceTag amount={invoice.total_label} />
                    </HStack>
                </SectionBlock>
        </AppLayout>
    );
}
