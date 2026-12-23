import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppLayout from '../../layouts/AppLayout';
import { useAppToast, useConfirm } from '../../lib/toast';
import type { BndEntitlement, BndTenant } from '../../types';

type Props = {
    tenant: BndTenant;
    entitlement: BndEntitlement;
    platform_host: string;
};

export default function Domain({ tenant, entitlement, platform_host }: Props) {
    const canEdit = entitlement.can_edit;
    const hasCustomDomain = entitlement.features.includes('custom_domain');
    const [copied, setCopied] = useState(false);

    const slugForm = useForm({ slug: tenant.slug });
    const domainForm = useForm({ custom_domain: tenant.custom_domain ?? '' });

    const currentAddress = `${platform_host}${tenant.site_path}`;
    const canonicalAddress =
        tenant.custom_domain && tenant.domain_verified ? `https://${tenant.custom_domain}` : currentAddress;

    const confirm = useConfirm();
    const toast = useAppToast();

    function copyAddress() {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            void navigator.clipboard.writeText(canonicalAddress).then(() => {
                setCopied(true);
                toast.success('Alamat tersalin', canonicalAddress);
                window.setTimeout(() => setCopied(false), 2000);
            });
        }
    }

    function saveSlug() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        slugForm.post('/app/domain/slug', { preserveScroll: true });
    }

    async function saveDomain() {
        if (!canEdit) {
            toast.warning('Langganan tidak aktif', 'Perpanjang langganan untuk mengedit konten.');
            return;
        }
        if (!hasCustomDomain) {
            toast.warning(
                'Fitur belum aktif',
                'Domain kustom membutuhkan paket Business/Professional atau add-on Custom Domain.',
            );
            return;
        }
        const removing = Boolean(tenant.custom_domain) && domainForm.data.custom_domain.trim() === '';
        if (removing) {
            const ok = await confirm({
                title: 'Hapus Domain Kustom?',
                description: `Domain kustom ${tenant.custom_domain} akan dihapus. Website Anda kembali memakai alamat platform ${currentAddress}.`,
                actionLabel: 'Hapus Domain',
                variant: 'destructive',
            });
            if (!ok) {
                return;
            }
        }
        domainForm.post('/app/domain', { preserveScroll: true });
    }

    return (
        <AppLayout title="Domain">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <Heading level={1}>Domain</Heading>
                    <Text type="body" color="secondary">
                        Atur alamat website {tenant.company_name} di platform dan domain kustom Anda.
                    </Text>
                </VStack>
                <Button label="Pratinjau Website" variant="secondary" href="/app/pratinjau" as={Link} />
            </HStack>

            {!canEdit && (
                <Banner
                    status="warning"
                    title="Langganan tidak aktif"
                    description="Alamat website hanya dapat diubah saat langganan aktif."
                    endContent={<Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />}
                />
            )}

            <Card padding={5}>
                <VStack gap={3}>
                    <Heading level={3}>Alamat Website Saat Ini</Heading>
                    <Text type="large" weight="semibold">
                        {canonicalAddress}
                    </Text>
                    <Text type="body" color="secondary">
                        {tenant.custom_domain && tenant.domain_verified
                            ? 'Domain kustom terverifikasi menjadi alamat resmi (canonical) website Anda.'
                            : `Alamat platform Anda adalah ${currentAddress}.`}
                    </Text>
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label="Buka Website"
                            href={tenant.site_path}
                            target="_blank"
                            rel="noopener noreferrer"
                        />
                        <Button
                            label={copied ? 'Alamat Tersalin' : 'Salin Alamat'}
                            variant="secondary"
                            onClick={copyAddress}
                        />
                    </HStack>
                </VStack>
            </Card>

            <Card padding={5}>
                <VStack gap={4}>
                    <VStack gap={1}>
                        <Heading level={3}>Alamat Platform (Slug)</Heading>
                        <Text type="body" color="secondary">
                            Alamat website Anda menjadi {platform_host}/s/{slugForm.data.slug || tenant.slug}.
                        </Text>
                    </VStack>
                    <TextInput
                        label="Slug Website"
                        value={slugForm.data.slug}
                        onChange={(value) => slugForm.setData('slug', value)}
                        placeholder="perusahaan-anda"
                        description="Huruf kecil, angka, dan tanda hubung. Mengubah slug mengubah alamat platform website Anda."
                        isRequired
                        isDisabled={!canEdit}
                        status={slugForm.errors.slug ? { type: 'error', message: slugForm.errors.slug } : undefined}
                    />
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label="Simpan Slug"
                            variant="primary"
                            isLoading={slugForm.processing}
                            onClick={saveSlug}
                        />
                    </HStack>
                </VStack>
            </Card>

            <Card padding={5}>
                <VStack gap={4}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                        <Heading level={3}>Domain Kustom</Heading>
                        {!hasCustomDomain && <Badge label="Butuh Business/Add-on" variant="warning" />}
                        {tenant.custom_domain &&
                            (tenant.domain_verified ? (
                                <Badge label="Terverifikasi" variant="success" />
                            ) : (
                                <Badge label="Menunggu Verifikasi" variant="warning" />
                            ))}
                        {!tenant.custom_domain && <Badge label="Belum Diatur" variant="neutral" />}
                    </HStack>

                    {!hasCustomDomain && (
                        <Text type="body" color="secondary">
                            Domain kustom membutuhkan paket Business/Professional atau add-on Custom Domain.{' '}
                            <Link href="/app/langganan">
                                <Text type="body" color="accent" weight="semibold">
                                    Lihat paket &amp; add-on
                                </Text>
                            </Link>
                        </Text>
                    )}

                    <TextInput
                        label="Domain Kustom"
                        value={domainForm.data.custom_domain}
                        onChange={(value) => domainForm.setData('custom_domain', value)}
                        placeholder="perusahaananda.com"
                        description="Tulis domain tanpa https:// dan tanpa garis miring. Kosongkan untuk menghapus domain kustom."
                        isOptional
                        isDisabled={!canEdit || !hasCustomDomain}
                        status={
                            domainForm.errors.custom_domain
                                ? { type: 'error', message: domainForm.errors.custom_domain }
                                : undefined
                        }
                    />
                    <HStack gap={2} wrap="wrap">
                        <Button
                            label="Simpan Domain"
                            variant="primary"
                            isLoading={domainForm.processing}
                            onClick={() => void saveDomain()}
                        />
                    </HStack>

                    <VStack gap={2}>
                        <Text type="body" weight="semibold">
                            Cara Mengaktifkan Domain Kustom
                        </Text>
                        <Text type="body" color="secondary">
                            1. Simpan domain Anda di atas (contoh: perusahaananda.com).
                        </Text>
                        <Text type="body" color="secondary">
                            2. Di panel DNS penyedia domain, arahkan record A domain utama dan CNAME www ke server
                            platform Nusantara Bisnis Digital.
                        </Text>
                        <Text type="body" color="secondary">
                            3. Hubungi tim kami melalui WhatsApp untuk verifikasi. Setelah terverifikasi, website dapat
                            diakses dari domain Anda dan alamat resmi (canonical) beralih ke domain tersebut.
                        </Text>
                        <Text type="body" color="secondary">
                            Perubahan DNS dapat membutuhkan waktu hingga 24 jam untuk menyebar. Alamat platform Anda
                            tetap dapat digunakan selama proses ini.
                        </Text>
                    </VStack>
                </VStack>
            </Card>
        </AppLayout>
    );
}
