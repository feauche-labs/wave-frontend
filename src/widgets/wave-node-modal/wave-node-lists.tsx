import {
    Badge,
    Box,
    Button,
    Group,
    SegmentedControl,
    Stack,
    Text,
    UnstyledButton
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { waveEventPath } from '@widgets/wave-events/wave-event-row'
import {
    incidentDuration,
    kindTitle,
    statusLabel,
    timeLabel
} from '@widgets/wave-events/wave-events.texts'
import { volume } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbChevronRight } from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import { useResolveUser } from '@shared/api/hooks'
import { useGetStatsNodeUsersUsage } from '@shared/api/hooks/bandwidth-stats/bandwidth-stats.query.hooks'
import { TWaveIncident, useGetWaveIncidents } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'

import classes from './wave-node-modal.module.css'
import { TNode } from './wave-node-window.data'

/**
 * Wave: списки окна ноды — кто тратит трафик на ноде (нажатие открывает пользователя) и события ноды.
 */

type TDays = '1' | '7' | '30'

const ymd = (date: Date) => date.toLocaleDateString('en-CA')

export function WaveNodeUsers({ limit = 10, node }: { limit?: number; node: TNode }) {
    const [days, setDays] = useState<TDays>('1')
    const [today] = useState(() => Date.now())
    const { data, isLoading } = useGetStatsNodeUsersUsage({
        route: { uuid: node.uuid },
        query: {
            start: ymd(new Date(today - (Number(days) - 1) * 86_400_000)),
            end: ymd(new Date(today)),
            topUsersLimit: limit
        }
    })
    const { mutateAsync: resolveUser } = useResolveUser()
    const users = data?.topUsers ?? []
    const max = Math.max(1, ...users.map((user) => user.total))

    const openUser = async (username: string) => {
        const user = await resolveUser({ variables: { username } }).catch(() => null)
        if (user?.id) showModal('users_viewUserModal', { userId: user.id })
    }

    return (
        <Box maw={760}>
            <Group justify="space-between" mb={10} wrap="nowrap">
                <Text c="dimmed" fz={13}>
                    {tr(
                        'Who spent the most traffic on this node',
                        'Кто больше всех потратил трафика на этой ноде'
                    )}
                </Text>
                <SegmentedControl
                    data={[
                        { value: '1', label: tr('Today', 'Сегодня') },
                        { value: '7', label: tr('7 days', '7 дней') },
                        { value: '30', label: tr('30 days', '30 дней') }
                    ]}
                    onChange={(value) => setDays(value as TDays)}
                    size="xs"
                    value={days}
                />
            </Group>
            {!isLoading && !users.length ? (
                <Text c="dimmed" fz={13} py="sm">
                    {tr(
                        'Nobody used the node in this period',
                        'За этот период через ноду никто не ходил'
                    )}
                </Text>
            ) : (
                <Stack gap={0} mx={-10}>
                    {users.map((user, index) => (
                        <UnstyledButton
                            className={classes.row}
                            key={user.username}
                            onClick={() => void openUser(user.username)}
                        >
                            <Text c="dimmed" ff="monospace" fz={12} w={18}>
                                {index + 1}
                            </Text>
                            <Box miw={0} style={{ flex: 1 }}>
                                <Group gap={8} justify="space-between" wrap="nowrap">
                                    <Text c="white" fw={500} fz={13.5} truncate="end">
                                        {user.username}
                                    </Text>
                                    <Text c="gray.4" ff="monospace" fz={12.5}>
                                        {volume(user.total)}
                                    </Text>
                                </Group>
                                <Box className={classes.bar} mt={5}>
                                    <Box
                                        className={classes.barFill}
                                        style={{ width: `${(user.total / max) * 100}%` }}
                                    />
                                </Box>
                            </Box>
                        </UnstyledButton>
                    ))}
                </Stack>
            )}
        </Box>
    )
}

const dotColor = (incident: TWaveIncident) =>
    incident.status === 'resolved'
        ? 'var(--mantine-color-dark-2)'
        : incident.severity === 'crit'
          ? 'var(--mantine-color-red-5)'
          : 'var(--mantine-color-yellow-5)'

/** События ноды; нажатие — страница события, «Все» — лента событий с поиском по этой ноде. */
export function WaveNodeEvents({
    limit = 8,
    node,
    onClose
}: {
    limit?: number
    node: TNode
    onClose: () => void
}) {
    const navigate = useNavigate()
    const { data, isLoading } = useGetWaveIncidents({
        filter: 'all',
        q: '',
        node: node.uuid,
        start: 0,
        size: limit
    })
    const items = data?.items ?? []
    const go = (path: string) => {
        onClose()
        navigate(path)
    }

    return (
        <Box>
            <Group justify="space-between" mb={8} wrap="nowrap">
                <Text c="white" fw={600} fz={14}>
                    {tr('Events', 'События')}
                </Text>
                <Button
                    color="gray"
                    onClick={() =>
                        go(
                            `${ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS}?q=${encodeURIComponent(node.name)}`
                        )
                    }
                    rightSection={<TbChevronRight size={14} />}
                    size="compact-xs"
                    variant="subtle"
                >
                    {tr('All', 'Все')}
                </Button>
            </Group>
            {!isLoading && !items.length ? (
                <Text c="dimmed" fz={13} py="sm">
                    {tr('No events for this node yet', 'По этой ноде событий ещё не было')}
                </Text>
            ) : (
                <Stack gap={0} mx={-10}>
                    {items.map((incident) => {
                        const status = statusLabel(incident)
                        return (
                            <UnstyledButton
                                className={classes.row}
                                key={incident.uuid}
                                onClick={() => go(waveEventPath(incident.uuid))}
                            >
                                <span
                                    className={classes.dot}
                                    style={{ background: dotColor(incident) }}
                                />
                                <Box miw={0} style={{ flex: 1 }}>
                                    <Text c="white" fw={500} fz={13.5} truncate="end">
                                        {kindTitle(incident.kind)}
                                    </Text>
                                    <Text c="dimmed" fz={12}>
                                        {timeLabel(incident.openedAt, true)} ·{' '}
                                        {incidentDuration(incident)}
                                    </Text>
                                </Box>
                                <Badge
                                    color={status.color}
                                    radius="sm"
                                    size="sm"
                                    style={{ textTransform: 'none' }}
                                    variant="light"
                                >
                                    {status.label}
                                </Badge>
                            </UnstyledButton>
                        )
                    })}
                </Stack>
            )}
        </Box>
    )
}
