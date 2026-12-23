import { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import PriceTag from '../../components/PriceTag';
import SegmentedRadio from '../../components/SegmentedRadio';
import QuotaMeter from '../../components/QuotaMeter';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast } from '../../lib/toast';
import type {
    BndAddon,
    BndEntitlement,
    BndInvoice,
    BndPackage,
    BndSubscription,
    BndTenant,
    BndTenantAddon,
} from '../../types';

type Props = {
    tenant: BndTenant;
    entitlement: BndEntitlement;
    packages: BndPackage[];
    addons: BndAddon[];
    tenant_addons: BndTenantAddon[];
    subscriptions: BndSubscription[];
    invoices: BndInvoice[];
    trial_credit_days: number;
    wa_center_link: string | null;
};

type AddonSelection = {
    checked: boolean;
    period: number;
};

function formatRupiah(amount: number): string {
    return `Rp${amount.toLocaleString('id-ID')}`;
}

function formatDate(value: string | null): string {
    return value ? value.slice(0, 10) : '—';
}

function packagePrice(pkg: BndPackage, period: number): number {
    switch (period) {
        case 3:
            return pkg.price_3m;
        case 6:
            return pkg.price_6m;
        case 12:
            return pkg.price_12m;
        default:
            return pkg.price_1m;
    }
}

function packagePriceLabel(pkg: BndPackage, period: number): string {
    switch (period) {
        case 3:
            return pkg.price_3m_label;
        case 6:
            return pkg.price_6m_label;
        case 12:
            return pkg.price_12m_label;
        default:
            return pkg.price_1m_label;
    }
}

function addonPrice(addon: BndAddon, period: number): number | null {
    if (period === 0) {
        return addon.price_one_time;
    }
    if (period === 12) {
        return addon.price_yearly;
    }
    return addon.price_monthly;
}

function addonDefaultPeriod(addon: BndAddon): number {
    if (addon.kind === 'one_time') {
        return 0;
    }
    return addon.price_monthly !== null ? 1 : 12;
}

function isCompatible(addon: BndAddon, packageSlug: string | null): boolean {
    if (!packageSlug) {
        return true;
    }
    if (!addon.compatible_package_slugs || addon.compatible_package_slugs.length === 0) {
        return true;
    }
    return addon.compatible_package_slugs.includes(packageSlug);
}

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

