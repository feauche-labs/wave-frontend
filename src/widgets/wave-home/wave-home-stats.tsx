import { AreaChart, BarChart } from '@mantine/charts'
import {
    Box,
    Group,
    SegmentedControl,
    SimpleGrid,
    Stack,
    Table,
    Text,
    Tooltip
} from '@mantine/core'
import { paymentsCount, rub, tr } from '@widgets/wave-billing/wave-billing.texts'
import { duration, num } from '@widgets/wave-events/wave-events.texts'
import { useMemo, useState } from 'react'
import { PiUsersDuotone } from 'react-icons/pi'
import {
    TbAlertTriangle,
    TbArrowsSort,
    TbCalendarStats,
    TbChartBar,
    TbCreditCard,
    TbFlame,
    TbServer2,
    TbTrendingUp
} from 'react-icons/tb'

import { TWaveStats, useGetWaveStats } from '@shared/api/hooks/wave/wave-stats.hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

import { ChartCard, dateTime, NoData, StatTile, volume } from './wave-home-parts'
import classes from './wave-home.module.css'

type TDays = 1 | 7 | 30
type TSort = 'incidents' | 'name' | 'peakOnline' | 'traffic' | 'uptime'

const DAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const DAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const hh = (hour: number) => String(hour).padStart(2, '0')

/** Онлайн по часам суток: неделя на 24 часа, чем ярче — тем больше людей. */
function Heatmap({ heatmap }: { heatmap: TWaveStats['heatmap'] }) {
    const max = Math.max(1, ...heatmap.cells.flat().map((value) => value ?? 0))
    const days = DAYS_RU.map((day, index) => tr(DAYS_EN[index] ?? day, day))
    return (
        <Stack gap="sm">
            <Box className={classes.heat}>
                <span />
                {Array.from({ length: 24 }, (_, hour) => (
                    <span className={classes.heatHour} key={hour}>
                        {hour % 3 === 0 ? hh(hour) : ''}
                    </span>
                ))}
                {heatmap.cells.map((row, dow) => (
                    <Box key={days[dow]} style={{ display: 'contents' }}>
                        <span className={classes.heatLabel}>{days[dow]}</span>
                        {row.map((value, hour) => (
                            <Tooltip
                                key={hour}
                                label={`${days[dow]}, ${hh(hour)}:00–${hh((hour + 1) % 24)}:00 · ${
                                    value === null
                                        ? tr('no data', 'нет данных')
                                        : `${num(value)} ${tr('online', 'онлайн')}`
                                }`}
                                openDelay={150}
                                withArrow
                            >
                                <span
                                    className={classes.heatCell}
                                    style={
                                        value === null
                                            ? undefined
                                            : {
                                                  background: `color-mix(in srgb, var(--mantine-color-cyan-5) ${
                                                      8 + Math.round((value / max) * 84)
                                                  }%, transparent)`
                                              }
                                    }
                                />
                            </Tooltip>
                        ))}
                    </Box>
                ))}
            </Box>
            <Group gap="lg" justify="space-between" wrap="wrap">
                <Text c="dimmed" size="xs">
                    {heatmap.peak
                        ? `${tr('Peak', 'Пик')} — ${hh(heatmap.peak.from)}–${hh(heatmap.peak.to)}`
                        : tr('No peak yet', 'Пика пока нет')}
                    {heatmap.quiet
                        ? ` · ${tr('quietest', 'тише всего')} — ${hh(heatmap.quiet.from)}–${hh(heatmap.quiet.to)}`
                        : ''}
                </Text>
                <Text c="dimmed" size="xs">
                    {tr(
                        `Average over the last ${heatmap.days} days`,
                        `Среднее за последние ${heatmap.days} дн.`
                    )}
                </Text>
            </Group>
        </Stack>
    )
}

/** Трафик по дням: от терабайта в сутки — в ТБ, иначе в ГБ; единица — в подписи, не на оси. */
const inTb = (days: TWaveStats['traffic']['days']) =>
    Math.max(0, ...days.map((day) => day.total)) >= 1024 ** 4

function TrafficBars({ days }: { days: TWaveStats['traffic']['days'] }) {
    const tb = inTb(days)
    const unit = tb ? tr('TB', 'ТБ') : tr('GB', 'ГБ')
    const scale = tb ? 1024 ** 4 : 1024 ** 3
    return (
        <BarChart
            data={days.map((day) => ({
                day: new Date(`${day.date}T12:00:00Z`).toLocaleDateString(tr('en-GB', 'ru-RU'), {
                    day: '2-digit',
                    month: '2-digit'
                }),
                v: Math.round((day.total / scale) * 100) / 100
            }))}
            dataKey="day"
            gridAxis="y"
            h={220}
            series={[{ name: 'v', label: tr('Traffic', 'Трафик'), color: 'blue.5' }]}
            tickLine="none"
            valueFormatter={(value) => `${num(value, tb ? 2 : 1)} ${unit}`}
            yAxisProps={{ width: 44, tickFormatter: (value: number) => num(value, tb ? 1 : 0) }}
        />
    )
}

