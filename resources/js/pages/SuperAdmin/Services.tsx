import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import PaginationBar from '../../components/PaginationBar';
import PageHeader from '../../components/PageHeader';
import SectionBlock from '../../components/SectionBlock';
import StatusText, { type StatusTone } from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndProfessionalService, Paginator } from '../../types';

type OrderRow = {
    id: number;
    company_name: string;
    service_name: string;
    status: string;
    status_label: string;
    notes: string | null;
    created_at: string | null;
};

type Props = {
    services: BndProfessionalService[];
    orders: Paginator<OrderRow>;
};

const orderTones: Record<string, StatusTone> = {
    pending: 'warning',
    active: 'accent',
    in_progress: 'accent',
    completed: 'success',
    cancelled: 'neutral',
};

const ORDER_STATUS_OPTIONS = [
    { value: 'pending', label: 'Menunggu' },
    { value: 'active', label: 'Aktif' },
    { value: 'in_progress', label: 'Dikerjakan' },
    { value: 'completed', label: 'Selesai' },
    { value: 'cancelled', label: 'Dibatalkan' },
];

type ServiceFormData = {
    name: string;
    description: string;
    price: number | null;
    price_label: string;
    is_active: boolean;
    sort_order: number | null;
};

const EMPTY_SERVICE: ServiceFormData = {
    name: '',
    description: '',
    price: null,
    price_label: '',
    is_active: true,
    sort_order: 0,
};

