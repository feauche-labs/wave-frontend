import { Badge, Box, Group, Progress, Text, Tooltip } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'

import { TBsRental, TBsRun, TBsWs } from '@shared/api/hooks/wave/wave-bs.hooks'

import { exitStateView, rentalStateView, runVerdict, wsStateView } from './wave-bs.texts'

/** Wave: части BS Checker — значки итога и состояний, точка цвета сервера, полоса трафика аренды. */

const badgeStyle = { textTransform: 'none' as const, flexShrink: 0 }

export function BsRunBadge({ run }: { run: Pick<TBsRun, 'rows' | 'status'> }) {
    const view = runVerdict(run)
    return (
        <Badge color={view.color} radius="sm" size="sm" style={badgeStyle} variant="light">
            {view.label}
        </Badge>
    )
}

export function BsWsStateBadge({ point }: { point: Pick<TBsWs, 'ready' | 'state'> }) {
    const view = wsStateView(point)
    return (
        <Badge color={view.color} radius="sm" size="sm" style={badgeStyle} variant="light">
            {view.label}
        </Badge>
    )
}

export function BsRentalStateBadge({ rental }: { rental: Pick<TBsRental, 'health' | 'status'> }) {
    const view = rentalStateView(rental)
    return (
        <Badge color={view.color} radius="sm" size="sm" style={badgeStyle} variant="light">
            {view.label}
        </Badge>
    )
}

/** Точка цвета и слово: сервер точки или выход аренды. hint — подсказка сервиса при «не отвечает». */
export function BsExitState({
    hint,
    state
}: {
    hint?: null | string
    state: null | string | undefined
}) {
    const view = exitStateView(state)
    const body = (
        <Group gap={6} style={{ flexShrink: 0 }} wrap="nowrap">
            <Box
                h={8}
                style={{ borderRadius: 4, background: `var(--mantine-color-${view.color}-6)` }}
                w={8}
            />
            <Text c={view.color === 'gray' ? 'dimmed' : `${view.color}.4`} fz={12.5}>
                {view.label}
            </Text>
        </Group>
    )
    return hint ? (
        <Tooltip label={hint} multiline maw={280} withArrow>
            {body}
        </Tooltip>
    ) : (
        body
    )
}

/** Трафик аренды: без лимита — строкой; с лимитом — полоса (≥ 90 % красная, ≥ 60 % жёлтая). */
export function BsTraffic({ traffic }: { traffic: TBsRental['traffic'] }) {
    const gb = (value: null | number) =>
        value === null
            ? '—'
            : `${value.toLocaleString(tr('en-US', 'ru-RU'), { maximumFractionDigits: 1 })} ${tr('GB', 'ГБ')}`
    if (traffic.unlimited || traffic.quota_gb === null)
        return (
            <Text c="dimmed" fz={12.5}>
                {tr('Traffic', 'Трафик')} {gb(traffic.used_gb)} · {tr('no limit', 'без лимита')}
            </Text>
        )
    const pct = traffic.used_pct ?? (traffic.used_gb / traffic.quota_gb) * 100
    return (
        <Box>
            <Text c="dimmed" fz={12.5} mb={4}>
                {gb(traffic.used_gb)} {tr('of', 'из')} {gb(traffic.quota_gb)} ·{' '}
                {tr('left', 'осталось')} {gb(traffic.left_gb)}
            </Text>
            <Progress
                color={pct >= 90 ? 'red' : pct >= 60 ? 'yellow' : 'teal'}
                size="sm"
                value={Math.min(100, pct)}
            />
        </Box>
    )
}
