import { Badge, Card, Group, SimpleGrid, Stack, Text } from '@mantine/core'
import { GetNodeCommand } from '@remnawave/backend-contract'

import { useGetWaveIncidents } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { prettifyBytesUtil } from '@shared/utils/bytes'

import { WaveEventRow } from '../wave-events/wave-event-row'
import classes from '../wave-events/wave-events.module.css'
import { duration, num } from '../wave-events/wave-events.texts'

export type TWaveNode = GetNodeCommand.Response['response']

/** Состояние ноды словами и цветом. */
export function nodeState(node: TWaveNode): { color: string; label: string } {
    if (node.isDisabled) return { color: 'gray', label: wt('Disabled') }
    if (node.isConnecting) return { color: 'yellow', label: wt('Connecting') }
    if (node.isConnected) return { color: 'teal', label: wt('Online') }
    return { color: 'red', label: wt('Not responding') }
}

/** Цифры ноды для паспорта: из того, что панель Ремны уже знает о ноде. */
export function nodeFacts(node: TWaveNode): { label: string; value: string }[] {
    const stats = node.system?.stats
    const info = node.system?.info
    const memTotal = info?.memoryTotal ?? (stats ? stats.memoryUsed + stats.memoryFree : 0)
    return [
        { label: wt('Address'), value: node.port ? `${node.address}:${node.port}` : node.address },
        { label: wt('Provider'), value: node.provider?.name ?? '—' },
        { label: wt('Online users'), value: num(node.usersOnline) },
        {
            label: wt('Load per core'),
            value: stats?.loadAvg?.length && info?.cpus ? num(stats.loadAvg[0] / info.cpus, 2) : '—'
        },
        {
            label: wt('Memory'),
            value:
                stats && memTotal
                    ? `${num((stats.memoryUsed / memTotal) * 100)} % ${wt('of')} ${prettifyBytesUtil(memTotal)}`
                    : '—'
        },
        { label: wt('CPU model'), value: info ? `${info.cpus} × ${info.cpuModel}` : '—' },
        {
            label: wt('Running without a restart'),
            value: stats?.uptime ? duration(stats.uptime) : '—'
        },
        { label: 'Xray', value: node.versions?.xray ?? '—' },
        { label: wt('Node version'), value: node.versions?.node ?? '—' },
        {
            label: wt('Traffic'),
            value: `${prettifyBytesUtil(node.trafficUsedBytes ?? 0) || '0'} ${
                node.trafficLimitBytes
                    ? `${wt('of')} ${prettifyBytesUtil(node.trafficLimitBytes)}`
                    : ''
            }`.trim()
        }
    ]
}

/** Паспорт столбцом — для левой колонки окна. */
export function WaveNodePassportColumn({ node }: { node: TWaveNode }) {
    return (
        <Stack gap={0}>
            {nodeFacts(node).map((fact) => (
                <Group
                    gap="md"
                    justify="space-between"
                    key={fact.label}
                    py={7}
                    style={{ borderTop: '1px solid rgb(255 255 255 / 6%)' }}
                    wrap="nowrap"
                >
                    <Text c="dimmed" size="sm" style={{ flexShrink: 0 }}>
                        {fact.label}
                    </Text>
                    <Text c="white" fw={500} size="sm" ta="right" truncate="end">
                        {fact.value}
                    </Text>
                </Group>
            ))}
        </Stack>
    )
}

/** Паспорт полосой плиток — над вкладками или на странице ноды. */
export function WaveNodePassportStrip({ node, count = 5 }: { count?: number; node: TWaveNode }) {
    const state = nodeState(node)
    const facts = nodeFacts(node)
    const pick = [facts[2], facts[3], facts[4], facts[6]].slice(0, count - 1)
    return (
        <SimpleGrid cols={{ base: 2, sm: count }} spacing="xs">
            <Card p="sm">
                <Text c="dimmed" size="xs">
                    {wt('State')}
                </Text>
                <Badge color={state.color} mt={4} radius="sm" variant="light">
                    {state.label}
                </Badge>
            </Card>
            {pick.map((fact) => (
                <Card key={fact.label} p="sm">
                    <Text c="dimmed" size="xs">
                        {fact.label}
                    </Text>
                    <Text c="white" fw={600} truncate="end">
                        {fact.value}
                    </Text>
                </Card>
            ))}
        </SimpleGrid>
    )
}

/** События этой ноды — последние, в том виде, что и в ленте. */
export function WaveNodeEvents({ nodeUuid }: { nodeUuid: string }) {
    const { data, isLoading } = useGetWaveIncidents({
        filter: 'all',
        q: '',
        node: nodeUuid,
        start: 0,
        size: 12
    })
    const items = data?.items ?? []
    if (isLoading) return null
    if (!items.length) {
        return (
            <Text c="dimmed" py="md" size="sm" ta="center">
                {wt('No events for this node')}
            </Text>
        )
    }
    return (
        <Card className={classes.feed}>
            {items.map((item) => (
                <WaveEventRow incident={item} key={item.uuid} withDate />
            ))}
        </Card>
    )
}
