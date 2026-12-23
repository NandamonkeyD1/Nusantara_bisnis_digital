import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

import type { BndQuotaRow } from '../types';

/**
 * Meter kuota dengan penjelasan status: penuh, melebihi kuota (konten
 * lama tetap tampil), atau tidak termasuk paket (limit 0) — bukan
 * sekadar bar penuh tanpa konteks.
 */
export default function QuotaMeter({ quota, note }: { quota: BndQuotaRow; note?: string }) {
    const max = Math.max(quota.limit, 1);
    const value = Math.min(quota.used, max);
    const notIncluded = quota.limit <= 0;
    const overLimit = !notIncluded && quota.used > quota.limit;
    const full = !notIncluded && quota.used >= quota.limit;

    const status = notIncluded
        ? 'Tidak termasuk paket ini'
        : overLimit
          ? `${quota.used} dari ${quota.limit} — melebihi kuota`
          : full
            ? `${quota.used} dari ${quota.limit} — kuota penuh`
            : `${quota.used} dari ${quota.limit}`;

    const explanation = notIncluded
        ? 'Upgrade paket atau beli add-on bila tersedia untuk memakai fitur ini.'
        : overLimit
          ? 'Konten lama tetap tampil. Menambah atau mengaktifkan baru dibatasi sampai kuota ditambah atau sebagian konten dinonaktifkan.'
          : full
            ? 'Upgrade paket atau beli add-on untuk menambah kuota.'
            : note;

    return (
        <VStack gap={1}>
            <HStack gap={2} hAlign="between" vAlign="center">
                <Text type="body" weight="medium">
                    {quota.label}
                </Text>
                <Text type="supporting" color="secondary">
                    {status}
                </Text>
            </HStack>
            <ProgressBar
                label={`Kuota ${quota.label}`}
                isLabelHidden
                value={value}
                max={max}
                variant={full ? 'warning' : 'accent'}
            />
            {explanation && (
                <Text type="supporting" color="secondary" display="block">
                    {explanation}
                </Text>
            )}
        </VStack>
    );
}
