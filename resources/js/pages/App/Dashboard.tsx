import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { CreditCardIcon, EnvelopeIcon, GlobeAltIcon, SwatchIcon } from '@heroicons/react/24/outline';
import QuotaMeter from '../../components/QuotaMeter';
import StatCard from '../../components/StatCard';
import AppLayout from '../../layouts/AppLayout';
import { useEntrance } from '../../lib/motion';
import { useAppToast } from '../../lib/toast';
import type { BndEntitlement, BndSubscription, BndTenant, BndTemplate, BndWebsite } from '../../types';

type MessagePreview = {
    id: number;
    name: string;
    is_read: boolean;
    created_at: string | null;
};

type NotificationPreview = {
    id: number;
    title: string;
    body: string;
    is_read: boolean;
    created_at: string | null;
};

type InvoicePreview = {
    id: number;
    number: string;
    status: string;
    status_label: string;
    total_label: string;
    due_at: string | null;
};

type Props = {
    tenant: BndTenant;
    website: BndWebsite;
    template: BndTemplate;
    entitlement: BndEntitlement;
    subscription: BndSubscription | null;
    messages: MessagePreview[];
    unread_messages: number;
    notifications: NotificationPreview[];
    invoices: InvoicePreview[];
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

export default function Dashboard({
    tenant,
    website,
    template,
    entitlement,
    subscription,
    messages,
    unread_messages,
    notifications,
    invoices,
    wa_center_link,
}: Props) {
    const [publishing, setPublishing] = useState(false);
    const servicesQuota = entitlement.quotas.find((quota) => quota.key === 'services');
    const publicAddress =
        tenant.custom_domain && tenant.domain_verified ? `https://${tenant.custom_domain}` : tenant.site_path;
    const canPublish = website.is_published || entitlement.website_online;

    const steps: { label: string; description: string; done: boolean; href: string; action: string }[] = [
        {
            label: 'Lengkapi profil perusahaan',
            description: 'Nama, deskripsi, kontak, dan alamat perusahaan Anda.',
            done: Boolean(tenant.description && tenant.phone),
            href: '/app/profil',
            action: 'Isi Profil',
        },
        {
            label: 'Pilih template & tampilan',
            description: 'Template, warna, dan judul utama (hero) website.',
            done: Boolean(website.hero_title),
            href: '/app/tampilan',
            action: 'Atur Tampilan',
        },
        {
            label: 'Tambah layanan',
            description: 'Layanan yang ditampilkan di website perusahaan Anda.',
            done: (servicesQuota?.used ?? 0) > 0,
            href: '/app/konten/layanan',
            action: 'Tambah Layanan',
        },
        {
            label: 'Publikasikan website',
            description: 'Buat website Anda dapat diakses publik.',
            done: website.is_published,
            href: '/app/pratinjau',
            action: 'Pratinjau & Publikasikan',
        },
    ];

    const toast = useAppToast();
    const entranceRef = useEntrance<HTMLDivElement>();

    function togglePublish() {
        if (!canPublish) {
            toast.warning(
                'Langganan tidak aktif',
                'Website hanya dapat dipublikasikan saat langganan aktif. Perpanjang langganan untuk mempublikasikan website.',
            );
            return;
        }
        setPublishing(true);
        router.post('/app/tampilan/publish', {}, { preserveScroll: true, onFinish: () => setPublishing(false) });
    }

    return (
        <AppLayout title="Dashboard">
            <div ref={entranceRef} className="contents">
                <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                    <VStack gap={1}>
                        <Heading level={1}>Dashboard</Heading>
                        <Text type="body" color="secondary">
                            Selamat datang, {tenant.company_name}. Kelola website company profile Anda dari sini.
                        </Text>
                    </VStack>
                    <HStack gap={2} wrap="wrap">
                        <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
                        <Button
                            label={website.is_published ? 'Turunkan dari Publik' : 'Publikasikan Website'}
                            variant={website.is_published ? 'secondary' : 'primary'}
                            isLoading={publishing}
                            onClick={togglePublish}
                        />
                    </HStack>
                </HStack>

                {!entitlement.can_edit && (
                    <Banner
                        status="warning"
                        title="Langganan tidak aktif"
                        description="Editor konten dibatasi sampai pembayaran terverifikasi. Perpanjang langganan untuk kembali mengedit website."
                        endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                    />
                )}

                <Grid columns={{ minWidth: 240, max: 4 }} gap={5}>
                    <StatCard
                        label="Status Website"
                        value={website.is_published ? 'Terpublikasi' : 'Draft'}
                        tone="blue"
                        icon={GlobeAltIcon}
                        note={
                            <>
                                {publicAddress}{' '}
                                <Button
                                    label="Buka Website"
                                    size="sm"
                                    variant="ghost"
                                    href={tenant.site_path}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                />{' '}
                                <Button label="Atur Domain" size="sm" variant="ghost" href="/app/domain" as={Link} />
                            </>
                        }
                    />
                    <StatCard
                        label="Paket Langganan"
                        value={entitlement.package_name ?? 'Belum Ada Paket'}
                        tone="gold"
                        icon={CreditCardIcon}
                        note={
                            subscription
                                ? `${subscription.status_label} · berlaku s.d. ${formatDate(subscription.ends_at)}${subscription.trial_ends_at ? ` · uji coba s.d. ${formatDate(subscription.trial_ends_at)}` : ''}`
                                : 'Aktifkan paket untuk mempublikasikan website.'
                        }
                    />
                    <StatCard
                        label="Pesan Belum Dibaca"
                        value={String(unread_messages)}
                        tone="teal"
                        icon={EnvelopeIcon}
                        note={
                            <Button label="Lihat Pesan Masuk" size="sm" variant="ghost" href="/app/pesan" as={Link} />
                        }
                    />
                    <StatCard
                        label="Template Aktif"
                        value={template.name}
                        tone="purple"
                        icon={SwatchIcon}
                        note={`${template.tier_label} · font ${website.font_family}`}
                    />
                </Grid>

                <Grid columns={{ minWidth: 320, max: 2 }} gap={5} align="start">
                    <div data-enter>
                        <div data-enter>
                            <div data-enter>
                                <div data-enter>
                                    <div data-enter>
                                        <Card padding={5}>
                                            <VStack gap={4}>
                                                <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                                                    <Heading level={3}>Kuota Konten</Heading>
                                                    <Badge
                                                        label={entitlement.state_label}
                                                        variant={entitlement.can_edit ? 'success' : 'warning'}
                                                    />
                                                </HStack>
                                                <VStack gap={3}>
                                                    {entitlement.quotas.map((quota) => (
                                                        <QuotaMeter
                                                            key={quota.key}
                                                            quota={quota}
                                                            note={
                                                                quota.key === 'pages'
                                                                    ? 'Hanya halaman aktif yang dihitung.'
                                                                    : undefined
                                                            }
                                                        />
                                                    ))}
                                                </VStack>
                                                <Button
                                                    label="Tambah Kuota dengan Add-on"
                                                    variant="secondary"
                                                    href="/app/langganan"
                                                    as={Link}
                                                />
                                            </VStack>
                                        </Card>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <Card padding={5}>
                        <VStack gap={4}>
                            <Heading level={3}>Langkah Awal</Heading>
                            <VStack gap={3}>
                                {steps.map((step, index) => (
                                    <VStack key={step.label} gap={3}>
                                        {index > 0 && <Divider />}
                                        <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                                            <VStack gap={0}>
                                                <HStack gap={2} vAlign="center" wrap="wrap">
                                                    <Text type="body" weight="semibold">
                                                        {index + 1}. {step.label}
                                                    </Text>
                                                    <Badge
                                                        label={step.done ? 'Selesai' : 'Belum'}
                                                        variant={step.done ? 'success' : 'neutral'}
                                                    />
                                                </HStack>
                                                <Text type="supporting" color="secondary">
                                                    {step.description}
                                                </Text>
                                            </VStack>
                                            <Button
                                                label={step.action}
                                                size="sm"
                                                variant="secondary"
                                                href={step.href}
                                                as={Link}
                                            />
                                        </HStack>
                                    </VStack>
                                ))}
                            </VStack>
                        </VStack>
                    </Card>
                </Grid>

                <Grid columns={{ minWidth: 320, max: 2 }} gap={5} align="start">
                    <Card padding={5}>
                        <VStack gap={3}>
                            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                                <Heading level={3}>Pesan Terbaru</Heading>
                                <Button label="Semua Pesan" size="sm" variant="ghost" href="/app/pesan" as={Link} />
                            </HStack>
                            {messages.length === 0 ? (
                                <EmptyState
                                    title="Belum ada pesan"
                                    description="Pesan dari formulir kontak website akan muncul di sini."
                                />
                            ) : (
                                <VStack gap={2}>
                                    {messages.map((message) => (
                                        <HStack key={message.id} gap={2} hAlign="between" vAlign="center" wrap="wrap">
                                            <VStack gap={0}>
                                                <Text type="body" weight={message.is_read ? 'normal' : 'semibold'}>
                                                    {message.name}
                                                </Text>
                                                <Text type="supporting" color="secondary">
                                                    {formatDate(message.created_at)}
                                                </Text>
                                            </VStack>
                                            {!message.is_read && <Badge label="Baru" variant="info" />}
                                        </HStack>
                                    ))}
                                </VStack>
                            )}
                        </VStack>
                    </Card>

                    <Card padding={5}>
                        <VStack gap={3}>
                            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                                <Heading level={3}>Notifikasi Terbaru</Heading>
                                <Button
                                    label="Semua Notifikasi"
                                    size="sm"
                                    variant="ghost"
                                    href="/app/notifikasi"
                                    as={Link}
                                />
                            </HStack>
                            {notifications.length === 0 ? (
                                <EmptyState
                                    title="Belum ada notifikasi"
                                    description="Pembaruan akun dan tagihan akan muncul di sini."
                                />
                            ) : (
                                <VStack gap={2}>
                                    {notifications.map((notification) => (
                                        <VStack key={notification.id} gap={0}>
                                            <HStack gap={2} vAlign="center" wrap="wrap">
                                                <Text type="body" weight={notification.is_read ? 'normal' : 'semibold'}>
                                                    {notification.title}
                                                </Text>
                                                {!notification.is_read && <Badge label="Baru" variant="info" />}
                                            </HStack>
                                            <Text type="supporting" color="secondary" maxLines={2}>
                                                {notification.body}
                                            </Text>
                                        </VStack>
                                    ))}
                                </VStack>
                            )}
                        </VStack>
                    </Card>
                </Grid>

                <div data-enter>
                    <Card padding={0}>
                        <VStack gap={0}>
                            <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap" padding={6}>
                                <Heading level={3}>Invoice Terakhir</Heading>
                                <Button
                                    label="Langganan & Tagihan"
                                    size="sm"
                                    variant="secondary"
                                    href="/app/langganan"
                                    as={Link}
                                />
                            </HStack>
                            <VStack gap={0} className="overflow-x-auto">
                                <Table
                                    data={invoices}
                                    idKey="id"
                                    hasHover
                                    emptyState={
                                        <EmptyState
                                            title="Belum ada invoice"
                                            description="Invoice langganan dan add-on akan muncul di sini."
                                        />
                                    }
                                    columns={[
                                        {
                                            key: 'number',
                                            header: 'NOMOR INVOICE',
                                            width: proportional(1, { minWidth: 200 }),
                                            renderCell: (row: InvoicePreview) => (
                                                <Text type="body" weight="semibold">
                                                    {row.number}
                                                </Text>
                                            ),
                                        },
                                        {
                                            key: 'status',
                                            header: 'STATUS',
                                            width: proportional(1, { minWidth: 150 }),
                                            renderCell: (row: InvoicePreview) => (
                                                <Badge
                                                    label={row.status_label}
                                                    variant={invoiceBadgeVariant(row.status)}
                                                />
                                            ),
                                        },
                                        {
                                            key: 'total',
                                            header: 'TOTAL',
                                            width: proportional(1, { minWidth: 150 }),
                                            renderCell: (row: InvoicePreview) => (
                                                <span className="whitespace-nowrap tabular-nums">
                                                    {row.total_label}
                                                </span>
                                            ),
                                        },
                                        {
                                            key: 'due',
                                            header: 'JATUH TEMPO',
                                            width: proportional(1, { minWidth: 150 }),
                                            renderCell: (row: InvoicePreview) => formatDate(row.due_at),
                                        },
                                        {
                                            key: 'aksi',
                                            header: 'AKSI',
                                            width: proportional(1, { minWidth: 170 }),
                                            renderCell: (row: InvoicePreview) => (
                                                <Button
                                                    label="Lihat Invoice"
                                                    size="sm"
                                                    variant="secondary"
                                                    href={`/app/langganan/invoice/${row.id}`}
                                                    as={Link}
                                                />
                                            ),
                                        },
                                    ]}
                                />
                            </VStack>
                        </VStack>
                    </Card>
                </div>

                {wa_center_link && (
                    <Card padding={5}>
                        <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                            <VStack gap={0}>
                                <Heading level={3}>Butuh Bantuan?</Heading>
                                <Text type="body" color="secondary">
                                    Tim Nusantara Bisnis Digital siap membantu melalui WhatsApp.
                                </Text>
                            </VStack>
                            <Button
                                label="Chat WhatsApp"
                                href={wa_center_link}
                                target="_blank"
                                rel="noopener noreferrer"
                            />
                        </HStack>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
