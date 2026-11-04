import { Group, Stack, Text, UnstyledButton } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'

import { TDpiCheck, TDpiOverview } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import classes from '../dns/wave-dns.module.css'
import { IDpiNode } from './wave-dpi-new.modal'
import { DpiVerdictBadge, RegionBar } from './wave-dpi-parts'
import { locationName, modeName, sourceLabel, usd, verdictView } from './wave-dpi.texts'

/** Wave: строки DPI Checker — проверка в списке; что получает страница. */

export interface IDpiViewProps {
    data: TDpiOverview
    nodes: IDpiNode[]
    onNew: (initial: { mode?: 'ip' | 'vpn'; nodeUuid?: null | string }) => void
    onOpenCheck: (check: TDpiCheck) => void
}

/** Последняя проверка каждой ноды (из панели) — новые первыми. */
export function lastByNode(checks: TDpiCheck[]): Map<string, TDpiCheck> {
    const result = new Map<string, TDpiCheck>()
    for (const check of checks)
        if (check.node && !result.has(check.node.uuid)) result.set(check.node.uuid, check)
    return result
}

/** Ноды, у которых последняя проверка — «недоступна». */
export const unreachableCount = (checks: TDpiCheck[]) =>
    [...lastByNode(checks).values()].filter((check) => verdictView(check).color === 'red').length

export function DpiCheckRow({ check, onOpen }: { check: TDpiCheck; onOpen: () => void }) {
    const isMobile = useIsMobile()
    const meta = [modeName(check.mode), locationName(check.location), sourceLabel(check)].join(
        ' · '
    )
    return (
        <UnstyledButton className={classes.row} onClick={onOpen}>
            <Group gap="sm" justify="space-between" wrap={isMobile ? 'wrap' : 'nowrap'}>
                <Stack gap={2} miw={0}>
                    <Group gap="xs" wrap="nowrap">
                        <Text c="white" fw={600} fz="sm" truncate="end">
                            {check.node?.name ?? tr('Check', 'Проверка') + ` №${check.id}`}
                        </Text>
                        <DpiVerdictBadge check={check} />
                    </Group>
                    <Text c="dimmed" fz={12} truncate="end">
                        {when(Date.parse(check.createdAt))} · {meta}
                    </Text>
                </Stack>
                <Group gap="md" style={{ flexShrink: 0 }} wrap="nowrap">
                    <RegionBar check={check} width={isMobile ? 160 : 120} />
                    <Text c="dimmed" fz={12.5} miw={60} ta="right">
                        {check.refunded ? tr('returned', 'вернули') : usd(check.cost)}
                    </Text>
                </Group>
            </Group>
        </UnstyledButton>
    )
}
