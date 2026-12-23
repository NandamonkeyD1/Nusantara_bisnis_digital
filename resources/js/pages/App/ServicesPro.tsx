import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PriceTag from '../../components/PriceTag';
import AppLayout from '../../layouts/AppLayout';
import type { BndProfessionalService, BndServiceOrder, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    services: BndProfessionalService[];
    orders: BndServiceOrder[];
    wa_center_link: string | null;
};

function formatRupiah(amount: number): string {
    return `Rp${amount.toLocaleString('id-ID')}`;
}

function formatDate(value: string | null): string {
    return value ? value.slice(0, 10) : '—';
}

function orderBadgeVariant(status: string): 'success' | 'warning' | 'info' | 'error' | 'neutral' {
    switch (status) {
        case 'completed':
            return 'success';
        case 'active':
        case 'in_progress':
            return 'info';
        case 'pending':
            return 'warning';
        case 'cancelled':
            return 'error';
        default:
            return 'neutral';
    }
}

export default function ServicesPro({ tenant, services, orders, wa_center_link }: Props) {
    const [quantities, setQuantities] = useState<Record<number, number>>({});
    const [orderingId, setOrderingId] = useState<number | null>(null);

    function quantityOf(serviceId: number): number {
        return quantities[serviceId] ?? 1;
    }

    function order(service: BndProfessionalService) {
        setOrderingId(service.id);
        router.post(
            '/app/layanan-profesional/order',
            { service_id: service.id, qty: quantityOf(service.id) },
            { onFinish: () => setOrderingId(null) },
        );
    }

    return (
        <AppLayout title="Layanan Profesional">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Layanan Profesional</Heading>
                    <Text type="body" color="secondary">
                        Bantuan profesional tim Nusantara Bisnis Digital untuk website {tenant.company_name}.
                    </Text>
                </VStack>
                {wa_center_link && (
                    <Button
                        label="Konsultasi via WhatsApp"
                        variant="secondary"
                        href={wa_center_link}
                        target="_blank"
                        rel="noopener noreferrer"
                    />
                )}
            </HStack>

            <Banner
                status="info"
                title="Pemesanan membuat invoice"
                description="Setelah menekan Pesan, invoice layanan dibuat. Selesaikan pembayaran agar pengerjaan dimulai. Status pengerjaan dapat dipantau di tabel pesanan Anda."
            />

            {services.length === 0 ? (
                <EmptyState
                    title="Belum ada layanan profesional"
                    description="Layanan profesional yang tersedia akan muncul di sini."
                />
            ) : (
                <Grid columns={{ minWidth: 280, max: 3 }} gap={5} align="start">
                    {services.map((service) => {
                        const qty = quantityOf(service.id);
                        return (
                            <Card key={service.id} padding={5} elevation="low">
                                <VStack gap={3}>
                                    <VStack gap={1}>
                                        <Heading level={3}>{service.name}</Heading>
                                        {service.description && (
                                            <Text type="body" color="secondary">
                                                {service.description}
                                            </Text>
                                        )}
                                    </VStack>
                                    <Text
                                        type="display-3"
                                        weight="bold"
                                        hasTabularNumbers
                                        className="whitespace-nowrap"
                                    >
                                        {service.price_label}
                                    </Text>
                                    <NumberInput
                                        label="Jumlah (Qty)"
                                        value={qty}
                                        onChange={(value) =>
                                            setQuantities((previous) => ({ ...previous, [service.id]: value }))
                                        }
                                        min={1}
                                        max={20}
                                        isIntegerOnly
                                        hasNumberSteppers
                                    />
                                    <HStack gap={2} hAlign="between" vAlign="center">
                                        <Text type="body" color="secondary">
                                            Total
                                        </Text>
                                        <PriceTag amount={formatRupiah(service.price * qty)} />
                                    </HStack>
                                    <Button
                                        label="Pesan Layanan"
                                        variant="primary"
                                        isLoading={orderingId === service.id}
                                        onClick={() => order(service)}
                                    />
                                </VStack>
                            </Card>
                        );
                    })}
                </Grid>
            )}

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Pesanan Saya</Heading>
                        <Text type="body" color="secondary">
                            Status pengerjaan layanan profesional yang Anda pesan.
                        </Text>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={orders}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada pesanan"
                                    description="Pesanan layanan profesional Anda akan muncul di sini."
                                />
                            }
                            columns={[
                                {
                                    key: 'service',
                                    header: 'LAYANAN',
                                    width: proportional(1, { minWidth: 220 }),
                                    renderCell: (row: BndServiceOrder) => row.service_name,
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndServiceOrder) => (
                                        <Badge label={row.status_label} variant={orderBadgeVariant(row.status)} />
                                    ),
                                },
                                {
                                    key: 'notes',
                                    header: 'CATATAN',
                                    width: proportional(1, { minWidth: 200 }),
                                    renderCell: (row: BndServiceOrder) => row.notes ?? '—',
                                },
                                {
                                    key: 'date',
                                    header: 'TANGGAL',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndServiceOrder) => formatDate(row.created_at),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 170 }),
                                    renderCell: () => (
                                        <Button
                                            label="Lihat Tagihan"
                                            size="sm"
                                            variant="ghost"
                                            href="/app/langganan"
                                            as={Link}
                                        />
                                    ),
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
