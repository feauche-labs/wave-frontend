import { Sparkline } from '@mantine/charts'
import { Box, Card, Group, Stack, Text, ThemeIcon } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { ReactNode } from 'react'

import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { SectionCard } from '@shared/ui/section-card'

import classes from './wave-home.module.css'

/** Мбит/с из байт в секунду; от 1000 — Гбит/с. */
export function speed(bytesPerSec: null | number | undefined): string {
    if (bytesPerSec === null || bytesPerSec === undefined) return '—'
    const mbit = (bytesPerSec * 8) / 1e6
    return mbit >= 1000
        ? `${num(mbit / 1000, 2)} ${tr('Gbit/s', 'Гбит/с')}`
        : `${num(mbit, mbit < 10 ? 1 : 0)} ${tr('Mbit/s', 'Мбит/с')}`
}

/** Объём: ГБ или ТБ. */
export function volume(bytes: null | number | undefined): string {
    if (bytes === null || bytes === undefined) return '—'
    const gb = bytes / 1024 ** 3
    if (gb >= 1024) return `${num(gb / 1024, 2)} ${tr('TB', 'ТБ')}`
    if (gb >= 1) return `${num(gb, gb < 10 ? 1 : 0)} ${tr('GB', 'ГБ')}`
    return `${num(bytes / 1024 ** 2, 0)} ${tr('MB', 'МБ')}`
}

/** «25 окт., 20:48». */
export const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    })

/** Плитка показателя в стиле карточек Ремны на главной — и маленький график под ней. */
export function StatTile({
    color,
    hint,
    hintColor,
    Icon,
    line,
    title,
    value
}: {
    color: string
    hint?: ReactNode
    hintColor?: string
    Icon: React.ComponentType<{ size: number }>
    line?: Array<null | number>
    title: string
    value: string
}) {
    const data = (line ?? []).map((point) => point ?? 0)
    return (
        <Card className={classes.tile}>
            <Stack gap={6} h="100%" justify="space-between">
                <Group gap="md" wrap="nowrap">
                    <ThemeIcon color={color} radius="lg" size="xl" variant="soft">
                        <Icon size={24} />
                    </ThemeIcon>
                    <Stack gap={0} miw={0}>
                        <Text c="dimmed" fw={500} size="sm" truncate="end">
                            {title}
                        </Text>
                        <Text className={classes.tileValue}>{value}</Text>
                        {hint && (
                            <Text c={hintColor ?? 'dimmed'} size="xs" truncate="end">
                                {hint}
                            </Text>
                        )}
                    </Stack>
                </Group>
                {line && (
                    <Sparkline
                        color={color}
                        curveType="monotone"
                        data={data.length > 1 ? data : [0, 0]}
                        fillOpacity={0.2}
                        h={34}
                        strokeWidth={1.5}
                    />
                )}
            </Stack>
        </Card>
    )
}

/** Блок с заголовком в стиле Ремны: значок, название, справа — что угодно (переключатель, итог). */
export function ChartCard({
    children,
    color,
    Icon,
    right,
    subtitle,
    title
}: {
    children: ReactNode
    color: string
    Icon: React.ComponentType<{ size: number }>
    right?: ReactNode
    subtitle?: string
    title: string
}) {
    return (
        <SectionCard.Root h="100%">
            <SectionCard.Section>
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    <BaseOverlayHeader
                        iconColor={color}
                        IconComponent={Icon}
                        iconVariant="soft"
                        subtitle={subtitle}
                        title={title}
                        titleOrder={5}
                    />
                    {right}
                </Group>
            </SectionCard.Section>
            <SectionCard.Section>{children}</SectionCard.Section>
        </SectionCard.Root>
    )
}

/** Нет данных — ровная подпись вместо пустого графика. */
export function NoData({ h = 200, text }: { h?: number; text?: string }) {
    return (
        <Box h={h} style={{ display: 'grid', placeItems: 'center' }}>
            <Text c="dimmed" size="sm" ta="center">
                {text ??
                    tr(
                        'No data yet — measurements are taken once a minute',
                        'Данных пока нет — замеры идут раз в минуту'
                    )}
            </Text>
        </Box>
    )
}
