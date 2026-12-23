import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

/**
 * Satu pola section untuk halaman aplikasi: judul H2 + deskripsi +
 * aksi di kanan, konten di bawahnya. Varian `card` membungkus konten
 * dengan Card padding 0 (header di dalam kartu dengan inset penuh;
 * konten tabel/list edge-to-edge karena sel/item memiliki inset
 * sendiri, konten bebas diberi `padded` agar tidak menempel tepi);
 * varian `plain` tanpa kartu untuk konten bebas.
 */
export default function SectionBlock({
    title,
    description,
    action,
    variant = 'card',
    padded = false,
    children,
}: {
    title: string;
    description?: ReactNode;
    action?: ReactNode;
    variant?: 'card' | 'plain';
    padded?: boolean;
    children: ReactNode;
}) {
    const header = (
        <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
            <VStack gap={0} className="min-w-0">
                <Heading level={2}>{title}</Heading>
                {description && (
                    <Text type="supporting" color="secondary">
                        {description}
                    </Text>
                )}
            </VStack>
            {action}
        </HStack>
    );

    if (variant === 'plain') {
        return (
            <VStack gap={4}>
                {header}
                {children}
            </VStack>
        );
    }

    return (
        <Card padding={0}>
            <VStack gap={0}>
                <VStack gap={0} padding={6}>
                    {header}
                </VStack>
                {padded ? (
                    <VStack gap={4} paddingInline={6} paddingBlockEnd={6}>
                        {children}
                    </VStack>
                ) : (
                    children
                )}
            </VStack>
        </Card>
    );
}
