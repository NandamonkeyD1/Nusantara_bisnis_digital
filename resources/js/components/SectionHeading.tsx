import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ReactNode } from 'react';

/**
 * Public-page section header: dawn eyebrow, display heading, supporting
 * line, and an optional trailing action — one lead per region.
 */
export default function SectionHeading({
    eyebrow,
    title,
    description,
    action,
    tone = 'default',
}: {
    eyebrow: string;
    title: string;
    description?: string;
    action?: ReactNode;
    tone?: 'default' | 'hero';
}) {
    const eyebrowClass = tone === 'hero' ? 'text-on-hero-2' : 'text-accent-text';
    const descClass = tone === 'hero' ? 'text-on-hero-2' : undefined;

    return (
        <HStack gap={4} wrap="wrap" hAlign="between" vAlign="end">
            <VStack gap={2} className="max-w-2xl">
                <Text type="label" weight="semibold" className={`uppercase tracking-[0.18em] ${eyebrowClass}`}>
                    {eyebrow}
                </Text>
                <Heading level={2} type="display-3" textWrap="balance">
                    <span className={tone === 'hero' ? 'text-on-hero' : undefined}>{title}</span>
                </Heading>
                {/* Garis aksen di bawah judul: tumbuh dari kiri saat section
                    ter-reveal (data-reveal-line di motion.ts). */}
                <span
                    data-reveal-line=""
                    aria-hidden="true"
                    className={`block h-1 w-14 rounded-full ${tone === 'hero' ? 'bg-on-hero' : 'bg-dawn'}`}
                />
                {description && (
                    <Text type="large" color={tone === 'hero' ? 'inherit' : 'secondary'} className={descClass} display="block">
                        {description}
                    </Text>
                )}
            </VStack>
            {action}
        </HStack>
    );
}
