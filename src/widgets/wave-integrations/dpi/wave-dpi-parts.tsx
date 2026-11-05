import { Badge, Box, Group, Stack, Text, Tooltip } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { TbCheck, TbMinus, TbX } from 'react-icons/tb'

import { TDpiCheck, TDpiPoint } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import { verdictView } from './wave-dpi.texts'

/** Wave: части DPI Checker — значок итога, полоса регионов, строка точки. */

export function DpiVerdictBadge({ check }: { check: TDpiCheck }) {
    const view = verdictView(check)
    return (
        <Badge
            color={view.color}
            radius="sm"
            size="sm"
            style={{ textTransform: 'none', flexShrink: 0 }}
            variant="light"
        >
            {view.label}
        </Badge>
    )
}

const STATE_COLOR = {
    ok: 'var(--mantine-color-teal-6)',
    fail: 'var(--mantine-color-red-6)',
    unknown: 'var(--mantine-color-dark-3)'
} as const

/** Полоса регионов: каждая точка — отрезок своего цвета, подсказка — город и почему. */
export function RegionBar({ check, width = 120 }: { check: TDpiCheck; width?: number | string }) {
    if (!check.results.length)
        return (
            <Box h={8} style={{ borderRadius: 4, background: 'rgb(255 255 255 / 7%)' }} w={width} />
        )
    return (
        <Group gap={2} w={width} wrap="nowrap">
            {check.results.map((point, index) => (
                <Tooltip
                    key={`${point.location}-${index}`}
                    label={`${point.location} — ${
                        point.state === 'ok'
                            ? tr('opens', 'открывается')
                            : (point.reason ?? tr('does not open', 'не открывается'))
                    }`}
                    withArrow
                >
                    <Box
                        h={8}
                        style={{ flex: 1, borderRadius: 2, background: STATE_COLOR[point.state] }}
                    />
                </Tooltip>
            ))}
        </Group>
    )
}

/** Точка проверки строкой: город и оператор, открылась ли, почему нет, задержка, TLS. */
export function DpiPointRow({ point }: { point: TDpiPoint }) {
    const isMobile = useIsMobile()
    const Icon = point.state === 'ok' ? TbCheck : point.state === 'fail' ? TbX : TbMinus
    const color = point.state === 'ok' ? 'teal.4' : point.state === 'fail' ? 'red.4' : 'gray.5'
    const facts = [
        point.latency !== null ? `${point.latency} ${tr('ms', 'мс')}` : null,
        point.tls ? `TLS ${point.tls.ok}/${point.tls.of}` : null,
        point.throttled && point.throttled.ok > 0
            ? `${tr('slowed', 'замедление')} ${point.throttled.ok}/${point.throttled.of}`
            : null,
        point.port80 === true ? tr('port 80 hijacked', 'порт 80 перехвачен') : null
    ].filter(Boolean)
    // На телефоне замеры уходят строкой ниже — иначе от названия точки остаются три буквы.
    return (
        <Group gap="sm" justify="space-between" py={5} wrap="nowrap">
            <Group gap={8} miw={0} wrap="nowrap">
                <Text c={color} style={{ display: 'flex', flexShrink: 0 }}>
                    <Icon size={15} />
                </Text>
                <Stack gap={0} miw={0}>
                    <Text c="white" fz="sm" truncate="end">
                        {point.location}
                    </Text>
                    {point.reason && (
                        <Text c="dimmed" fz={12} truncate="end">
                            {point.reason}
                        </Text>
                    )}
                    {isMobile && facts.length > 0 && (
                        <Text c="dimmed" fz={12}>
                            {facts.join(' · ')}
                        </Text>
                    )}
                </Stack>
            </Group>
            {!isMobile && (
                <Text c="dimmed" fz={12} style={{ flexShrink: 0 }}>
                    {facts.join(' · ')}
                </Text>
            )}
        </Group>
    )
}
