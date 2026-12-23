import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import SegmentedRadio from '../../components/SegmentedRadio';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import AppLayout from '../../layouts/AppLayout';
import type { BndEntitlement, BndTenant, BndWebsite } from '../../types';

type Props = {
    tenant: BndTenant;
    website: BndWebsite;
    entitlement: BndEntitlement;
    preview_url: string;
    live_url: string;
};

const WIDTHS: Record<string, number> = {
    desktop: 1280,
    tablet: 768,
    mobile: 390,
};

export default function Preview({ tenant, website, entitlement, preview_url, live_url }: Props) {
    const [device, setDevice] = useState('desktop');
    const [reloadCount, setReloadCount] = useState(0);
    const [publishing, setPublishing] = useState(false);
    const width = WIDTHS[device] ?? 1280;
    const canPublish = website.is_published || entitlement.website_online;

    function togglePublish() {
        setPublishing(true);
        router.post('/app/tampilan/publish', {}, { preserveScroll: true, onFinish: () => setPublishing(false) });
    }

    return (
        <AppLayout title="Pratinjau Website">
            <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                        <Heading level={1}>Pratinjau Website</Heading>
                        <Badge
                            label={website.is_published ? 'Terpublikasi' : 'Draft'}
                            variant={website.is_published ? 'success' : 'neutral'}
                        />
                    </HStack>
                    <Text type="body" color="secondary">
                        Lihat tampilan website {tenant.company_name} di berbagai ukuran layar sebelum dipublikasikan.
                    </Text>
                </VStack>
                <HStack gap={2} wrap="wrap">
                    <Button label="Edit Tampilan" variant="secondary" href="/app/tampilan" as={Link} />
                    <Button label="Buka Website Live" variant="secondary" href={live_url} target="_blank" rel="noopener noreferrer" />
                    <Button
                        label={website.is_published ? 'Turunkan dari Publik' : 'Publikasikan Website'}
                        variant={website.is_published ? 'secondary' : 'primary'}
                        isDisabled={!canPublish}
                        isLoading={publishing}
                        onClick={togglePublish}
                    />
                </HStack>
            </HStack>

            {!website.is_published && (
                <Banner
                    status="info"
                    title="Website masih draft"
                    description={
                        entitlement.website_online
                            ? 'Pratinjau ini hanya terlihat oleh Anda. Publikasikan website agar dapat diakses pengunjung.'
                            : 'Pratinjau ini hanya terlihat oleh Anda. Langganan tidak aktif — perpanjang langganan untuk mempublikasikan website.'
                    }
                    endContent={
                        entitlement.website_online ? undefined : (
                            <Button label="Perpanjang Langganan" size="sm" href="/app/langganan" as={Link} />
                        )
                    }
                />
            )}

            <Card padding={5}>
                <VStack gap={4}>
                    <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
                        {/* Label pendek di ponsel (lebar px sudah ditampilkan
                            sebagai teks di sampingnya) agar tidak terpotong. */}
                        <span className="block sm:hidden">
                            <SegmentedRadio
                                label="Ukuran layar pratinjau"
                                value={device}
                                onChange={setDevice}
                                size="lg"
                                options={[
                                    { value: 'desktop', label: 'Desktop' },
                                    { value: 'tablet', label: 'Tablet' },
                                    { value: 'mobile', label: 'Mobile' },
                                ]}
                            />
                        </span>
                        <span className="hidden sm:block">
                            <SegmentedRadio
                                label="Ukuran layar pratinjau"
                                value={device}
                                onChange={setDevice}
                                size="lg"
                                options={[
                                    { value: 'desktop', label: 'Desktop 1280' },
                                    { value: 'tablet', label: 'Tablet 768' },
                                    { value: 'mobile', label: 'Mobile 390' },
                                ]}
                            />
                        </span>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                            <Text type="supporting" color="secondary">
                                Lebar pratinjau: {width}px
                            </Text>
                            <Button label="Muat Ulang Pratinjau" size="sm" variant="secondary" onClick={() => setReloadCount((count) => count + 1)} />
                        </HStack>
                    </HStack>
                    <VStack gap={0} className="overflow-x-auto rounded-2xl border border-line bg-surface-muted p-3">
                        <iframe
                            key={reloadCount}
                            src={preview_url}
                            title={`Pratinjau website ${tenant.company_name}`}
                            style={{ width, maxWidth: '100%', height: 720 }}
                            className="mx-auto block rounded-xl border border-line bg-surface"
                        />
                    </VStack>
                    <Text type="supporting" color="secondary">
                        Geser secara horizontal bila lebar pratinjau melebihi layar Anda. Perubahan konten dan tampilan
                        langsung tercermin setelah Anda menyimpannya.
                    </Text>
                </VStack>
            </Card>
        </AppLayout>
    );
}
