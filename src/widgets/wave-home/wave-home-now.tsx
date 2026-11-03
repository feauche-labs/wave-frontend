import { AreaChart } from '@mantine/charts'
import { Group, SegmentedControl, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'
import { PiCpuDuotone, PiMemoryDuotone, PiUsersDuotone } from 'react-icons/pi'
import { TbArrowsDownUp, TbServer2 } from 'react-icons/tb'

import { useGetWaveStatsNow } from '@shared/api/hooks/wave/wave-stats.hooks'

import { ChartCard, NoData, speed, StatTile } from './wave-home-parts'

const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(tr('en-GB', 'ru-RU'), { hour: '2-digit', minute: '2-digit' })

/**
 * Wave: «Сейчас» на главной — парк нод одним взглядом: сколько на связи, онлайн против обычного, трафик и память,
 * графики за последний час или сутки. Ниже — карточки Ремны как были.
 */
export function WaveHomeNow() {
    const [period, setPeriod] = useState<'1h' | '24h'>('1h')
    const { data } = useGetWaveStatsNow(period)
    const series = data?.series ?? []

    const nodes = data?.nodes
    const working = nodes ? nodes.total - nodes.disabled : 0
    const online = data?.online
    const low = online?.typical && online.now !== null && online.now < online.typical.low * 0.85
    const memPercent =
        data?.memory.used && data.memory.total ? (data.memory.used / data.memory.total) * 100 : null
    const mbit = (bps: null | number) => (bps === null ? null : Math.round((bps * 8) / 1e5) / 10)

    const chartData = series.map((point) => ({
        time: time(point.t),
        online: point.online,
        rx: mbit(point.rxBps),
        tx: mbit(point.txBps)
    }))
    const hasData = series.some((point) => point.online !== null)

    return (
        <Stack gap="sm">
            <Group justify="space-between" wrap="wrap">
                <Title c="white" m="xs" ml={0} order={4}>
                    {tr('Node fleet', 'Парк нод')}
                </Title>
                <SegmentedControl
                    data={[
                        { value: '1h', label: tr('Hour', 'Час') },
                        { value: '24h', label: tr('Day', 'Сутки') }
                    ]}
                    onChange={(value) => setPeriod(value as '1h' | '24h')}
                    size="xs"
                    value={period}
                />
            </Group>

            <SimpleGrid cols={{ base: 1, sm: 2, xl: 4 }} spacing="xs">
                <StatTile
                    color={nodes?.failing ? 'red' : 'teal'}
                    hint={
                        nodes
                            ? [
                                  nodes.failing
                                      ? `${nodes.failing} ${tr('failing', 'со сбоем')}`
                                      : tr('all is well', 'все в норме'),
                                  nodes.maintenance
                                      ? `${nodes.maintenance} ${tr('in maintenance', 'на обслуживании')}`
                                      : null,
                                  nodes.disabled
                                      ? `${nodes.disabled} ${tr('disabled', 'выключено')}`
                                      : null
                              ]
                                  .filter(Boolean)
                                  .join(' · ')
                            : undefined
                    }
                    hintColor={nodes?.failing ? 'red.4' : 'teal.4'}
                    Icon={TbServer2}
                    title={tr('Nodes online', 'Нод на связи')}
                    value={nodes ? `${nodes.connected} ${tr('of', 'из')} ${working}` : '—'}
                />
                <StatTile
                    color="cyan"
                    hint={
                        online?.typical
                            ? low
                                ? `${tr('Below usual', 'Ниже обычного')}: ${num(online.typical.low)}–${num(online.typical.high)}`
                                : `${tr('Usually', 'Обычно')} ${num(online.typical.low)}–${num(online.typical.high)}`
                            : tr(
                                  'Usual level — after 3 days of data',
                                  'Обычный уровень — через 3 дня замеров'
                              )
                    }
                    hintColor={low ? 'yellow.4' : undefined}
                    Icon={PiUsersDuotone}
                    line={series.map((point) => point.online)}
                    title={tr('Online on nodes', 'Онлайн на нодах')}
                    value={
                        online?.now === null || online?.now === undefined ? '—' : num(online.now)
                    }
                />
                <StatTile
                    color="blue"
                    hint={`↓ ${speed(data?.traffic.rxBps)} · ↑ ${speed(data?.traffic.txBps)}`}
                    Icon={TbArrowsDownUp}
                    line={series.map((point) =>
                        point.rxBps === null && point.txBps === null
                            ? null
                            : (point.rxBps ?? 0) + (point.txBps ?? 0)
                    )}
                    title={tr('Traffic now', 'Трафик сейчас')}
                    value={
                        data?.traffic.rxBps === null && data?.traffic.txBps === null
                            ? '—'
                            : speed((data?.traffic.rxBps ?? 0) + (data?.traffic.txBps ?? 0))
                    }
                />
                <StatTile
                    color={memPercent !== null && memPercent > 85 ? 'yellow' : 'violet'}
                    hint={
                        data?.loadPerCore !== null && data?.loadPerCore !== undefined
                            ? `${tr('Load per core', 'Нагрузка на ядро')} ${num(data.loadPerCore, 2)}`
                            : undefined
                    }
                    Icon={memPercent !== null ? PiMemoryDuotone : PiCpuDuotone}
                    line={series.map((point) => point.memPercent)}
                    title={tr('Fleet memory', 'Память парка')}
                    value={memPercent === null ? '—' : `${num(memPercent)} %`}
                />
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="xs">
                <ChartCard
                    color="cyan"
                    Icon={PiUsersDuotone}
                    right={
                        online?.typical ? (
                            <Text c="dimmed" size="xs">
                                {tr('usually', 'обычно')} {num(online.typical.low)}–
                                {num(online.typical.high)}
                            </Text>
                        ) : undefined
                    }
                    title={tr('Online on nodes', 'Онлайн на нодах')}
                >
                    {hasData ? (
                        <AreaChart
                            curveType="monotone"
                            data={chartData}
                            dataKey="time"
                            fillOpacity={0.25}
                            gridAxis="y"
                            h={200}
                            series={[
                                { name: 'online', label: tr('Online', 'Онлайн'), color: 'cyan.5' }
                            ]}
                            strokeWidth={2}
                            tickLine="none"
                            valueFormatter={(value) => num(value)}
                            withDots={false}
                            xAxisProps={{ minTickGap: 40 }}
                            yAxisProps={{ width: 44 }}
                        />
                    ) : (
                        <NoData />
                    )}
                </ChartCard>
                <ChartCard
                    color="blue"
                    Icon={TbArrowsDownUp}
                    subtitle={tr('Mbit/s', 'Мбит/с')}
                    title={tr('Fleet traffic', 'Трафик парка')}
                >
                    {chartData.some((point) => point.rx !== null) ? (
                        <AreaChart
                            curveType="monotone"
                            data={chartData}
                            dataKey="time"
                            fillOpacity={0.2}
                            gridAxis="y"
                            h={200}
                            series={[
                                { name: 'rx', label: tr('Download', 'Приём'), color: 'blue.5' },
                                { name: 'tx', label: tr('Upload', 'Отдача'), color: 'teal.5' }
                            ]}
                            strokeWidth={2}
                            tickLine="none"
                            valueFormatter={(value) => `${num(value, 1)} ${tr('Mbit/s', 'Мбит/с')}`}
                            withDots={false}
                            withLegend
                            xAxisProps={{ minTickGap: 40 }}
                            yAxisProps={{ width: 44, tickFormatter: (value: number) => num(value) }}
                        />
                    ) : (
                        <NoData
                            text={tr(
                                'No traffic — the nodes are not responding',
                                'Трафика нет — ноды не на связи'
                            )}
                        />
                    )}
                </ChartCard>
            </SimpleGrid>
        </Stack>
    )
}
