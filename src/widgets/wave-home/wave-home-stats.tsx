import { BarChart } from '@mantine/charts'
import {
    Box,
    Card,
    Group,
    SimpleGrid,
    Skeleton,
    Stack,
    Table,
    Text,
    UnstyledButton
} from '@mantine/core'
import { paymentsCount, rub, tr } from '@widgets/wave-billing/wave-billing.texts'
import { duration } from '@widgets/wave-events/wave-events.texts'

import { showModal } from '@shared/_modals/show-modal'
import { TWaveStats, useGetWaveStats } from '@shared/api/hooks/wave/wave-stats.hooks'
import { useIsMobile } from '@shared/hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

import {
    Change,
    clock,
    dateShort,
    delta,
    Figure,
    fmt,
    hasOnline,
    HomeSection,
    nodeColor,
    NoData,
    OnlineChart,
    OnlineHeatmap,
    percent,
    StateDot,
    volume,
    weekdayShort,
    when
} from './wave-home-parts'
import classes from './wave-home.module.css'

/**
 * Wave: «Статистика» — итоги за 24 часа, 7 или 30 дней: полоса главных чисел, трафик по часам или дням с разбивкой
 * по нодам, онлайн против прошлого срока, когда больше людей, трафик по нодам.
 */

export type TStatsDays = 1 | 7 | 30

const GB = 1024 ** 3

const outages = (n: number) =>
    tr(
        `${n} outage${n === 1 ? '' : 's'}`,
        `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'сбой' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'сбоя' : 'сбоев'}`
    )

const VS = (days: TStatsDays) =>
    days === 1
        ? tr('vs. the day before', 'к прошлым суткам')
        : days === 7
          ? tr('vs. the week before', 'к прошлой неделе')
          : tr('vs. the 30 days before', 'к прошлым 30 дням')

type TNode = TWaveStats['nodes'][number]

const openNode = (uuid: string) => showModal('nodes_editNodeModal', { nodeUuid: uuid })

/**
 * Столбики трафика: за сутки — по часам, за неделю и месяц — по дням (обрывок дня в начале срока не рисуем).
 * Единица — по самому высокому столбику: от 1000 ГБ терабайты, иначе гигабайты, чтобы деления оси были ровными.
 */
function trafficBars(data: TWaveStats, days: TStatsDays) {
    const raw =
        days === 1
            ? data.traffic.hours
                  .slice(-24)
                  .map((hour) => ({ label: clock(Date.parse(hour.t)), nodes: hour.nodes }))
            : data.traffic.days
                  .filter((day, index, list) => !(index === 0 && day.partial && list.length > days))
                  .map((day, index, all) => {
                      const t = Date.parse(day.from)
                      const label =
                          index === all.length - 1 && day.partial
                              ? tr('Today', 'Сегодня')
                              : days === 7
                                ? `${weekdayShort(t)}, ${dateShort(t)}`
                                : dateShort(t)
                      return { label, nodes: day.nodes }
                  })
    const max = Math.max(
        0,
        ...raw.map((bar) => Object.values(bar.nodes).reduce((sum, v) => sum + v, 0))
    )
    const tb = max >= 1000 * GB
    const size = tb ? 1024 * GB : GB
    const unit = tb ? tr('TB', 'ТБ') : tr('GB', 'ГБ')
    const bars = raw.map((bar) => ({
        label: bar.label,
        ...Object.fromEntries(
            data.nodes.map((node) => [
                node.uuid,
                Math.round(((bar.nodes[node.uuid] ?? 0) / size) * 100) / 100
            ])
        )
    }))
    const amount = (value: number) =>
        `${value.toLocaleString(tr('en-US', 'ru-RU'), { maximumFractionDigits: tb ? 2 : 1 })} ${unit}`
    return { bars, amount }
}