export default function Billing({
    tenant,
    entitlement,
    packages,
    addons,
    tenant_addons,
    subscriptions,
    invoices,
    trial_credit_days,
    wa_center_link,
}: Props) {
    const [mode, setMode] = useState<'package' | 'addon_only'>('package');
    const [period, setPeriod] = useState('1');
    const [packageId, setPackageId] = useState<number>(
        packages.find((pkg) => pkg.slug === entitlement.package_slug)?.id ?? packages[0]?.id ?? 0,
    );
    const [selections, setSelections] = useState<Record<number, AddonSelection>>(() =>
        Object.fromEntries(addons.map((addon) => [addon.id, { checked: false, period: addonDefaultPeriod(addon) }])),
    );
    const [processing, setProcessing] = useState(false);

    const periodMonths = Number(period);
    const selectedPackage = packages.find((pkg) => pkg.id === packageId) ?? null;
    const compatibilitySlug = mode === 'package' ? (selectedPackage?.slug ?? null) : entitlement.package_slug;
    const compatibilityName =
        mode === 'package'
            ? (selectedPackage?.name ?? 'paket terpilih')
            : (entitlement.package_name ?? 'paket Anda saat ini');

    const compatibleAddons = useMemo(
        () => addons.filter((addon) => isCompatible(addon, compatibilitySlug)),
        [addons, compatibilitySlug],
    );

    const chosenAddons = compatibleAddons
        .filter((addon) => selections[addon.id]?.checked)
        .map((addon) => ({ addon, period: selections[addon.id]?.period ?? addonDefaultPeriod(addon) }))
        .filter(({ addon, period: addonPeriod }) => addonPrice(addon, addonPeriod) !== null);

    const packageTotal = mode === 'package' && selectedPackage ? packagePrice(selectedPackage, periodMonths) : 0;
    const addonTotal = chosenAddons.reduce(
        (sum, { addon, period: addonPeriod }) => sum + (addonPrice(addon, addonPeriod) ?? 0),
        0,
    );
    const grandTotal = packageTotal + addonTotal;
    const hasSelection = (mode === 'package' && selectedPackage !== null) || chosenAddons.length > 0;

    function setAddonChecked(addon: BndAddon, checked: boolean) {
        setSelections((previous) => ({
            ...previous,
            [addon.id]: { checked, period: previous[addon.id]?.period ?? addonDefaultPeriod(addon) },
        }));
    }

    function setAddonPeriod(addon: BndAddon, addonPeriod: number) {
        setSelections((previous) => ({
            ...previous,
            [addon.id]: { checked: previous[addon.id]?.checked ?? false, period: addonPeriod },
        }));
    }

    const toast = useAppToast();

    function checkout() {
        if (!hasSelection) {
            toast.warning('Belum ada pilihan', 'Pilih paket atau add-on terlebih dahulu untuk membuat invoice.');
            return;
        }
        setProcessing(true);
        router.post(
            '/app/langganan/checkout',
            {
                package_id: mode === 'package' ? packageId : null,
                period_months: mode === 'package' ? periodMonths : null,
                addon_ids: chosenAddons.map(({ addon }) => addon.id),
                addon_periods: chosenAddons.map(({ period: addonPeriod }) => addonPeriod),
            },
            { onFinish: () => setProcessing(false) },
        );
    }

    return (
        <AppLayout title="Langganan & Tagihan">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Langganan &amp; Tagihan</Heading>
                    <Text type="body" color="secondary">
                        Paket, add-on, dan invoice untuk {tenant.company_name}.
                    </Text>
                </VStack>
                {wa_center_link && (
                    <Button
                        label="Konfirmasi via WhatsApp"
                        variant="secondary"
                        href={wa_center_link}
                        target="_blank"
                        rel="noopener noreferrer"
                    />
                )}
            </HStack>

            <Card padding={5}>
                <VStack gap={4}>
                    <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
                        <Heading level={3}>Langganan Saat Ini</Heading>
                        <Badge label={entitlement.state_label} variant={entitlement.can_edit ? 'success' : 'warning'} />
                    </HStack>
                    <Grid columns={{ minWidth: 220, max: 3 }} gap={5}>
                        <VStack gap={0}>
                            <Text type="supporting" color="secondary">
                                Paket
                            </Text>
                            <Text type="body" weight="semibold">
                                {entitlement.package_name ?? 'Belum ada paket'}
                            </Text>
                        </VStack>
                        <VStack gap={0}>
                            <Text type="supporting" color="secondary">
                                Berlaku s.d.
                            </Text>
                            <Text type="body" weight="semibold">
                                {formatDate(entitlement.ends_at)}
                            </Text>
                        </VStack>
                        <VStack gap={0}>
                            <Text type="supporting" color="secondary">
                                Uji coba s.d.
                            </Text>
                            <Text type="body" weight="semibold">
                                {formatDate(entitlement.trial_ends_at)}
                            </Text>
                        </VStack>
                    </Grid>
                    <Grid columns={{ minWidth: 240, max: 3 }} gap={5}>
                        {entitlement.quotas.map((quota) => (
                            <QuotaMeter
                                key={quota.key}
                                quota={quota}
                                note={quota.key === 'pages' ? 'Hanya halaman aktif yang dihitung.' : undefined}
                            />
                        ))}
                    </Grid>
                </VStack>
            </Card>

            <Card padding={5}>
                <VStack gap={5}>
                    <VStack gap={1}>
                        <Heading level={3}>Buat Invoice Baru</Heading>
                        <Text type="body" color="secondary">
                            Pilih paket dan add-on, lalu buat invoice. Pembayaran dilakukan manual dan bukti pembayaran
                            diunggah untuk diverifikasi tim kami.
                        </Text>
                    </VStack>

                    <RadioList
                        label="Jenis Pembelian"
                        value={mode}
                        onChange={(value) => setMode(value === 'addon_only' ? 'addon_only' : 'package')}
                        orientation="horizontal"
                    >
                        <RadioListItem
                            value="package"
                            label="Paket Langganan"
                            description="Perpanjang atau ganti paket, add-on opsional."
                        />
                        <RadioListItem
                            value="addon_only"
                            label="Add-on Saja"
                            description="Tanpa mengubah paket saat ini."
                        />
                    </RadioList>

                    {mode === 'package' && (
                        <VStack gap={3}>
                            <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                                <Text type="body" weight="semibold">
                                    Pilih Paket
                                </Text>
                                <SegmentedRadio
                                    label="Periode paket"
                                    value={period}
                                    onChange={setPeriod}
                                    options={[
                                        { value: '1', label: '1 Bulan' },
                                        { value: '3', label: '3 Bulan' },
                                        { value: '6', label: '6 Bulan' },
                                        { value: '12', label: '12 Bulan' },
                                    ]}
                                />
                            </HStack>
                            <RadioList
                                label="Paket"
                                value={String(packageId)}
                                onChange={(value) => setPackageId(Number(value))}
                            >
                                {packages.map((pkg) => (
                                    <RadioListItem
                                        key={pkg.id}
                                        value={String(pkg.id)}
                                        label={`${pkg.name} — ${packagePriceLabel(pkg, periodMonths)}`}
                                        description={[
                                            pkg.tagline,
                                            pkg.features.slice(0, 3).join(' · '),
                                            `Halaman ${pkg.max_pages} · Layanan ${pkg.max_services} · Produk ${pkg.max_products} · Artikel ${pkg.max_articles}`,
                                        ]
                                            .filter(Boolean)
                                            .join(' — ')}
                                        endContent={
                                            pkg.slug === entitlement.package_slug ? (
                                                <Badge label="Paket Saat Ini" variant="success" />
                                            ) : pkg.slug === 'business' ? (
                                                <Badge label="Paling Populer" variant="info" />
                                            ) : undefined
                                        }
                                    />
                                ))}
                            </RadioList>
                        </VStack>
                    )}

                    <VStack gap={3}>
                        <VStack gap={1}>
                            <Text type="body" weight="semibold">
                                Add-on (Opsional)
                            </Text>
                            <Text type="supporting" color="secondary">
                                Menampilkan add-on yang kompatibel dengan {compatibilityName}.
                            </Text>
                        </VStack>
                        {compatibleAddons.length === 0 ? (
                            <EmptyState
                                title="Tidak ada add-on yang kompatibel"
                                description="Tidak ada add-on yang dapat dibeli untuk paket ini."
                            />
                        ) : (
                            <VStack gap={2}>
                                {compatibleAddons.map((addon, index) => {
                                    const selection = selections[addon.id] ?? {
                                        checked: false,
                                        period: addonDefaultPeriod(addon),
                                    };
                                    const price = addonPrice(addon, selection.period);
                                    const meta =
                                        addon.kind === 'quota'
                                            ? `+${addon.quota_amount} kuota ${addon.quota_key ?? ''}`
                                            : addon.kind === 'feature'
                                              ? `Fitur: ${addon.feature_key ?? ''}`
                                              : 'Sekali bayar';
                                    return (
                                        <VStack key={addon.id} gap={2}>
                                            {index > 0 && <Divider />}
                                            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                                                <VStack gap={1}>
                                                    <CheckboxInput
                                                        label={addon.name}
                                                        description={[addon.description, addon.category_label, meta]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                        value={selection.checked}
                                                        onChange={(checked) => setAddonChecked(addon, checked === true)}
                                                    />
                                                </VStack>
                                                <VStack gap={1}>
                                                    {addon.kind === 'one_time' ? (
                                                        <PriceTag
                                                            amount={
                                                                addon.price_one_time_label ??
                                                                formatRupiah(addon.price_one_time ?? 0)
                                                            }
                                                        />
                                                    ) : (
                                                        <Selector
                                                            label="Periode Add-on"
                                                            value={String(selection.period)}
                                                            options={[
                                                                ...(addon.price_monthly !== null
                                                                    ? [
                                                                          {
                                                                              value: '1',
                                                                              label: `1 Bulan — ${addon.price_monthly_label ?? formatRupiah(addon.price_monthly)}`,
                                                                          },
                                                                      ]
                                                                    : []),
                                                                ...(addon.price_yearly !== null
                                                                    ? [
                                                                          {
                                                                              value: '12',
                                                                              label: `12 Bulan — ${addon.price_yearly_label ?? formatRupiah(addon.price_yearly)}`,
                                                                          },
                                                                      ]
                                                                    : []),
                                                            ]}
                                                            onChange={(value) =>
                                                                setAddonPeriod(addon, Number(value ?? 1))
                                                            }
                                                            isDisabled={!selection.checked}
                                                        />
                                                    )}
                                                    {selection.checked && (
                                                        <Text
                                                            type="supporting"
                                                            color="secondary"
                                                            hasTabularNumbers
                                                            className="whitespace-nowrap"
                                                        >
                                                            {price !== null
                                                                ? formatRupiah(price)
                                                                : 'Periode tidak tersedia'}
                                                        </Text>
                                                    )}
                                                </VStack>
                                            </HStack>
                                        </VStack>
                                    );
                                })}
                            </VStack>
                        )}
                    </VStack>

                    <Card padding={5} variant="muted">
                        <VStack gap={2}>
                            <Heading level={4}>Ringkasan Pembayaran</Heading>
                            {mode === 'package' && selectedPackage && (
                                <HStack gap={2} hAlign="between" vAlign="center">
                                    <Text type="body">
                                        Paket {selectedPackage.name} — {periodMonths} bulan
                                    </Text>
                                    <PriceTag amount={formatRupiah(packageTotal)} />
                                </HStack>
                            )}
                            {chosenAddons.map(({ addon, period: addonPeriod }) => (
                                <HStack key={addon.id} gap={2} hAlign="between" vAlign="center">
                                    <Text type="body">
                                        Add-on {addon.name} —{' '}
                                        {addonPeriod === 0 ? 'sekali bayar' : `${addonPeriod} bulan`}
                                    </Text>
                                    <PriceTag amount={formatRupiah(addonPrice(addon, addonPeriod) ?? 0)} />
                                </HStack>
                            ))}
                            {!hasSelection && (
                                <Text type="body" color="secondary">
                                    Pilih paket atau add-on untuk melihat total.
                                </Text>
                            )}
                            {mode === 'package' && trial_credit_days > 0 && (
                                <Banner
                                    status="success"
                                    title={`+${trial_credit_days} hari kredit sisa trial`}
                                    description="Sisa masa uji coba Anda tidak hangus: hari-hari tersebut ditambahkan ke akhir periode berbayar setelah pembayaran terverifikasi."
                                    isDismissable={false}
                                />
                            )}
                            <Divider />
                            <HStack gap={2} hAlign="between" vAlign="center">
                                <Text type="large" weight="bold">
                                    Total
                                </Text>
                                <Text type="display-3" weight="bold" hasTabularNumbers className="whitespace-nowrap">
                                    {formatRupiah(grandTotal)}
                                </Text>
                            </HStack>
                            <Button
                                label="Buat Invoice"
                                variant="primary"
                                size="lg"
                                isLoading={processing}
                                onClick={checkout}
                            />
                            <Text type="supporting" color="secondary">
                                Setelah invoice dibuat, lakukan pembayaran manual sesuai total lalu unggah bukti
                                pembayaran di halaman invoice.
                            </Text>
                        </VStack>
                    </Card>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Add-on Aktif</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={tenant_addons}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada add-on aktif"
                                    description="Add-on yang Anda beli akan muncul di sini."
                                />
                            }
                            columns={[
                                { key: 'name', header: 'ADD-ON', width: proportional(1, { minWidth: 200 }), renderCell: (row: BndTenantAddon) => row.addon_name },
                                {
                                    key: 'starts',
                                    header: 'MULAI',
                                    width: proportional(1, { minWidth: 110 }),
                                    renderCell: (row: BndTenantAddon) => formatDate(row.starts_at),
                                },
                                {
                                    key: 'ends',
                                    header: 'BERAKHIR',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndTenantAddon) => formatDate(row.ends_at),
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndTenantAddon) => (
                                        <Badge
                                            label={row.is_active ? 'Aktif' : 'Tidak Aktif'}
                                            variant={row.is_active ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Riwayat Langganan</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={subscriptions}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada riwayat langganan"
                                    description="Riwayat paket Anda akan muncul di sini."
                                />
                            }
                            columns={[
                                {
                                    key: 'package',
                                    header: 'PAKET',
                                    width: proportional(1, { minWidth: 180 }),
                                    renderCell: (row: BndSubscription) => row.package_name,
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndSubscription) => (
                                        <Badge
                                            label={row.status_label}
                                            variant={row.status === 'active' ? 'success' : 'neutral'}
                                        />
                                    ),
                                },
                                {
                                    key: 'period',
                                    header: 'PERIODE',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndSubscription) => `${row.period_months} bulan`,
                                },
                                {
                                    key: 'price',
                                    header: 'HARGA',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndSubscription) => (
                                        <PriceTag amount={row.price_label} size="sm" />
                                    ),
                                },
                                {
                                    key: 'starts',
                                    header: 'MULAI',
                                    width: proportional(1, { minWidth: 110 }),
                                    renderCell: (row: BndSubscription) => formatDate(row.starts_at),
                                },
                                {
                                    key: 'ends',
                                    header: 'BERAKHIR',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndSubscription) =>
                                        row.trial_credit_days > 0 ? (
                                            <VStack gap={0}>
                                                <Text type="body">{formatDate(row.ends_at)}</Text>
                                                <Text type="supporting" color="secondary">
                                                    termasuk +{row.trial_credit_days} hari kredit trial
                                                </Text>
                                            </VStack>
                                        ) : (
                                            formatDate(row.ends_at)
                                        ),
                                },
                            ]}
                        />
                    </VStack>
                </VStack>
            </Card>

            <Card padding={0}>
                <VStack gap={0}>
                    <VStack gap={1} padding={6}>
                        <Heading level={3}>Invoice</Heading>
                    </VStack>
                    <VStack gap={0} className="overflow-x-auto">
                        <Table
                            data={invoices}
                            idKey="id"
                            hasHover
                            emptyState={
                                <EmptyState
                                    title="Belum ada invoice"
                                    description="Invoice yang Anda buat akan muncul di sini."
                                />
                            }
                            columns={[
                                {
                                    key: 'number',
                                    header: 'NOMOR INVOICE',
                                    width: proportional(1, { minWidth: 200 }),
                                    renderCell: (row: BndInvoice) => (
                                        <Text type="body" weight="semibold">
                                            {row.number}
                                        </Text>
                                    ),
                                },
                                {
                                    key: 'status',
                                    header: 'STATUS',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoice) => (
                                        <Badge label={row.status_label} variant={invoiceBadgeVariant(row.status)} />
                                    ),
                                },
                                {
                                    key: 'total',
                                    header: 'TOTAL',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoice) => <PriceTag amount={row.total_label} size="sm" />,
                                },
                                {
                                    key: 'created',
                                    header: 'DIBUAT',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoice) => formatDate(row.created_at),
                                },
                                {
                                    key: 'due',
                                    header: 'JATUH TEMPO',
                                    width: proportional(1, { minWidth: 150 }),
                                    renderCell: (row: BndInvoice) => formatDate(row.due_at),
                                },
                                {
                                    key: 'aksi',
                                    header: 'AKSI',
                                    width: proportional(1, { minWidth: 170 }),
                                    renderCell: (row: BndInvoice) => (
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

            {!entitlement.can_edit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Selesaikan pembayaran invoice untuk mengaktifkan kembali editor konten website Anda."
                />
            )}
        </AppLayout>
    );
}
