import { Box, Button, Card, SimpleGrid, Skeleton, Stack } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { useGetWaveStats, useGetWaveStatsNow } from '@shared/api/hooks/wave/wave-stats.hooks'
import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'

import { WaveHomeAttention } from './wave-home-attention'
import {
    Change,
    delta,
    Figure,
    fmt,
    hasOnline,
    HomeSection,
    NoData,
    OnlineChart,
    volume,
    when
} from './wave-home-parts'
import classes from './wave-home.module.css'

/**
 * Wave: главная — только важное, без списка нод. Сверху то, что требует действий; ниже четыре числа «сейчас»
 * и онлайн за сутки против прошлых суток. Подробности — в «Статистике» и «Ёмкости».
 */

const notResponding = (n: number) =>
    tr(`${n} not responding`, `${n} ${n === 1 ? 'не отвечает' : 'не отвечают'}`)
const disabledCount = (n: number) =>
    tr(`${n} disabled`, `${n} ${n === 1 ? 'выключена' : 'выключены'}`)

function Cell({ children, loading }: { children: ReactNode; loading: boolean }) {
    return (
        <Box className={classes.stripCell}>
            {loading ? (
                <Stack gap={8}>
                    <Skeleton h={12} radius="sm" w="50%" />
                    <Skeleton h={24} radius="sm" w="70%" />
                    <Skeleton h={10} radius="sm" w="60%" />
                </Stack>
            ) : (
                children
            )}
        </Box>
    )
}

export function WaveHomeMain() {
    const isMobile = useIsMobile()
    const navigate = useNavigate()
    const { data: now } = useGetWaveStatsNow('24h')
    const { data: day } = useGetWaveStats(1)

    const online = now?.online.now ?? null
    const typical = now?.online.typical ?? null
    const below = online !== null && typical !== null && online < typical.low
    const nodes = now?.nodes
    const working = nodes ? nodes.total - nodes.disabled : 0
    const nodesCaption = nodes
        ? [
              nodes.failing ? notResponding(nodes.failing) : '',
              nodes.maintenance
                  ? `${nodes.maintenance} ${tr('under maintenance', 'на обслуживании')}`
                  : '',
              nodes.disabled ? disabledCount(nodes.disabled) : ''
          ]
              .filter(Boolean)
              .join(' · ') || tr('all are online', 'все на связи')
        : ''

    return (
        <Stack gap="sm">
            <WaveHomeAttention />

            <HomeSection title={tr('Now', 'Сейчас')}>
                <Card className={classes.strip} p={0}>
                    <SimpleGrid cols={{ base: 2, lg: 4 }} spacing={0} verticalSpacing={0}>
                        <Cell loading={!now}>
                            <Figure
                                caption={
                                    typical
                                        ? `${below ? tr('below usual', 'ниже обычного') : tr('usually at this hour', 'обычно в это время')} ${fmt(typical.low)}–${fmt(typical.high)}`
                                        : tr(
                                              'usual — after 3 days of data',
                                              'обычное — после 3 дней замеров'
                                          )
                                }
                                label={tr('Online now', 'Онлайн сейчас')}
                                value={online === null ? '—' : fmt(online)}
                                valueColor={below ? 'yellow.4' : undefined}
                            />
                        </Cell>
                        <Cell loading={!now}>
                            <Figure
                                caption={
                                    now?.traffic.today === null
                                        ? tr('no traffic data yet', 'данных о трафике пока нет')
                                        : delta(now?.traffic.today, now?.traffic.yesterday)
                                          ? undefined
                                          : tr('since midnight', 'с полуночи')
                                }
                                label={tr('Traffic today', 'Трафик сегодня')}
                                value={
                                    now?.traffic.today === null ? '—' : volume(now?.traffic.today)
                                }
                            >
                                <Change
                                    change={delta(now?.traffic.today, now?.traffic.yesterday)}
                                    label={tr(
                                        'vs. yesterday by this time',
                                        'ко вчера к этому часу'
                                    )}
                                />
                            </Figure>
                        </Cell>
                        <Cell loading={!day}>
                            <Figure
                                caption={
                                    !day?.online.peakAt
                                        ? tr('no data yet', 'замеров пока нет')
                                        : day.online.peak
                                          ? when(Date.parse(day.online.peakAt))
                                          : tr('nobody was online', 'людей не было')
                                }
                                label={tr('Peak in 24 hours', 'Пик за сутки')}
                                value={
                                    day?.online.peak === null || !day ? '—' : fmt(day.online.peak)
                                }
                            />
                        </Cell>
                        <Cell loading={!now}>
                            <Figure
                                caption={nodesCaption}
                                label={tr('Nodes online', 'Ноды на связи')}
                                value={
                                    nodes ? `${nodes.connected} ${tr('of', 'из')} ${working}` : '—'
                                }
                                valueColor={nodes?.failing ? 'red.4' : undefined}
                            />
                        </Cell>
                    </SimpleGrid>
                </Card>
            </HomeSection>

            <HomeSection
                right={
                    <Button
                        color="gray"
                        onClick={() => navigate(ROUTES.DASHBOARD.STATS)}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('All statistics', 'Вся статистика')} ›
                    </Button>
                }
                title={tr('Online in 24 hours', 'Онлайн за сутки')}
            >
                <Card p="md">
                    {!day ? (
                        <Skeleton h={isMobile ? 200 : 240} radius="md" />
                    ) : hasOnline(day.online.series) ? (
                        <OnlineChart
                            h={isMobile ? 200 : 240}
                            previous={day.online.previous}
                            range="day"
                            series={day.online.series}
                        />
                    ) : (
                        <NoData
                            h={isMobile ? 200 : 240}
                            text={
                                day.online.series.length
                                    ? tr(
                                          'Nobody was on the nodes in 24 hours — the chart appears once people connect',
                                          'За сутки людей на нодах не было — график появится, когда кто-то подключится'
                                      )
                                    : tr(
                                          'No measurements yet — the chart appears once nodes are online',
                                          'Замеров пока нет — график появится, когда ноды выйдут на связь'
                                      )
                            }
                        />
                    )}
                </Card>
            </HomeSection>
        </Stack>
    )
}
