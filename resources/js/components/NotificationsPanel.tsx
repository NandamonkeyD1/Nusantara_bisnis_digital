import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PageHeader from './PageHeader';
import PaginationBar from './PaginationBar';
import SectionBlock from './SectionBlock';
import StatusText from './StatusText';
import type { BndNotification, Paginator } from '../types';

function formatDate(value: string | null): string {
    return value ? value.slice(0, 16) : '—';
}

export default function NotificationsPanel({
    notifications,
    basePath,
    scopeLabel,
}: {
    notifications: Paginator<BndNotification>;
    basePath: string;
    scopeLabel: string;
}) {
    const [markingAll, setMarkingAll] = useState(false);
    const unreadOnPage = notifications.data.filter((notification) => !notification.is_read).length;

    function markAllRead() {
        setMarkingAll(true);
        router.post(`${basePath}/read-all`, {}, { preserveScroll: true, onFinish: () => setMarkingAll(false) });
    }

    return (
        <>
            <PageHeader
                title="Notifikasi"
                description={`Pembaruan akun, tagihan, dan aktivitas ${scopeLabel}. Total ${notifications.total} notifikasi${unreadOnPage > 0 ? `, ${unreadOnPage} baru di halaman ini` : ''}.`}
                actions={
                    <Button
                        label="Tandai Semua Dibaca"
                        variant="secondary"
                        isDisabled={unreadOnPage === 0}
                        isLoading={markingAll}
                        onClick={markAllRead}
                    />
                }
            />

            <SectionBlock title="Daftar Notifikasi" description="Notifikasi terbaru tampil lebih dulu.">
                <Table
                    data={notifications.data}
                    idKey="id"
                    hasHover
                    density="compact"
                    emptyState={
                        <EmptyState
                            title="Belum ada notifikasi"
                            description="Pembaruan akun dan tagihan Anda akan muncul di sini."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'notification',
                            header: 'NOTIFIKASI',
                            width: proportional(1.6, { minWidth: 280 }),
                            renderCell: (row: BndNotification) => (
                                <VStack gap={0}>
                                    <Text type="body" weight={row.is_read ? 'normal' : 'semibold'}>
                                        {row.title}
                                    </Text>
                                    <Text type="supporting" color="secondary" maxLines={3}>
                                        {row.body}
                                    </Text>
                                </VStack>
                            ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(170),
                            renderCell: (row: BndNotification) => (
                                <StatusText
                                    label={row.is_read ? 'Sudah Dibaca' : 'Baru'}
                                    tone={row.is_read ? 'neutral' : 'accent'}
                                />
                            ),
                        },
                        {
                            key: 'date',
                            header: 'TANGGAL',
                            width: pixel(170),
                            renderCell: (row: BndNotification) => formatDate(row.created_at),
                        },
                        {
                            key: 'aksi',
                            header: 'AKSI',
                            width: pixel(260),
                            renderCell: (row: BndNotification) => (
                                <HStack gap={2} wrap="wrap">
                                    {row.link &&
                                        (row.link.startsWith('/') ? (
                                            <Button label="Buka" size="sm" href={row.link} as={Link} />
                                        ) : (
                                            <Button
                                                label="Buka"
                                                size="sm"
                                                href={row.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            />
                                        ))}
                                    {!row.is_read && (
                                        <Button
                                            label="Tandai Dibaca"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() =>
                                                router.post(`${basePath}/${row.id}/read`, {}, { preserveScroll: true })
                                            }
                                        />
                                    )}
                                    {row.is_read && !row.link && (
                                        <Text type="supporting" color="secondary">
                                            —
                                        </Text>
                                    )}
                                </HStack>
                            ),
                        },
                    ]}
                />
            </SectionBlock>

            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                <Text type="supporting" color="secondary">
                    Menampilkan {notifications.data.length} dari {notifications.total} notifikasi.
                </Text>
                <PaginationBar paginator={notifications} />
            </HStack>
        </>
    );
}
