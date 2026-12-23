import { Link, router } from '@inertiajs/react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { Link as AstryxLink } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { pixel, proportional, Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PageHeader from '../../components/PageHeader';
import PriceTag from '../../components/PriceTag';
import SectionBlock from '../../components/SectionBlock';
import StatusText, {
    invoiceStatusTones,
    subscriptionStatusTones,
    tenantStatusTones,
} from '../../components/StatusText';
import AppLayout from '../../layouts/AppLayout';
import { useConfirm } from '../../lib/toast';
import type {
    BndEntitlement,
    BndInvoice,
    BndQuotaRow,
    BndSubscription,
    BndTenant,
    BndTenantAddon,
    BndWebsite,
} from '../../types';

type Owner = { id: number; name: string; email: string; phone: string | null };

type Props = {
    tenant: BndTenant;
    owner: Owner | null;
    website: BndWebsite | null;
    entitlement: BndEntitlement;
    subscriptions: BndSubscription[];
    invoices: BndInvoice[];
    tenant_addons: BndTenantAddon[];
};

const statusLabels: Record<string, string> = {
    active: 'Aktif',
    suspended: 'Ditangguhkan',
    terminated: 'Diakhiri',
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

function QuotaBar({ quota }: { quota: BndQuotaRow }) {
    const unlimited = quota.limit <= 0;
    const pct = unlimited ? 0 : Math.min(100, Math.round((quota.used / quota.limit) * 100));
    const full = !unlimited && quota.used >= quota.limit;

    return (
        <VStack gap={1}>
            <HStack gap={2} vAlign="center" wrap="wrap">
                <Text type="body">
                    {unlimited ? `${quota.used} terpakai · tanpa batas` : `${quota.used} dari ${quota.limit}`}
                </Text>
                {full && <StatusText label="Penuh" tone="error" />}
            </HStack>
            {!unlimited && (
                <ProgressBar
                    value={pct}
                    label={`Kuota ${quota.label}: ${quota.used} dari ${quota.limit}`}
                    isLabelHidden
                    variant={full ? 'error' : 'accent'}
                />
            )}
        </VStack>
    );
}

export default function TenantDetail({
    tenant,
    owner,
    website,
    entitlement,
    subscriptions,
    invoices,
    tenant_addons,
}: Props) {
    const confirm = useConfirm();

    async function changeStatus(action: {
        value: string;
        label: string;
        variant: 'primary' | 'secondary' | 'destructive';
    }) {
        const descriptions: Record<string, string> = {
            active: `Akun ${tenant.company_name} akan diaktifkan kembali dan tenant dapat mengelola websitenya.`,
            suspended: `Akun ${tenant.company_name} akan ditangguhkan. Akses tenant dibatasi sampai akun diaktifkan kembali.`,
            terminated: `Akun ${tenant.company_name} akan diakhiri. Tenant tidak dapat lagi mengakses workspace-nya.`,
        };
        const ok = await confirm({
            title: `${action.label} Tenant?`,
            description: descriptions[action.value] ?? `Status akun ${tenant.company_name} akan diubah.`,
            actionLabel: action.label,
            variant: action.value === 'active' ? 'primary' : 'destructive',
        });
        if (!ok) {
            return;
        }
        router.post(`/superadmin/tenants/${tenant.id}/status`, { status: action.value }, { preserveScroll: true });
    }

    async function verifyDomain() {
        const ok = await confirm({
            title: 'Verifikasi Domain?',
            description: `Domain ${tenant.custom_domain} milik ${tenant.company_name} akan ditandai terverifikasi dan menjadi alamat resmi website tenant.`,
            actionLabel: 'Verifikasi Domain',
            variant: 'primary',
        });
        if (!ok) {
            return;
        }
        router.post(`/superadmin/tenants/${tenant.id}/verify-domain`, {}, { preserveScroll: true });
    }

    const statusActions: { value: string; label: string; variant: 'primary' | 'secondary' | 'destructive' }[] = [
        { value: 'active', label: 'Aktifkan', variant: 'primary' },
        { value: 'suspended', label: 'Tangguhkan', variant: 'secondary' },
        { value: 'terminated', label: 'Akhiri Akun', variant: 'destructive' },
    ];

    return (
        <AppLayout title={`Tenant: ${tenant.company_name}`}>
            <PageHeader
                title={tenant.company_name}
                description={`${tenant.site_path}${tenant.business_category ? ` · ${tenant.business_category}` : ''}`}
                breadcrumbs={[
                    { label: 'Dashboard', href: '/superadmin/dashboard' },
                    { label: 'Tenant', href: '/superadmin/tenants' },
                    { label: tenant.company_name },
                ]}
                actions={
                    <HStack gap={2} wrap="wrap">
                        <Button label="Lihat Website" variant="secondary" href={tenant.site_path} />
                        {owner && (
                            <Button
                                label="Edit User Pemilik"
                                variant="secondary"
                                href={`/superadmin/users/${owner.id}/edit`}
                                as={Link}
                            />
                        )}
                    </HStack>
                }
            />

            <HStack gap={4} vAlign="center" wrap="wrap">
                <StatusText label={statusLabels[tenant.status] ?? tenant.status} tone={tenantStatusTones[tenant.status] ?? 'neutral'} />
                <StatusText
                    label={entitlement.state_label}
                    tone={subscriptionStatusTones[entitlement.state] ?? 'neutral'}
                />
                <StatusText
                    label={website?.is_published ? 'Website Terpublikasi' : 'Website Draft'}
                    tone={website?.is_published ? 'success' : 'neutral'}
                />
            </HStack>

            <Grid columns={{ minWidth: 340, max: 2 }} gap={5}>
                <SectionBlock title="Profil Tenant" description="Data perusahaan yang tampil dan dipakai tenant.">
                    <VStack gap={4} padding={6}>
                        <Grid columns={{ minWidth: 160, max: 2 }} gap={5}>
                            <InfoRow label="Nama Perusahaan" value={tenant.company_name} />
                            <InfoRow label="Slug" value={tenant.slug} />
                            <InfoRow label="Alamat Website" value={tenant.site_path} />
                            <InfoRow label="Kategori Bisnis" value={tenant.business_category ?? '-'} />
                            <InfoRow
                                label="Tahun Berdiri"
                                value={tenant.founded_year ? String(tenant.founded_year) : '-'}
                            />
                            <InfoRow
                                label="Kota / Provinsi"
                                value={[tenant.city, tenant.province].filter(Boolean).join(', ') || '-'}
                            />
                            <InfoRow label="Telepon" value={tenant.phone ?? '-'} />
                            <InfoRow label="Email" value={tenant.email ?? '-'} />
                            <InfoRow label="WhatsApp" value={tenant.whatsapp ?? '-'} />
                            <InfoRow label="Alamat" value={tenant.address ?? '-'} />
                        </Grid>
                        {tenant.tagline && <InfoRow label="Tagline" value={tenant.tagline} />}
                        {tenant.description && <InfoRow label="Deskripsi" value={tenant.description} />}
                    </VStack>
                </SectionBlock>

                <VStack gap={4}>
                    <SectionBlock title="Pemilik Akun" description="Akun Admin Tenant pemilik workspace ini.">
                        <VStack gap={3} padding={6}>
                            {owner ? (
                                <Grid columns={{ minWidth: 160, max: 2 }} gap={5}>
                                    <InfoRow label="Nama" value={owner.name} />
                                    <InfoRow label="Email" value={owner.email} />
                                    <InfoRow label="Telepon" value={owner.phone ?? '-'} />
                                </Grid>
                            ) : (
                                <Text type="body" color="secondary">
                                    Data pemilik tidak ditemukan.
                                </Text>
                            )}
                        </VStack>
                    </SectionBlock>

                    <SectionBlock title="Website" description="Status publikasi dan tampilan website tenant.">
                        <VStack gap={3} padding={6}>
                            {website ? (
                                <VStack gap={3}>
                                    <HStack gap={3} vAlign="center" wrap="wrap">
                                        <StatusText
                                            label={website.is_published ? 'Terpublikasi' : 'Draft'}
                                            tone={website.is_published ? 'success' : 'neutral'}
                                        />
                                        <Text type="body">Template: {website.template_slug}</Text>
                                        {website.published_at && (
                                            <Text type="supporting" color="secondary">
                                                Terbit {website.published_at}
                                            </Text>
                                        )}
                                    </HStack>
                                    <Grid columns={{ minWidth: 160, max: 2 }} gap={5}>
                                        <InfoRow label="Judul Hero" value={website.hero_title ?? '-'} />
                                        <InfoRow label="Font" value={website.font_family} />
                                    </Grid>
                                </VStack>
                            ) : (
                                <Text type="body" color="secondary">
                                    Website belum dibuat.
                                </Text>
                            )}
                        </VStack>
                    </SectionBlock>
                </VStack>
            </Grid>

            <SectionBlock title="Status Akun & Domain" description="Tenant menerima notifikasi setiap kali status akun berubah.">
                <VStack gap={4} padding={6}>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                        {statusActions.map((action) => (
                            <Button
                                key={action.value}
                                label={action.label}
                                variant={action.variant}
                                isDisabled={tenant.status === action.value}
                                onClick={() => void changeStatus(action)}
                            />
                        ))}
                    </HStack>

                    <VStack gap={2}>
                        <Heading level={3}>Custom Domain</Heading>
                        {tenant.custom_domain ? (
                            <HStack gap={3} vAlign="center" wrap="wrap">
                                <Text type="body" weight="medium">
                                    {tenant.custom_domain}
                                </Text>
                                {tenant.domain_verified ? (
                                    <StatusText label="Terverifikasi" tone="success" />
                                ) : (
                                    <>
                                        <StatusText label="Belum Terverifikasi" tone="warning" />
                                        <Button
                                            label="Verifikasi Domain"
                                            size="sm"
                                            onClick={() => void verifyDomain()}
                                        />
                                    </>
                                )}
                            </HStack>
                        ) : (
                            <Text type="body" color="secondary">
                                Tenant belum mengatur custom domain.
                            </Text>
                        )}
                    </VStack>
                </VStack>
            </SectionBlock>

            <SectionBlock
                title="Langganan & Kuota"
                description="Paket aktif, masa berlaku, dan pemakaian kuota tenant."
                action={
                    <StatusText
                        label={entitlement.state_label}
                        tone={subscriptionStatusTones[entitlement.state] ?? 'neutral'}
                    />
                }
            >
                <VStack gap={4} padding={6}>
                    <Grid columns={{ minWidth: 180, max: 3 }} gap={5}>
                        <InfoRow label="Paket" value={entitlement.package_name ?? 'Belum berlangganan'} />
                        <InfoRow label="Berlaku Sampai" value={entitlement.ends_at ?? '-'} />
                        <InfoRow label="Trial Berakhir" value={entitlement.trial_ends_at ?? '-'} />
                    </Grid>

                    <Table
                        data={entitlement.quotas}
                        idKey="key"
                        density="balanced"
                        emptyState={
                            <EmptyState
                                title="Belum ada data kuota"
                                description="Kuota akan muncul setelah tenant memiliki paket aktif."
                                isCompact
                            />
                        }
                        columns={[
                            {
                                key: 'kuota',
                                header: 'KUOTA',
                                width: proportional(1, { minWidth: 180 }),
                                renderCell: (row: BndQuotaRow) => row.label,
                            },
                            {
                                key: 'pemakaian',
                                header: 'PEMAKAIAN',
                                width: proportional(1.4, { minWidth: 260 }),
                                renderCell: (row: BndQuotaRow) => <QuotaBar quota={row} />,
                            },
                        ]}
                    />

                    {entitlement.features.length > 0 && (
                        <VStack gap={2}>
                            <Text type="body" weight="semibold">
                                Fitur Aktif
                            </Text>
                            <List>
                                {entitlement.features.map((feature) => (
                                    <ListItem key={feature} label={feature} />
                                ))}
                            </List>
                        </VStack>
                    )}
                </VStack>
            </SectionBlock>

            <SectionBlock title="Riwayat Langganan" description={`${subscriptions.length} catatan langganan.`}>
                <Table
                    data={subscriptions}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Belum ada riwayat langganan"
                            description="Riwayat akan muncul setelah tenant memulai trial atau berlangganan."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'paket',
                            header: 'PAKET',
                            width: proportional(1, { minWidth: 180 }),
                            renderCell: (row: BndSubscription) => row.package_name,
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(200),
                            renderCell: (row: BndSubscription) => (
                                <StatusText
                                    label={row.status_label}
                                    tone={subscriptionStatusTones[row.status] ?? 'neutral'}
                                />
                            ),
                        },
                        {
                            key: 'periode',
                            header: 'PERIODE',
                            width: pixel(140),
                            renderCell: (row: BndSubscription) =>
                                row.period_months > 0 ? `${row.period_months} bulan` : 'Trial',
                        },
                        {
                            key: 'harga',
                            header: 'HARGA',
                            width: pixel(150),
                            align: 'end',
                            renderCell: (row: BndSubscription) => <PriceTag amount={row.price_label} size="sm" />,
                        },
                        {
                            key: 'mulai',
                            header: 'MULAI',
                            width: pixel(140),
                            renderCell: (row: BndSubscription) => row.starts_at ?? '-',
                        },
                        {
                            key: 'berakhir',
                            header: 'BERAKHIR',
                            width: pixel(150),
                            renderCell: (row: BndSubscription) => row.ends_at ?? row.trial_ends_at ?? '-',
                        },
                    ]}
                />
            </SectionBlock>

            <SectionBlock title="Invoice" description={`${invoices.length} invoice milik tenant ini.`}>
                <Table
                    data={invoices}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Belum ada invoice"
                            description="Invoice akan muncul setelah tenant melakukan pembelian."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'nomor',
                            header: 'NOMOR',
                            width: proportional(1.2, { minWidth: 220 }),
                            renderCell: (row: BndInvoice) => (
                                <AstryxLink href={`/superadmin/invoices/${row.id}`} as={Link} type="body">
                                    {row.number}
                                </AstryxLink>
                            ),
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(200),
                            renderCell: (row: BndInvoice) => (
                                <StatusText label={row.status_label} tone={invoiceStatusTones[row.status] ?? 'neutral'} />
                            ),
                        },
                        {
                            key: 'total',
                            header: 'TOTAL',
                            width: pixel(150),
                            align: 'end',
                            renderCell: (row: BndInvoice) => <PriceTag amount={row.total_label} size="sm" />,
                        },
                        {
                            key: 'jatuh_tempo',
                            header: 'JATUH TEMPO',
                            width: pixel(140),
                            renderCell: (row: BndInvoice) => row.due_at ?? '-',
                        },
                        {
                            key: 'dibuat',
                            header: 'DIBUAT',
                            width: pixel(140),
                            renderCell: (row: BndInvoice) => row.created_at ?? '-',
                        },
                    ]}
                />
            </SectionBlock>

            <SectionBlock title="Add-on Aktif" description={`${tenant_addons.length} add-on tercatat untuk tenant ini.`}>
                <Table
                    data={tenant_addons}
                    idKey="id"
                    hasHover
                    density="balanced"
                    emptyState={
                        <EmptyState
                            title="Tidak ada add-on aktif"
                            description="Add-on yang dibeli tenant akan muncul di sini."
                            isCompact
                        />
                    }
                    columns={[
                        {
                            key: 'addon',
                            header: 'ADD-ON',
                            width: proportional(1.3, { minWidth: 220 }),
                            renderCell: (row: BndTenantAddon) => row.addon_name,
                        },
                        {
                            key: 'mulai',
                            header: 'MULAI',
                            width: pixel(140),
                            renderCell: (row: BndTenantAddon) => row.starts_at ?? '-',
                        },
                        {
                            key: 'berakhir',
                            header: 'BERAKHIR',
                            width: pixel(150),
                            renderCell: (row: BndTenantAddon) => row.ends_at ?? 'Selamanya',
                        },
                        {
                            key: 'status',
                            header: 'STATUS',
                            width: pixel(160),
                            renderCell: (row: BndTenantAddon) => (
                                <StatusText
                                    label={row.is_active ? 'Aktif' : 'Tidak Aktif'}
                                    tone={row.is_active ? 'success' : 'neutral'}
                                />
                            ),
                        },
                    ]}
                />
            </SectionBlock>
        </AppLayout>
    );
}