function NodesTable({ nodes }: { nodes: TWaveStats['nodes'] }) {
    const [sort, setSort] = useState<TSort>('traffic')
    const sorted = useMemo(
        () =>
            [...nodes].sort((a, b) => {
                if (sort === 'name') return a.name.localeCompare(b.name)
                if (sort === 'uptime') return (a.uptime ?? 101) - (b.uptime ?? 101)
                return (b[sort] ?? -1) - (a[sort] ?? -1)
            }),
        [nodes, sort]
    )
    const head = (key: TSort, label: string, align: 'left' | 'right' = 'right') => (
        <Table.Th className={classes.th} onClick={() => setSort(key)} ta={align}>
            <Group gap={4} justify={align === 'right' ? 'flex-end' : 'flex-start'} wrap="nowrap">
                {label}
                <TbArrowsSort
                    color={sort === key ? 'var(--mantine-color-cyan-4)' : undefined}
                    size={12}
                />
            </Group>
        </Table.Th>
    )
    return (
        <Table.ScrollContainer minWidth={640}>
            <Table highlightOnHover verticalSpacing="xs">
                <Table.Thead>
                    <Table.Tr>
                        {head('name', tr('Node', 'Нода'), 'left')}
                        {head('traffic', tr('Traffic', 'Трафик'))}
                        <Table.Th w={160}>{tr('Share', 'Доля')}</Table.Th>
                        {head('peakOnline', tr('Peak online', 'Пиковый онлайн'))}
                        {head('uptime', tr('Online, %', 'На связи'))}
                        {head('incidents', tr('Failures', 'Сбои'))}
                    </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                    {sorted.map((node) => (
                        <Table.Tr key={node.uuid} opacity={node.disabled ? 0.5 : 1}>
                            <Table.Td>
                                <Group gap={8} wrap="nowrap">
                                    <CountryFlag countryCode={node.countryCode} />
                                    <Text c="white" fw={500} size="sm" truncate="end">
                                        {node.name}
                                    </Text>
                                </Group>
                            </Table.Td>
                            <Table.Td ff="monospace" ta="right">
                                {volume(node.traffic)}
                            </Table.Td>
                            <Table.Td>
                                <Group gap={8} wrap="nowrap">
                                    <Box className={classes.bar} style={{ flex: 1 }}>
                                        <Box
                                            className={classes.barFill}
                                            style={{
                                                width: `${Math.min(100, node.share ?? 0)}%`,
                                                background: 'var(--mantine-color-cyan-5)'
                                            }}
                                        />
                                    </Box>
                                    <Text c="dimmed" size="xs" w={36}>
                                        {node.share === null ? '—' : `${num(node.share)} %`}
                                    </Text>
                                </Group>
                            </Table.Td>
                            <Table.Td ff="monospace" ta="right">
                                {node.peakOnline === null ? '—' : num(node.peakOnline)}
                            </Table.Td>
                            <Table.Td
                                c={
                                    node.uptime !== null && node.uptime < 99
                                        ? 'yellow.4'
                                        : undefined
                                }
                                ff="monospace"
                                ta="right"
                            >
                                {node.uptime === null ? '—' : `${num(node.uptime, 1)} %`}
                            </Table.Td>
                            <Table.Td
                                c={node.incidents ? 'red.4' : 'dimmed'}
                                ff="monospace"
                                ta="right"
                            >
                                {node.incidents || '—'}
                            </Table.Td>
                        </Table.Tr>
                    ))}
                </Table.Tbody>
            </Table>
        </Table.ScrollContainer>
    )
}

/**
 * Wave: «Статистика» на главной (как в nodeservice) — что было за сутки, неделю или 30 дней: трафик, пиковый и
 * средний онлайн, часы пика, сбои, оплаты, ноды. Замеры хранятся 30 дней.
 */
