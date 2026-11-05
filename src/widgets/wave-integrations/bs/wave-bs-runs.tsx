import { Group, Stack, Text, UnstyledButton } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { Fragment } from 'react'

import { TBsRun } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import classes from '../dns/wave-dns.module.css'
import { BsRunBadge } from './wave-bs-parts'
import { credits, pointsCount } from './wave-bs.texts'

/** Wave: история проверок BS Checker — строка запуска: цель и нода, когда, сколько точек и кредитов, итог. */

export function BsRunRow({ onOpen, run }: { onOpen: () => void; run: TBsRun }) {
    const isMobile = useIsMobile()
    const spent = run.costCredits ?? run.estimatedCredits
    // На телефоне итог — строкой ниже: иначе от цели и ноды остаётся по три буквы.
    return (
        <UnstyledButton className={classes.row} onClick={onOpen}>
            <Group gap="sm" justify="space-between" wrap={isMobile ? 'wrap' : 'nowrap'}>
                <Stack gap={2} miw={0} w={isMobile ? '100%' : undefined}>
                    <Group gap={8} miw={0} wrap="nowrap">
                        <Text c="white" ff="monospace" fz={13} truncate="end">
                            {run.target}
                        </Text>
                        {run.node && (
                            <Text c="dimmed" fz="sm" truncate="end">
                                · {run.node.name}
                            </Text>
                        )}
                    </Group>
                    <Text c="dimmed" fz={12} truncate="end">
                        {[
                            when(Date.parse(run.createdAt)),
                            pointsCount(run.operators.length),
                            run.status === 'failed'
                                ? tr('not charged', 'не списано')
                                : credits(spent),
                            run.sniHost ? `SNI ${run.sniHost}` : null
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </Stack>
                <BsRunBadge run={run} />
            </Group>
        </UnstyledButton>
    )
}

export function BsRunList({
    empty,
    limit,
    onOpen,
    runs
}: {
    empty?: string
    limit?: number
    onOpen: (run: TBsRun) => void
    runs: TBsRun[]
}) {
    const list = limit ? runs.slice(0, limit) : runs
    if (!list.length)
        return (
            <Text c="dimmed" fz={13} px="xs" py="sm">
                {empty ??
                    tr(
                        'No checks yet — targets, times and results will be here.',
                        'Проверок пока нет — здесь будут цели, время и результаты.'
                    )}
            </Text>
        )
    return (
        <Stack gap={0}>
            {list.map((run, index) => (
                <Fragment key={run.id}>
                    {index > 0 && <div className={classes.divider} />}
                    <BsRunRow onOpen={() => onOpen(run)} run={run} />
                </Fragment>
            ))}
        </Stack>
    )
}
