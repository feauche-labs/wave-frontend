import { AreaChart } from '@mantine/charts'
import { Box, Group, SegmentedControl, Text } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'

import classes from './wave-node-modal.module.css'
import { mbit, statsOf, TNode, TNodePeriod, useNodeSeries } from './wave-node-window.data'

/**
 * Wave: большой график ноды — онлайн, процессор, память или сеть за час, сутки или неделю.
 * Сверху «▲ пик ▼ минимум», пунктир — среднее за период.
 */

type TMetric = 'load' | 'mem' | 'net' | 'online'

const METRICS = (): { color: string; label: string; value: TMetric }[] => [
    { value: 'online', label: tr('Online', 'Онлайн'), color: 'cyan' },
    { value: 'load', label: tr('Processor', 'Процессор'), color: 'violet' },
    { value: 'mem', label: tr('Memory', 'Память'), color: 'teal' },
    { value: 'net', label: tr('Network', 'Сеть'), color: 'blue' }
]

const PERIODS = (): { label: string; value: TNodePeriod }[] => [
    { value: '1h', label: tr('1 h', '1 ч') },
    { value: '24h', label: tr('24 h', '24 ч') },
    { value: '7d', label: tr('7 d', '7 д') }
]

const axisTime = (iso: string, period: TNodePeriod) =>
    new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
        ...(period === '7d' ? { day: '2-digit', month: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit'
    })

export function WaveNodeChart({ height = 250, node }: { height?: number; node: TNode }) {
    const [metric, setMetric] = useState<TMetric>('online')
    const [period, setPeriod] = useState<TNodePeriod>('24h')
    const { points, isLoading } = useNodeSeries(node, period)
    const meta = METRICS().find((item) => item.value === metric)!

    const value = (point: (typeof points)[number]): null | number => {
        switch (metric) {
            case 'online':
                return point.online
            case 'load':
                return point.load === null ? null : point.load * 100
            case 'mem':
                return point.memPercent
            default:
                return point.rxBps === null && point.txBps === null
                    ? null
                    : (mbit(point.rxBps) ?? 0) + (mbit(point.txBps) ?? 0)
        }
    }
    const stats = statsOf(points.map(value))
    const unit = metric === 'online' ? '' : metric === 'net' ? ` ${tr('Mbit/s', 'Мбит/с')}` : ' %'
    const format = (v: number) => `${num(v, metric === 'net' && v < 10 ? 1 : 0)}${unit}`
    const data = points.map((point) => ({
        time: axisTime(point.at, period),
        value: value(point),
        rx: mbit(point.rxBps),
        tx: mbit(point.txBps)
    }))
    const series =
        metric === 'net'
            ? [
                  { name: 'rx', label: tr('Download', 'Приём'), color: 'blue.5' },
                  { name: 'tx', label: tr('Upload', 'Отдача'), color: 'teal.5' }
              ]
            : [{ name: 'value', label: meta.label, color: `${meta.color}.5` }]
    const empty = !isLoading && stats.max === null

    return (
        <Box className={classes.panel} pb={6}>
            <Group gap="sm" justify="space-between" mb={12} wrap="wrap">
                <SegmentedControl
                    data={METRICS().map((item) => ({ value: item.value, label: item.label }))}
                    onChange={(next) => setMetric(next as TMetric)}
                    size="xs"
                    value={metric}
                />
                <Group gap="sm" wrap="nowrap">
                    {stats.max !== null && stats.min !== null && (
                        <span className={classes.peaks}>
                            <Text c="red.4" component="span" fw={600} fz={12} ff="monospace">
                                ▲ {format(stats.max)}
                            </Text>
                            <Text c="teal.4" component="span" fw={600} fz={12} ff="monospace">
                                ▼ {format(stats.min)}
                            </Text>
                        </span>
                    )}
                    <SegmentedControl
                        data={PERIODS()}
                        onChange={(next) => setPeriod(next as TNodePeriod)}
                        size="xs"
                        value={period}
                    />
                </Group>
            </Group>
            {empty ? (
                <Box className={classes.chartEmpty} h={height}>
                    <Text c="dimmed" fz={13}>
                        {tr(
                            'No measurements for this period yet',
                            'Замеры за этот период ещё не получены'
                        )}
                    </Text>
                </Box>
            ) : (
                <AreaChart
                    curveType="monotone"
                    data={data}
                    dataKey="time"
                    fillOpacity={0.25}
                    gridAxis="y"
                    h={height}
                    referenceLines={
                        stats.avg !== null && metric !== 'net'
                            ? [
                                  {
                                      y: stats.avg,
                                      color: 'gray.6',
                                      strokeDasharray: '4 4',
                                      label: `${tr('avg', 'ср.')} ${format(stats.avg)}`,
                                      labelPosition: 'insideTopLeft'
                                  }
                              ]
                            : undefined
                    }
                    series={series}
                    strokeWidth={2}
                    tickLine="none"
                    valueFormatter={format}
                    withDots={false}
                    withLegend={metric === 'net'}
                    xAxisProps={{ minTickGap: 48 }}
                    yAxisProps={{ width: metric === 'net' ? 70 : 46 }}
                />
            )}
        </Box>
    )
}