export function WaveHomeStats() {
    const [days, setDays] = useState<TDays>(7)
    const { data } = useGetWaveStats(days)

    const perDay =
        data?.traffic.total !== null && data?.traffic.total !== undefined
            ? data.traffic.total / Math.max(1, data.days)
            : null
    const bucketLabel =
        days === 1
            ? tr('15 min', '15 мин')
            : days === 7
              ? tr('1 hour', '1 час')
              : tr('4 hours', '4 часа')
    const axis = (iso: string) =>
        new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
            ...(days === 1 ? {} : { day: '2-digit', month: '2-digit' }),
            ...(days === 30 ? {} : { hour: '2-digit', minute: '2-digit' })
        })

    return (
        <Stack gap="sm">
            <Group justify="space-between" wrap="wrap">
                <SegmentedControl
                    data={[
                        { value: '1', label: tr('Day', 'Сутки') },
                        { value: '7', label: tr('Week', 'Неделя') },
                        { value: '30', label: tr('30 days', '30 дней') }
                    ]}
                    onChange={(value) => setDays(Number(value) as TDays)}
                    value={String(days)}
                />
                {data && (
                    <Text c="dimmed" size="sm">
                        {dateTime(data.from)} — {dateTime(data.to)} · {data.timeZone}
                    </Text>
                )}
            </Group>

            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 5 }} spacing="xs">
                <StatTile
                    color="blue"
                    hint={
                        perDay !== null
                            ? `${tr('on average', 'в среднем')} ${volume(perDay)} ${tr('a day', 'в сутки')}`
                            : undefined
                    }
                    Icon={TbChartBar}
                    title={tr('Traffic for the period', 'Трафик за период')}
                    value={volume(data?.traffic.total)}
                />
                <StatTile
                    color="cyan"
                    hint={
                        data?.online.peakAt && data.online.peak
                            ? dateTime(data.online.peakAt)
                            : undefined
                    }
                    Icon={TbFlame}
                    title={tr('Peak online', 'Пиковый онлайн')}
                    value={
                        data?.online.peak === null || data?.online.peak === undefined
                            ? '—'
                            : num(data.online.peak)
                    }
                />
                <StatTile
                    color="teal"
                    hint={
                        data?.online.minimum !== null && data?.online.minimum !== undefined
                            ? `${tr('minimum', 'минимум')} ${num(data.online.minimum)}`
                            : undefined
                    }
                    Icon={PiUsersDuotone}
                    title={tr('Average online', 'Средний онлайн')}
                    value={
                        data?.online.average === null || data?.online.average === undefined
                            ? '—'
                            : num(data.online.average)
                    }
                />
                <StatTile
                    color={data?.incidents.count ? 'red' : 'gray'}
                    hint={
                        data?.incidents.downtimeMs
                            ? `${tr('downtime', 'простой')} ${duration(data.incidents.downtimeMs / 1000)}`
                            : tr('no downtime', 'без простоя')
                    }
                    Icon={TbAlertTriangle}
                    title={tr('Failures', 'Сбои')}
                    value={data ? num(data.incidents.count) : '—'}
                />
                <StatTile
                    color="yellow"
                    hint={data ? paymentsCount(data.paid.payments) : undefined}
                    Icon={TbCreditCard}
                    title={tr('Paid', 'Оплачено')}
                    value={data ? rub(data.paid.rubMinor) : '—'}
                />
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="xs">
                <ChartCard
                    color="blue"
                    Icon={TbChartBar}
                    subtitle={`${tr('By days of the panel time zone', 'По суткам пояса панели')}, ${
                        data && inTb(data.traffic.days) ? tr('TB', 'ТБ') : tr('GB', 'ГБ')
                    }`}
                    title={tr('Traffic by day', 'Трафик по дням')}
                >
                    {data && data.traffic.total !== null ? (
                        <TrafficBars days={data.traffic.days} />
                    ) : (
                        <NoData
                            h={220}
                            text={tr('No traffic for the period', 'Трафика за период нет')}
                        />
                    )}
                </ChartCard>
                <ChartCard
                    color="cyan"
                    Icon={TbTrendingUp}
                    right={
                        data?.online.peak ? (
                            <Text c="dimmed" size="xs">
                                {tr('peak', 'пик')} {num(data.online.peak)}
                            </Text>
                        ) : undefined
                    }
                    subtitle={`${tr('Average for', 'Среднее за')} ${bucketLabel}`}
                    title={tr('Online for the period', 'Онлайн за период')}
                >
                    {data && data.online.series.length > 1 ? (
                        <AreaChart
                            curveType="monotone"
                            data={data.online.series.map((point) => ({
                                t: axis(point.t),
                                v: point.v
                            }))}
                            dataKey="t"
                            fillOpacity={0.25}
                            gridAxis="y"
                            h={220}
                            series={[{ name: 'v', label: tr('Online', 'Онлайн'), color: 'cyan.5' }]}
                            strokeWidth={2}
                            tickLine="none"
                            valueFormatter={(value) => num(value)}
                            withDots={false}
                            xAxisProps={{ minTickGap: 40 }}
                            yAxisProps={{ width: 44 }}
                        />
                    ) : (
                        <NoData h={220} />
                    )}
                </ChartCard>
            </SimpleGrid>

            <ChartCard
                color="violet"
                Icon={TbCalendarStats}
                subtitle={tr(
                    'When people use the VPN most — by day of week and hour',
                    'Когда людей больше всего — по дням недели и часам'
                )}
                title={tr('Online by hour of day', 'Онлайн по часам суток')}
            >
                {data ? <Heatmap heatmap={data.heatmap} /> : <NoData h={180} />}
            </ChartCard>

            <ChartCard
                color="teal"
                Icon={TbServer2}
                subtitle={tr('Click a column to sort', 'Нажмите на столбец — отсортировать')}
                title={tr('Nodes for the period', 'Ноды за период')}
            >
                {data ? <NodesTable nodes={data.nodes} /> : <NoData h={120} />}
            </ChartCard>
        </Stack>
    )
}