export function WaveHomeStats({ days }: { days: TStatsDays }) {
    const isMobile = useIsMobile()
    const { data } = useGetWaveStats(days)

    if (!data)
        return (
            <Stack gap="sm">
                <Skeleton h={96} radius="md" />
                <Skeleton h={300} radius="md" />
                <Skeleton h={260} radius="md" />
            </Stack>
        )

    const colors = new Map(data.nodes.map((node, index) => [node.uuid, nodeColor(index)]))
    const counted = data.nodes.filter((node) => !node.disabled && node.uptime !== null)
    const uptime = counted.length
        ? counted.reduce((sum, node) => sum + (node.uptime ?? 0), 0) / counted.length
        : null
    const { amount, bars } = trafficBars(data, days)
    const top = [...data.nodes]
        .reverse()
        .find((node) => bars.some((bar) => (bar as Record<string, number | string>)[node.uuid]))
    const perStep =
        data.traffic.total === null ? null : data.traffic.total / (days === 1 ? 24 : days)
    const sinceLate = data.collectedSince && Date.parse(data.collectedSince) > Date.parse(data.from)
    const rows = [...data.nodes].sort((a, b) => (b.traffic ?? -1) - (a.traffic ?? -1))

    return (
        <Stack gap="sm">
            <Card className={classes.strip} p={0}>
                <SimpleGrid cols={{ base: 2, md: 3, xl: 5 }} spacing={0} verticalSpacing={0}>
                    <Box className={classes.stripCell}>
                        <Figure
                            caption={
                                data.traffic.total === null
                                    ? tr('no traffic data yet', 'данных о трафике пока нет')
                                    : undefined
                            }
                            label={tr('Traffic', 'Трафик')}
                            value={volume(data.traffic.total)}
                        >
                            <Change
                                change={delta(data.traffic.total, data.traffic.previous)}
                                label={VS(days)}
                            />
                        </Figure>
                    </Box>
                    <Box className={classes.stripCell}>
                        <Figure
                            caption={
                                !data.online.peakAt
                                    ? tr('no data yet', 'замеров пока нет')
                                    : data.online.peak
                                      ? when(Date.parse(data.online.peakAt))
                                      : tr('nobody was online', 'людей не было')
                            }
                            label={tr('Peak online', 'Пик онлайна')}
                            value={data.online.peak === null ? '—' : fmt(data.online.peak)}
                        />
                    </Box>
                    <Box className={classes.stripCell}>
                        <Figure
                            caption={tr('people at once', 'человек одновременно')}
                            label={tr('Average online', 'В среднем онлайн')}
                            value={data.online.average === null ? '—' : fmt(data.online.average)}
                        />
                    </Box>
                    <Box className={classes.stripCell}>
                        <Figure
                            caption={
                                data.incidents.count
                                    ? `${outages(data.incidents.count)} · ${duration(data.incidents.downtimeMs / 1000)} ${tr('down', 'простоя')}`
                                    : tr('no outages', 'без сбоев')
                            }
                            label={tr('Nodes were up', 'Ноды работали')}
                            value={uptime === null ? '—' : percent(uptime, 1)}
                            valueColor={uptime !== null && uptime < 99.5 ? 'yellow.4' : undefined}
                        />
                    </Box>
                    <Box className={classes.stripCell}>
                        <Figure
                            caption={
                                data.paid.payments
                                    ? paymentsCount(data.paid.payments)
                                    : tr('no payments', 'оплат не было')
                            }
                            label={tr('Spent', 'Потрачено')}
                            value={rub(data.paid.rubMinor)}
                        />
                    </Box>
                </SimpleGrid>
            </Card>

            {sinceLate && data.collectedSince && (
                <Text c="dimmed" fz={12}>
                    {tr(
                        `Online is measured since ${dateShort(Date.parse(data.collectedSince))} — there is no data before that.`,
                        `Онлайн замеряется с ${dateShort(Date.parse(data.collectedSince))} — раньше данных нет.`
                    )}
                </Text>
            )}

            <HomeSection
                right={
                    perStep !== null && (
                        <Text c="dimmed" fz={12}>
                            {tr('about', 'в среднем')} {volume(perStep)}{' '}
                            {days === 1 ? tr('an hour', 'в час') : tr('a day', 'в день')}
                        </Text>
                    )
                }
                title={
                    days === 1
                        ? tr('Traffic by hour', 'Трафик по часам')
                        : tr('Traffic by day', 'Трафик по дням')
                }
            >
                <Card p="md">
                    {data.traffic.total === null ? (
                        <NoData
                            h={isMobile ? 220 : 260}
                            text={tr(
                                'No traffic yet — it appears after the nodes have been working for an hour',
                                'Трафика пока нет — он появится, когда ноды поработают хотя бы час'
                            )}
                        />
                    ) : (
                        <BarChart
                            barProps={(series) => ({
                                radius: series.name === top?.uuid ? [5, 5, 0, 0] : 0
                            })}
                            data={bars}
                            dataKey="label"
                            gridAxis="y"
                            h={isMobile ? 220 : 260}
                            maxBarWidth={days === 30 ? 22 : 48}
                            series={data.nodes.map((node) => ({
                                name: node.uuid,
                                label: node.name,
                                color: `${colors.get(node.uuid)}.6`
                            }))}
                            tickLine="none"
                            type="stacked"
                            valueFormatter={amount}
                            withLegend
                            xAxisProps={{
                                minTickGap: 10,
                                tickFormatter: (value: string) => value.split(',')[0]
                            }}
                            yAxisProps={{
                                width: 64,
                                tickFormatter: (value: number) =>
                                    value === 0 ? '0' : amount(value)
                            }}
                        />
                    )}
                </Card>
            </HomeSection>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="sm">
                <HomeSection fill title={tr('Online', 'Онлайн')}>
                    <Card p="md" style={{ flex: 1 }}>
                        {hasOnline(data.online.series) ? (
                            <OnlineChart
                                h={230}
                                previous={data.online.previous}
                                range={days === 1 ? 'day' : days === 7 ? 'week' : 'month'}
                                series={data.online.series}
                            />
                        ) : (
                            <NoData
                                h={230}
                                text={
                                    data.online.series.length
                                        ? tr('Nobody was on the nodes', 'Людей на нодах не было')
                                        : tr('No measurements yet', 'Замеров пока нет')
                                }
                            />
                        )}
                    </Card>
                </HomeSection>
                <HomeSection fill title={tr('When people are online', 'Когда больше людей')}>
                    <Card p="md" style={{ flex: 1 }}>
                        <OnlineHeatmap
                            cells={data.heatmap.cells}
                            days={data.heatmap.days}
                            peak={data.heatmap.peak}
                            quiet={data.heatmap.quiet}
                        />
                    </Card>
                </HomeSection>
            </SimpleGrid>

            <HomeSection title={tr('By node', 'По нодам')}>
                <Card p={0}>
                    {isMobile ? (
                        rows.map((node) => (
                            <NodeLine
                                color={colors.get(node.uuid) ?? 'gray'}
                                key={node.uuid}
                                node={node}
                            />
                        ))
                    ) : (
                        <Table highlightOnHover={false} verticalSpacing="sm">
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th pl="md">{tr('Node', 'Нода')}</Table.Th>
                                    <Table.Th w="40%">{tr('Traffic', 'Трафик')}</Table.Th>
                                    <Table.Th>{tr('Peak online', 'Пик онлайна')}</Table.Th>
                                    <Table.Th pr="md">{tr('Was up', 'Работала')}</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {rows.map((node) => (
                                    <Table.Tr
                                        className={classes.nodeRow}
                                        key={node.uuid}
                                        onClick={() => openNode(node.uuid)}
                                        opacity={node.disabled ? 0.5 : 1}
                                    >
                                        <Table.Td pl="md">
                                            <Group gap={8} wrap="nowrap">
                                                <StateDot color={colors.get(node.uuid) ?? 'gray'} />
                                                <CountryFlag countryCode={node.countryCode} />
                                                <Text c="white" fw={600} fz={14} truncate="end">
                                                    {node.name}
                                                </Text>
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <ShareBar
                                                color={colors.get(node.uuid) ?? 'gray'}
                                                node={node}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <Text c="gray.3" ff="monospace" fz={13}>
                                                {node.peakOnline === null
                                                    ? '—'
                                                    : fmt(node.peakOnline)}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td pr="md">
                                            <Uptime node={node} />
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    )}
                </Card>
            </HomeSection>
        </Stack>
    )
}

function ShareBar({ color, node }: { color: string; node: TNode }) {
    const share = node.share ?? 0
    return (
        <Group gap={10} wrap="nowrap">
            <Box className={classes.track} style={{ flex: 1 }}>
                <Box
                    className={classes.fill}
                    style={{
                        width: `${Math.round(share)}%`,
                        background: `var(--mantine-color-${color}-6)`
                    }}
                />
            </Box>
            <Text c="gray.3" fz={13} ta="right" w={64}>
                {volume(node.traffic)}
            </Text>
            <Text c="dimmed" fz={12} ta="right" w={36}>
                {node.share === null ? '' : `${Math.round(share)} %`}
            </Text>
        </Group>
    )
}

function Uptime({ node }: { node: TNode }) {
    if (node.uptime === null)
        return (
            <Text c="dimmed" fz={13}>
                —
            </Text>
        )
    return (
        <Text c={node.uptime < 99.9 ? 'yellow.4' : 'gray.3'} fz={13}>
            {percent(node.uptime, 1)}
            {node.incidents > 0 && (
                <Text c="dimmed" component="span" fz={12}>
                    {' '}
                    · {outages(node.incidents)}
                </Text>
            )}
        </Text>
    )
}

/** На телефоне — строка: имя, трафик с долей, пик и время работы. */
function NodeLine({ color, node }: { color: string; node: TNode }) {
    return (
        <UnstyledButton className={classes.nodeLine} onClick={() => openNode(node.uuid)}>
            <Group gap={8} wrap="nowrap">
                <StateDot color={color} />
                <CountryFlag countryCode={node.countryCode} />
                <Text c="white" fw={600} fz={14} truncate="end">
                    {node.name}
                </Text>
            </Group>
            <ShareBar color={color} node={node} />
            <Group gap="md" wrap="wrap">
                <Text c="dimmed" fz={12}>
                    {tr('peak', 'пик')} {node.peakOnline === null ? '—' : fmt(node.peakOnline)}
                </Text>
                <Uptime node={node} />
            </Group>
        </UnstyledButton>
    )
}
