import { AreaChart } from '@mantine/charts'
import { Card, Group, SegmentedControl, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core'

import { TWaveNodeMetricPoint } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { wt } from '@shared/i18n/wave-translate'

import { num } from '../wave-events/wave-events.texts'

export type TWaveMetricsPeriod = '1h' | '7d' | '24h'

const axisTime = (iso: string, period: TWaveMetricsPeriod) =>
    new Date(iso).toLocaleString('ru-RU', {
        ...(period === '7d' ? { day: '2-digit', month: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit'
    })

interface IChart {
    color: string
    format: (value: number) => string
    keys: { color: string; key: string; label: string }[]
    now: string
    title: string
}

/**
 * Wave: графики ноды — онлайн, нагрузка на ядро, память, сеть — за 1 час, 24 часа или 7 дней.
 * Данные — поминутные замеры мониторинга (хранятся 30 дней).
 */
export function WaveNodeMetricsWidget({
    isLoading,
    onPeriod,
    period,
    points
}: {
    isLoading: boolean
    onPeriod: (period: TWaveMetricsPeriod) => void
    period: TWaveMetricsPeriod
    points: TWaveNodeMetricPoint[]
}) {
    const data = points.map((point) => ({
        time: axisTime(point.at, period),
        online: point.online,
        load: point.load ?? 0,
        mem: point.memPercent ?? 0,
        rx: Math.round(((point.rxBps ?? 0) * 8) / 1e6),
        tx: Math.round(((point.txBps ?? 0) * 8) / 1e6)
    }))
    const last = points.at(-1)
    const up = points.length
        ? points.reduce((sum, point) => sum + point.upPercent, 0) / points.length
        : null

    const charts: IChart[] = [
        {
            title: wt('Online'),
            color: 'cyan',
            now: num(last?.online),
            format: (value) => num(value),
            keys: [{ key: 'online', label: wt('Online'), color: 'cyan.5' }]
        },
        {
            title: wt('Load per core'),
            color: 'yellow',
            now: num(last?.load, 2),
            format: (value) => num(value, 2),
            keys: [{ key: 'load', label: wt('Load per core'), color: 'yellow.5' }]
        },
        {
            title: wt('Memory'),
            color: 'violet',
            now:
                last?.memPercent === null || last?.memPercent === undefined
                    ? '—'
                    : `${num(last.memPercent)} %`,
            format: (value) => `${num(value)} %`,
            keys: [{ key: 'mem', label: wt('Memory'), color: 'violet.5' }]
        },
        {
            title: wt('Network, Mbit/s'),
            color: 'teal',
            now: last
                ? `↓ ${num(((last.rxBps ?? 0) * 8) / 1e6)} · ↑ ${num(((last.txBps ?? 0) * 8) / 1e6)}`
                : '—',
            format: (value) => num(value),
            keys: [
                { key: 'rx', label: wt('Incoming'), color: 'teal.5' },
                { key: 'tx', label: wt('Outgoing'), color: 'blue.5' }
            ]
        }
    ]

    return (
        <Stack gap="sm">
            <Group justify="space-between">
                <SegmentedControl
                    data={[
                        { value: '1h', label: wt('1 hour') },
                        { value: '24h', label: wt('24 hours') },
                        { value: '7d', label: wt('7 days') }
                    ]}
                    onChange={(value) => onPeriod(value as TWaveMetricsPeriod)}
                    size="xs"
                    value={period}
                />
                <Text c="dimmed" size="sm">
                    {wt('Online for the period')}:{' '}
                    <Text c="white" component="span" fw={600}>
                        {up === null ? '—' : `${num(up, 1)} %`}
                    </Text>
                </Text>
            </Group>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                {charts.map((chart) => (
                    <Card key={chart.title} p="sm">
                        <Group justify="space-between" mb={6}>
                            <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                                {chart.title}
                            </Text>
                            <Text c="white" fw={600} size="sm">
                                {chart.now}
                            </Text>
                        </Group>
                        {isLoading ? (
                            <Skeleton h={130} />
                        ) : data.length < 2 ? (
                            <Group h={130} justify="center">
                                <Text c="dimmed" size="sm">
                                    {wt('No data yet — measurements are taken once a minute')}
                                </Text>
                            </Group>
                        ) : (
                            <AreaChart
                                curveType="monotone"
                                data={data}
                                dataKey="time"
                                fillOpacity={0.25}
                                gridAxis="y"
                                h={130}
                                series={chart.keys.map((item) => ({
                                    name: item.key,
                                    label: item.label,
                                    color: item.color
                                }))}
                                strokeWidth={2}
                                tickLine="none"
                                valueFormatter={chart.format}
                                withDots={false}
                                xAxisProps={{ minTickGap: 40 }}
                                yAxisProps={{ width: 42 }}
                            />
                        )}
                    </Card>
                ))}
            </SimpleGrid>
        </Stack>
    )
}
