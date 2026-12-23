import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PriceTag from '../../components/PriceTag';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast } from '../../lib/toast';
import type { BndInvoice, BndInvoiceItem, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    invoice: BndInvoice;
    wa_center_link: string | null;
};

function invoiceBadgeVariant(status: string): 'success' | 'warning' | 'info' | 'error' | 'neutral' {
    switch (status) {
        case 'verified':
            return 'success';
        case 'pending_payment':
            return 'warning';
        case 'waiting_verification':
            return 'info';
        case 'rejected':
            return 'error';
        default:
            return 'neutral';
    }
}

function formatDate(value: string | null): string {
    return value ? value.slice(0, 10) : '—';
}

function periodLabel(periodMonths: number): string {
    return periodMonths === 0 ? 'Sekali bayar' : `${periodMonths} bulan`;
}

export default function Invoice({ tenant, invoice, wa_center_link }: Props) {
    const canUploadProof = invoice.status === 'pending_payment' || invoice.status === 'rejected';
    const proofIsImage = invoice.proof_is_image;
    const [proofBroken, setProofBroken] = useState(false);

    const form = useForm({
        proof: null as File | null,
    });
    const toast = useAppToast();

    function submitProof() {
        if (!form.data.proof) {
            toast.warning('Berkas belum dipilih', 'Pilih berkas bukti pembayaran terlebih dahulu.');
            return;
        }
        form.post(`/app/langganan/invoice/${invoice.id}/proof`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <AppLayout title="Detail Invoice">
            <Button label="← Kembali ke Langganan & Tagihan" variant="ghost" href="/app/langganan" as={Link} />

            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                        <Heading level={1}>Invoice {invoice.number}</Heading>
                        <Badge label={invoice.status_label} variant={invoiceBadgeVariant(invoice.status)} />
                    </HStack>
                    <Text type="body" color="secondary">
                        Tagihan untuk {invoice.company_name ?? tenant.company_name}.
                    </Text>
                </VStack>
                <VStack gap={0}>
                    <Text type="supporting" color="secondary">
                        Total Tagihan
                    </Text>
                    <Text type="display-2" weight="bold" hasTabularNumbers className="whitespace-nowrap">
                        {invoice.total_label}
                    </Text>
                </VStack>
            </HStack>

            {invoice.rejection_reason && (
                <Banner status="error" title="Bukti pembayaran ditolak" description={invoice.rejection_reason} />
            )}
            {invoice.status === 'waiting_verification' && (
                <Banner
                    status="info"
                    title="Bukti pembayaran sedang diverifikasi"
                    description="Tim kami sedang memeriksa bukti pembayaran Anda. Langganan aktif setelah pembayaran terverifikasi."
                />
            )}
            {invoice.status === 'verified' && (
                <Banner
                    status="success"
                    title="Pembayaran terverifikasi"
                    description={`Invoice ini telah terverifikasi${invoice.verified_at ? ` pada ${formatDate(invoice.verified_at)}` : ''}. Terima kasih!`}
                />
            )}
            {invoice.status === 'expired' && (
                <Banner
                    status="warning"
                    title="Invoice kedaluwarsa"
                    description="Invoice ini melewati jatuh tempo. Buat invoice baru dari menu Langganan & Tagihan."
                    endContent={<Button label="Buat Invoice Baru" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Grid columns={{ minWidth: 280, max: 2 }} gap={5} align="start">
                <Card padding={5}>
                    <VStack gap={3}>
                        <Heading level={3}>Detail Tagihan</Heading>
                        <VStack gap={2}>
                            <HStack gap={2} hAlign="between" vAlign="center">
                                <Text type="body" color="secondary">
                                    Perusahaan
                                </Text>
                                <Text type="body" weight="semibold">
                                    {invoice.company_name ?? tenant.company_name}
                                </Text>
                            </HStack>
                            <Divider />
                            <HStack gap={2} hAlign="between" vAlign="center">
                                <Text type="body" color="secondary">
                                    Dibuat
                                </Text>
                                <Text type="body" weight="semibold">
                                    {formatDate(invoice.created_at)}
                                </Text>
                            </HStack>
                            <Divider />
                            <HStack gap={2} hAlign="between" vAlign="center">
                                <Text type="body" color="secondary">
                                    Jatuh Tempo
                                </Text>
                                <Text type="body" weight="semibold">
                                    {formatDate(invoice.due_at)}
                                </Text>
                            </HStack>
                            <Divider />
                            <HStack gap={2} hAlign="between" vAlign="center">
                                <Text type="body" color="secondary">
                                    Status
                                </Text>
                                <Badge label={invoice.status_label} variant={invoiceBadgeVariant(invoice.status)} />
                            </HStack>
                            {invoice.verified_at && (
                                <HStack gap={2} hAlign="between" vAlign="center">
                                    <Text type="body" color="secondary">
                                        Terverifikasi
                                    </Text>
                                    <Text type="body" weight="semibold">
                                        {formatDate(invoice.verified_at)}
                                    </Text>
                                </HStack>
                            )}
                        </VStack>
                    </VStack>
                </Card>

                <Card padding={5}>
                    <VStack gap={3}>
                        <Heading level={3}>Cara Pembayaran Manual</Heading>
                        <Text type="body" color="secondary">
                            1. Transfer sebesar{' '}
                            <span className="font-semibold whitespace-nowrap tabular-nums">{invoice.total_label}</span>{' '}
                            sesuai instruksi pembayaran dari tim kami.
                        </Text>
                        <Text type="body" color="secondary">
                            2. Unggah bukti pembayaran (foto atau PDF) pada formulir di halaman ini.
                        </Text>
                        <Text type="body" color="secondary">
                            3. Tim kami memverifikasi pembayaran, lalu paket atau layanan Anda aktif otomatis.
                        </Text>
                        {wa_center_link && (
                            <Button
                                label="Konfirmasi via WhatsApp"
                                variant="secondary"
                                href={wa_center_link}
                                target="_blank"
                                rel="noopener noreferrer"
                            />
                        )}
                    </VStack>
                </Card>
            </Grid>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Rincian Item</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={invoice.items}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Tidak ada item"
                                    description="Rincian item invoice akan muncul di sini."
                                />
                            }
                            columns={[
                                {
                                    key: 'description',
                                    header: 'DESKRIPSI',
                                    width: proportional(1, { minWidth: 152 }),
                                    renderCell: (row: BndInvoiceItem) => row.description,
                                },
                                {
                                    key: 'period',
                                    header: 'PERIODE',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoiceItem) => periodLabel(row.period_months),
                                },
                                {
                                    key: 'qty',
                                    header: 'QTY',
                                    width: proportional(1, { minWidth: 110 }),
                                    renderCell: (row: BndInvoiceItem) => String(row.quantity),
                                },
                                {
                                    key: 'unit',
                                    header: 'HARGA SATUAN',
                                    width: proportional(1, { minWidth: 116 }),
                                    renderCell: (row: BndInvoiceItem) => (
                                        <PriceTag amount={row.unit_price_label} size="sm" />
                                    ),
                                },
                                {
                                    key: 'total',
                                    header: 'TOTAL',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoiceItem) => (
                                        <PriceTag amount={row.total_label} size="sm" />
                                    ),
                                },
                            ]}
                        />
                    </VStack>
                    <HStack gap={2} hAlign="between" vAlign="center" padding={6}>
                        <Text type="large" weight="bold">
                            Total Tagihan
                        </Text>
                        <Text type="display-3" weight="bold" hasTabularNumbers className="whitespace-nowrap">
                            {invoice.total_label}
                        </Text>
                    </HStack>
                    {invoice.trial_credit_days > 0 && (
                        <VStack gap={0} paddingInline={6} paddingBlock={5}>
                            <Text type="body" weight="semibold">
                                +{invoice.trial_credit_days} hari kredit sisa trial
                            </Text>
                            <Text type="supporting" color="secondary">
                                {invoice.status === 'verified'
                                    ? 'Kredit sisa masa uji coba sudah ditambahkan ke akhir periode berbayar Anda.'
                                    : 'Sisa masa uji coba Anda akan ditambahkan ke akhir periode berbayar setelah pembayaran terverifikasi.'}
                            </Text>
                        </VStack>
                    )}
                </VStack>
            </Card>

            <Card padding={5}>
                <VStack gap={4}>
                    <Heading level={3}>Bukti Pembayaran</Heading>
                    {invoice.proof_url ? (
                        <VStack gap={3}>
                            {proofIsImage && !proofBroken && (
                                <img
                                    src={invoice.proof_url}
                                    alt={`Bukti pembayaran invoice ${invoice.number}`}
                                    className="h-48 w-72 rounded-xl border border-line object-contain"
                                    onError={() => setProofBroken(true)}
                                />
                            )}
                            {proofBroken && (
                                <Text type="body" color="secondary">
                                    Berkas bukti tidak dapat ditampilkan sebagai gambar. Gunakan tautan di bawah untuk membuka berkasnya.
                                </Text>
                            )}
                            <HStack gap={2} wrap="wrap">
                                <Button
                                    label="Lihat Bukti Pembayaran"
                                    variant="secondary"
                                    href={invoice.proof_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                />
                            </HStack>
                        </VStack>
                    ) : (
                        <Text type="body" color="secondary">
                            Bukti pembayaran belum diunggah.
                        </Text>
                    )}

                    {canUploadProof && (
                        <VStack gap={3}>
                            <Divider />
                            <Text type="body" weight="semibold">
                                {invoice.status === 'rejected'
                                    ? 'Unggah Ulang Bukti Pembayaran'
                                    : 'Unggah Bukti Pembayaran'}
                            </Text>
                            <FileInput
                                label="Berkas Bukti Pembayaran"
                                value={form.data.proof}
                                onChange={(files) => form.setData('proof', files instanceof File ? files : null)}
                                accept="image/*,.pdf"
                                description="Foto struk transfer atau PDF bukti pembayaran."
                                isRequired
                                status={form.errors.proof ? { type: 'error', message: form.errors.proof } : undefined}
                            />
                            <HStack gap={2} wrap="wrap">
                                <Button
                                    label="Kirim Bukti Pembayaran"
                                    variant="primary"
                                    isLoading={form.processing}
                                    onClick={submitProof}
                                />
                                {wa_center_link && (
                                    <Button
                                        label="Kirim juga via WhatsApp"
                                        variant="secondary"
                                        href={wa_center_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    />
                                )}
                            </HStack>
                        </VStack>
                    )}
                </VStack>
            </Card>
        </AppLayout>
    );
}