export default function Services({ services, orders }: Props) {
    const serviceForm = useForm<ServiceFormData>({ ...EMPTY_SERVICE });
    const orderForm = useForm({ status: 'pending', notes: '' });
    const [editing, setEditing] = useState<BndProfessionalService | null>(null);
    const [isServiceFormOpen, setIsServiceFormOpen] = useState(false);
    const confirm = useConfirm();
    const [managingOrder, setManagingOrder] = useState<OrderRow | null>(null);

    function openCreate() {
        setEditing(null);
        serviceForm.setData({ ...EMPTY_SERVICE });
        serviceForm.clearErrors();
        setIsServiceFormOpen(true);
    }

    function openEdit(service: BndProfessionalService) {
        setEditing(service);
        serviceForm.setData({
            name: service.name,
            description: service.description ?? '',
            price: service.price,
            price_label: service.price_label,
            is_active: service.is_active,
            sort_order: null,
        });
        serviceForm.clearErrors();
        setIsServiceFormOpen(true);
    }

    function submitService() {
        serviceForm.transform((data) => ({ ...data, price: data.price ?? 0 }));
        const options = { onSuccess: () => setIsServiceFormOpen(false) };
        if (editing) {
            serviceForm.post(`/superadmin/services/${editing.id}`, options);
        } else {
            serviceForm.post('/superadmin/services', options);
        }
    }

    async function deactivate(service: BndProfessionalService) {
        const ok = await confirm({
            title: 'Nonaktifkan Layanan Profesional?',
            description: `Layanan profesional "${service.name}" akan dinonaktifkan dan tidak lagi dapat dipesan tenant.`,
            actionLabel: 'Nonaktifkan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/superadmin/services/${service.id}`, { preserveScroll: true });
    }

    function openOrder(order: OrderRow) {
        setManagingOrder(order);
        orderForm.setData({ status: order.status, notes: order.notes ?? '' });
        orderForm.clearErrors();
    }

    function submitOrder() {
        if (!managingOrder) return;
        orderForm.post(`/superadmin/services/orders/${managingOrder.id}`, {
            preserveScroll: true,
            onSuccess: () => setManagingOrder(null),
        });
    }

    return (
        <AppLayout title="Layanan Profesional">
            <PageHeader
                title="Layanan Profesional"
                description="Layanan berbayar yang dapat dipesan tenant, beserta order yang masuk."
                actions={<Button label="Tambah Layanan" onClick={openCreate} />}
            />

            <SectionBlock title="Katalog Layanan" description={`${services.length} layanan terdaftar.`}>
                    <Table
                        data={services}
                        idKey="id"
                        hasHover
                        density="balanced"
                        emptyState={<EmptyState title="Belum ada layanan profesional." isCompact />}
                        columns={[
                            {
                                key: 'layanan',
                                header: 'LAYANAN',
                                width: proportional(1.4, { minWidth: 240 }),
                                renderCell: (row: BndProfessionalService) => (
                                    <VStack gap={0}>
                                        <Text type="body" weight="semibold">
                                            {row.name}
                                        </Text>
                                        {row.description && (
                                            <Text type="supporting" color="secondary">
                                                {row.description}
                                            </Text>
                                        )}
                                    </VStack>
                                ),
                            },
                            {
                                key: 'harga',
                                header: 'HARGA',
                                width: proportional(1, { minWidth: 150 }),
                                renderCell: (row: BndProfessionalService) => row.price_label,
                            },
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: proportional(1, { minWidth: 150 }),
                                renderCell: (row: BndProfessionalService) =>
                                    row.is_active ? (
                                        <StatusText label="Aktif" tone="success" />
                                    ) : (
                                        <StatusText label="Nonaktif" tone="neutral" />
                                    ),
                            },
                            {
                                key: 'aksi',
                                header: 'AKSI',
                                width: proportional(1, { minWidth: 170 }),
                                renderCell: (row: BndProfessionalService) => (
                                    <HStack gap={2}>
                                        <Button
                                            label="Edit"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => openEdit(row)}
                                        />
                                        {row.is_active && (
                                            <Button
                                                label="Nonaktifkan"
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => void deactivate(row)}
                                            />
                                        )}
                                    </HStack>
                                ),
                            },
                        ]}
                    />
            </SectionBlock>

            <SectionBlock title="Order Masuk">
                    <Table
                        data={orders.data}
                        idKey="id"
                        hasHover
                        density="balanced"
                        emptyState={<EmptyState title="Belum ada order layanan." isCompact />}
                        columns={[
                            {
                                key: 'order',
                                header: 'ORDER',
                                width: proportional(1, { minWidth: 200 }),
                                renderCell: (row: OrderRow) => (
                                    <VStack gap={0}>
                                        <Text type="body" weight="semibold">
                                            {row.service_name}
                                        </Text>
                                        <Text type="supporting" color="secondary">
                                            {row.company_name}
                                            {row.created_at ? ` · ${row.created_at}` : ''}
                                        </Text>
                                    </VStack>
                                ),
                            },
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: proportional(1, { minWidth: 150 }),
                                renderCell: (row: OrderRow) => (
                                    <StatusText label={row.status_label} tone={orderTones[row.status] ?? 'neutral'} />
                                ),
                            },
                            {
                                key: 'catatan',
                                header: 'CATATAN',
                                width: proportional(1, { minWidth: 200 }),
                                renderCell: (row: OrderRow) => row.notes ?? '-',
                            },
                            {
                                key: 'aksi',
                                header: 'AKSI',
                                width: proportional(1, { minWidth: 170 }),
                                renderCell: (row: OrderRow) => (
                                    <Button
                                        label="Kelola"
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => openOrder(row)}
                                    />
                                ),
                            },
                        ]}
                    />
            </SectionBlock>

            <PaginationBar paginator={orders} />

            <Dialog
                isOpen={isServiceFormOpen}
                onOpenChange={(open) => setIsServiceFormOpen(open)}
                purpose="form"
                width={620}
                maxHeight="88dvh"
            >
                <VStack gap={4} padding={4}>
                    <Heading level={3}>{editing ? `Edit Layanan: ${editing.name}` : 'Tambah Layanan'}</Heading>

                    <TextInput
                        label="NAMA LAYANAN"
                        value={serviceForm.data.name}
                        onChange={(value) => serviceForm.setData('name', value)}
                        status={
                            serviceForm.errors.name ? { type: 'error', message: serviceForm.errors.name } : undefined
                        }
                    />
                    <TextArea
                        label="DESKRIPSI"
                        value={serviceForm.data.description}
                        onChange={(value) => serviceForm.setData('description', value)}
                        rows={3}
                        status={
                            serviceForm.errors.description
                                ? { type: 'error', message: serviceForm.errors.description }
                                : undefined
                        }
                    />
                    <Grid columns={{ minWidth: 220, max: 2 }} gap={5}>
                        <NumberInput
                            label="HARGA (RP)"
                            min={0}
                            value={serviceForm.data.price}
                            onChange={(value) => serviceForm.setData('price', value)}
                            status={
                                serviceForm.errors.price
                                    ? { type: 'error', message: serviceForm.errors.price }
                                    : undefined
                            }
                        />
                        <TextInput
                            label="LABEL HARGA"
                            value={serviceForm.data.price_label}
                            onChange={(value) => serviceForm.setData('price_label', value)}
                            placeholder="Kosongkan untuk format otomatis"
                            status={
                                serviceForm.errors.price_label
                                    ? { type: 'error', message: serviceForm.errors.price_label }
                                    : undefined
                            }
                        />
                    </Grid>
                    <Grid columns={{ minWidth: 200, max: 2 }} gap={5}>
                        <CheckboxInput
                            label="Layanan aktif"
                            value={serviceForm.data.is_active}
                            onChange={(checked) => serviceForm.setData('is_active', checked === true)}
                        />
                        <NumberInput
                            label="URUTAN TAMPIL"
                            min={0}
                            value={serviceForm.data.sort_order}
                            onChange={(value) => serviceForm.setData('sort_order', value)}
                            placeholder={editing ? 'Kosongkan untuk mempertahankan' : '0'}
                        />
                    </Grid>

                    <HStack gap={2}>
                        <Button label="Simpan Layanan" onClick={submitService} isLoading={serviceForm.processing} />
                        <Button label="Batal" variant="secondary" onClick={() => setIsServiceFormOpen(false)} />
                    </HStack>
                </VStack>
            </Dialog>

            <Dialog
                isOpen={managingOrder !== null}
                onOpenChange={(open) => {
                    if (!open) setManagingOrder(null);
                }}
                purpose="form"
                width={520}
            >
                <VStack gap={4} padding={4}>
                    <Heading level={3}>Kelola Order</Heading>
                    {managingOrder && (
                        <Text type="body" color="secondary">
                            {managingOrder.service_name} — {managingOrder.company_name}
                        </Text>
                    )}
                    <Selector
                        label="STATUS ORDER"
                        value={orderForm.data.status}
                        placeholder="Pilih status"
                        options={ORDER_STATUS_OPTIONS}
                        onChange={(value) => orderForm.setData('status', value ?? 'pending')}
                        status={
                            orderForm.errors.status ? { type: 'error', message: orderForm.errors.status } : undefined
                        }
                    />
                    <TextArea
                        label="CATATAN UNTUK TENANT"
                        value={orderForm.data.notes}
                        onChange={(value) => orderForm.setData('notes', value)}
                        placeholder="Catatan progres pengerjaan (opsional)"
                        rows={3}
                        status={orderForm.errors.notes ? { type: 'error', message: orderForm.errors.notes } : undefined}
                    />
                    <Text type="supporting" color="secondary">
                        Tenant menerima notifikasi setiap kali status order berubah.
                    </Text>
                    <HStack gap={2}>
                        <Button label="Simpan Status" onClick={submitOrder} isLoading={orderForm.processing} />
                        <Button label="Batal" variant="secondary" onClick={() => setManagingOrder(null)} />
                    </HStack>
                </VStack>
            </Dialog>
        </AppLayout>
    );
}
