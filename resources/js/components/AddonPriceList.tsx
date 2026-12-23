import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

import type { BndAddon } from '../types';
import PriceTag from './PriceTag';

type PriceOption = { amount: string; suffix: string };

function priceOptions(addon: BndAddon): PriceOption[] {
    const options: PriceOption[] = [];
    if (addon.price_monthly_label) {
        options.push({ amount: addon.price_monthly_label, suffix: '/bulan' });
    }
    if (addon.price_yearly_label) {
        options.push({ amount: addon.price_yearly_label, suffix: '/tahun' });
    }
    if (addon.price_one_time_label) {
        options.push({ amount: addon.price_one_time_label, suffix: 'sekali bayar' });
    }
    return options;
}

/**
 * Dense add-on price list (marketing list, not a data table): on wide
 * screens each row is one horizontal line — name, category badge and
 * description on the left, nowrap price chips right-aligned on the same
 * row. On narrow screens the chips wrap below the text. Prices can never
 * split mid-word. Row padding stays 24px at every width so the effective
 * inset (padding + card border) never drops below the 24px floor.
 */
export default function AddonPriceList({
    addons,
    showCategory = false,
}: {
    addons: BndAddon[];
    showCategory?: boolean;
}) {
    return (
        <Card padding={0}>
            <VStack gap={0}>
                {addons.map((addon, index) => {
                    const prices = priceOptions(addon);
                    return (
                        <VStack key={addon.id} gap={0}>
                            {index > 0 && <Divider />}
                            {/* Token padding 6 terkomputasi 28px; py-6
                                mengembalikan padding blok ke 24px (inset
                                efektif 25px) agar baris tetap rapat,
                                sementara inset inline tetap 28px. */}
                            <VStack gap={0} padding={6} className="py-6">
                                <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
                                    <VStack gap={1} className="min-w-60 max-w-xl flex-1">
                                        <HStack gap={2} vAlign="center" wrap="wrap">
                                            <Text type="body" weight="semibold">
                                                {addon.name}
                                            </Text>
                                            {showCategory && <Badge label={addon.category_label} variant="neutral" />}
                                        </HStack>
                                        {addon.description && (
                                            <Text type="supporting" color="secondary" display="block">
                                                {addon.description}
                                            </Text>
                                        )}
                                    </VStack>
                                    <HStack gap={2} wrap="wrap" vAlign="center" className="shrink-0">
                                        {prices.length > 0 ? (
                                            prices.map((price) => (
                                                <HStack
                                                    key={price.suffix}
                                                    gap={2}
                                                    vAlign="center"
                                                    className="rounded-full bg-accent-soft px-3 py-1"
                                                >
                                                    <PriceTag amount={price.amount} suffix={price.suffix} size="sm" />
                                                </HStack>
                                            ))
                                        ) : (
                                            <Text type="supporting" color="secondary">
                                                Harga hubungi kami
                                            </Text>
                                        )}
                                    </HStack>
                                </HStack>
                            </VStack>
                        </VStack>
                    );
                })}
            </VStack>
        </Card>
    );
}
