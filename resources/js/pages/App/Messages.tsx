import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PaginationBar from '../../components/PaginationBar';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type { BndContactMessage, BndTenant, Paginator } from '../../types';

type Props = {
    tenant: BndTenant;
    messages: Paginator<BndContactMessage>;
};

function formatDate(value: string | null): string {
    return value ? value.slice(0, 16) : '—';
}

export default function Messages({ tenant, messages }: Props) {
    const confirm = useConfirm();

    async function destroy(message: BndContactMessage) {
        const ok = await confirm({
            title: 'Hapus Pesan?',
            description: `Pesan dari "${message.name}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`,
            actionLabel: 'Hapus Pesan',
            variant: 'destructive',
        });
        if (!ok) {
            return;
        }
        router.delete(`/app/pesan/${message.id}`, { preserveScroll: true });
    }
    const unreadOnPage = messages.data.filter((message) => !message.is_read).length;

    return (
        <AppLayout title="Pesan Masuk">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                        <Heading level={1}>Pesan Masuk</Heading>
                        {unreadOnPage > 0 && <Badge label={`${unreadOnPage} baru di halaman ini`} variant="info" />}
                    </HStack>
                    <Text type="body" color="secondary">
                        Pesan dari formulir kontak website {tenant.company_name}. Total {messages.total} pesan.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            <Card padding={0}>
                <VStack gap={0} className="overflow-x-auto">
                    <Table
                        data={messages.data}
                        idKey="id"
                        hasHover
                        emptyState={
                            <EmptyState
                                title="Belum ada pesan"
                                description="Pesan dari pengunjung melalui formulir kontak website akan muncul di sini."
                            />
                        }
                        columns={[
                            {
                                key: 'sender',
                                header: 'PENGIRIM',
                                width: proportional(1.2, { minWidth: 200 }),
                                renderCell: (row: BndContactMessage) => (
                                    <VStack gap={0}>
                                        <Text type="body" weight={row.is_read ? 'normal' : 'semibold'}>
                                            {row.name}
                                        </Text>
                                        <Text type="supporting" color="secondary">
                                            {[row.email, row.phone].filter(Boolean).join(' · ') || '—'}
                                        </Text>
                                    </VStack>
                                ),
                            },
                            {
                                key: 'message',
                                header: 'PESAN',
                                width: proportional(2, { minWidth: 260 }),
                                renderCell: (row: BndContactMessage) => (
                                    <Text type="body" maxLines={3}>
                                        {row.message}
                                    </Text>
                                ),
                            },
                            {
                                key: 'status',
                                header: 'STATUS',
                                width: pixel(140),
                                renderCell: (row: BndContactMessage) => (
                                    <Badge
                                        label={row.is_read ? 'Sudah Dibaca' : 'Baru'}
                                        variant={row.is_read ? 'neutral' : 'info'}
                                    />
                                ),
                            },
                            {
                                key: 'date',
                                header: 'TANGGAL',
                                width: pixel(150),
                                renderCell: (row: BndContactMessage) => formatDate(row.created_at),
                            },
                            {
                                key: 'aksi',
                                header: 'AKSI',
                                width: pixel(300),
                                renderCell: (row: BndContactMessage) => (
                                    <HStack gap={2} wrap="wrap">
                                        {!row.is_read && (
                                            <Button
                                                label="Tandai Dibaca"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() =>
                                                    router.post(
                                                        `/app/pesan/${row.id}/read`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                            />
                                        )}
                                        {row.phone && (
                                            <Button
                                                label="Balas via WhatsApp"
                                                size="sm"
                                                variant="ghost"
                                                href={`https://wa.me/${row.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            />
                                        )}
                                        <Button
                                            label="Hapus"
                                            size="sm"
                                            variant="destructive"
                                            onClick={() => void destroy(row)}
                                        />
                                    </HStack>
                                ),
                            },
                        ]}
                    />
                </VStack>
            </Card>

            <PaginationBar paginator={messages} />
        </AppLayout>
    );
}
