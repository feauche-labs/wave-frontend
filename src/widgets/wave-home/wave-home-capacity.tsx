import { AreaChart } from '@mantine/charts'
import {
    Badge,
    Box,
    Button,
    Card,
    Group,
    NumberInput,
    Popover,
    SimpleGrid,
    Skeleton,
    Stack,
    Text
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { nodesCount, plural, tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'

import { showModal } from '@shared/_modals/show-modal'
import { useGetNodes } from '@shared/api/hooks'
import { waveNodeMonitoring } from '@shared/api/hooks/wave/wave-node-monitoring.hooks'
import {
    TWaveCapacity,
    TWaveCapacityResource,
    TWaveCapacityRow,
    useGetWaveCapacity,
    useGetWaveStats,
    WAVE_CAPACITY_KEY
} from '@shared/api/hooks/wave/wave-stats.hooks'
import { queryClient } from '@shared/api/query-client'
import { useIsMobile } from '@shared/hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

import {
    Appear,
    CapacityBar,
    Figure,
    fmt,
    HomeSection,
    LoadBar,
    nodeColor,
    NoData,
    roomColor,
    StateDot,
    timeAxis
} from './wave-home-parts'
import classes from './wave-home.module.css'

/**
 * Wave: «Ёмкость» — сколько ещё людей потянут ноды: сверху запас всего парка, ниже карточка на каждую ноду
 * (запас, во что упрётся, загрузка в пик), внизу — кто сколько людей тянет за сутки. Считается по замерам 14 дней.
 */

const RESOURCES: TWaveCapacityResource[] = ['cpu', 'ram', 'channel']
const RESOURCE_TITLE = (resource: TWaveCapacityResource) =>
    resource === 'cpu'
        ? tr('Processor', 'Процессор')
        : resource === 'ram'
          ? tr('Memory', 'Память')
          : tr('Channel', 'Канал')
const RESOURCE_WORD = (resource: TWaveCapacityResource) =>
    resource === 'cpu'
        ? tr('processor', 'процессор')
        : resource === 'ram'
          ? tr('memory', 'память')
          : tr('channel', 'канал')

interface ILive {
    connected: boolean
    online: number
}

/** «Указать канал» — ширина канала сервера; без неё запас по каналу не считается. */
function ChannelButton({ row }: { row: TWaveCapacityRow }) {
    const [opened, setOpened] = useState(false)
    const [value, setValue] = useState<number | string>(row.channelMbps ?? '')
    const [busy, setBusy] = useState(false)
    const save = async () => {
        setBusy(true)
        try {
            await waveNodeMonitoring.saveOverrides(row.uuid, {
                channelMbps: value === '' ? null : Number(value)
            })
            await queryClient.invalidateQueries({ queryKey: WAVE_CAPACITY_KEY })
            notifications.show({
                color: 'teal',
                title: row.name,
                message: tr('Channel saved', 'Канал сохранён')
            })
            setOpened(false)
        } finally {
            setBusy(false)
        }
    }
    return (
        <Popover
            onChange={setOpened}
            opened={opened}
            position="bottom-end"
            shadow="md"
            width={260}
            withArrow
        >
            <Popover.Target>
                <Button
                    color="gray"
                    onClick={(event) => {
                        event.stopPropagation()
                        setOpened((v) => !v)
                    }}
                    size="compact-xs"
                    variant="light"
                >
                    {row.channelMbps
                        ? `${num(row.channelMbps)} ${tr('Mbit/s', 'Мбит/с')}`
                        : tr('Set channel', 'Указать канал')}
                </Button>
            </Popover.Target>
            <Popover.Dropdown onClick={(event) => event.stopPropagation()}>
                <Stack gap="xs">
                    <NumberInput
                        allowDecimal={false}
                        allowNegative={false}
                        autoFocus
                        description={tr(
                            'Width of the server channel from the hoster tariff',
                            'Ширина канала сервера — из тарифа хостера'
                        )}
                        hideControls
                        label={`${row.name}, ${tr('Mbit/s', 'Мбит/с')}`}
                        max={1_000_000}
                        min={1}
                        onChange={setValue}
                        placeholder="1000"
                        thousandSeparator=" "
                        value={value}
                    />
                    <Button color="teal" loading={busy} onClick={save} size="xs" variant="soft">
                        {tr('Save', 'Сохранить')}
                    </Button>
                </Stack>
            </Popover.Dropdown>
        </Popover>
    )
}

function skippedText(row: TWaveCapacityRow) {
    if (row.skipped === 'disabled')
        return {
            badge: tr('disabled', 'выключена'),
            text: tr('The node is disabled', 'Нода выключена')
        }
    if (row.skipped === 'idle')
        return {
            badge: tr('few people', 'мало людей'),
            text: tr(
                'Peak is below 30 people — the load is too small to measure',
                'Пик меньше 30 человек — нагрузку не измерить'
            )
        }
    return {
        badge: tr('collecting', 'собираем замеры'),
        text: tr(
            `Few measurements in busy hours yet (${row.days} d.)`,
            `Замеров в загруженные часы пока мало (${row.days} дн.)`
        )
    }
}

function CapacityTile({
    color,
    limits,
    live,
    row
}: {
    color: string
    limits: TWaveCapacity['limits']
    live: ILive | undefined
    row: TWaveCapacityRow
}) {
    const down = !!live && !live.connected && row.skipped !== 'disabled'
    const counted = row.skipped === null && row.extra !== null && row.peakOnline !== null
    const limit = counted ? (row.peakOnline ?? 0) + (row.extra ?? 0) : null
    const tone = counted && limit ? roomColor(row.extra ?? 0, limit) : 'gray'
    const skipped = row.skipped ? skippedText(row) : null
    const open = () => showModal('nodes_editNodeModal', { nodeUuid: row.uuid })

    // Не кнопка: внутри есть своя кнопка «Указать канал».
    return (
        <Box
            className={classes.nodeTile}
            data-down={down || undefined}
            data-muted={row.skipped === 'disabled' || undefined}
            onClick={open}
            onKeyDown={(event) => {
                if (event.key === 'Enter' && event.target === event.currentTarget) open()
            }}
            role="button"
            tabIndex={0}
        >
            <Group gap={8} justify="space-between" wrap="nowrap">
                <Group gap={8} miw={0} wrap="nowrap">
                    <StateDot color={down ? 'red' : color} live={down} />
                    <CountryFlag countryCode={row.countryCode} />
                    <Text c="white" fw={600} fz={15} truncate="end">
                        {row.name}
                    </Text>
                </Group>
                <Badge
                    color={down ? 'red' : skipped ? 'gray' : tone}
                    radius="sm"
                    style={{ flexShrink: 0, textTransform: 'none' }}
                    variant="light"
                >
                    {down
                        ? tr('not responding', 'не отвечает')
                        : skipped
                          ? skipped.badge
                          : `${tr('room', 'ещё')} ~${fmt(row.extra ?? 0)}${row.preliminary ? ' ≈' : ''}`}
                </Badge>
            </Group>

            <Group gap={6} mt={-6} wrap="wrap">
                <Text c="dimmed" fz={12.5}>
                    {row.cores
                        ? plural(row.cores, ['core', 'cores'], ['ядро', 'ядра', 'ядер'])
                        : tr('cores unknown', 'ядра неизвестны')}{' '}
                    · {tr('channel', 'канал')}
                </Text>
                <ChannelButton row={row} />
                {limit !== null && (
                    <Text c="dimmed" fz={12.5}>
                        · {tr('limit', 'предел')} ~{fmt(limit)}
                    </Text>
                )}
            </Group>

            {counted && limit ? (
                <Stack gap={6}>
                    <CapacityBar
                        color={down ? 'gray' : tone}
                        now={live && live.connected ? live.online / limit : null}
                        peak={(row.peakOnline ?? 0) / limit}
                    />
                    <Group gap={6} justify="space-between" wrap="nowrap">
                        <Text c="dimmed" fz={12}>
                            {live?.connected ? `${tr('now', 'сейчас')} ${fmt(live.online)} · ` : ''}
                            {tr('peak', 'пик')} {fmt(row.peakOnline ?? 0)}
                        </Text>
                        {row.bottleneck && (
                            <Text c="dimmed" fz={12} style={{ flexShrink: 0 }}>
                                {tr('will hit the', 'упрётся в')}{' '}
                                <Text c={`${tone}.4`} component="span" fw={600} fz={12}>
                                    {RESOURCE_WORD(row.bottleneck)}
                                </Text>
                            </Text>
                        )}
                    </Group>
                </Stack>
            ) : (
                skipped && (
                    <Text c="dimmed" fz={12.5}>
                        {skipped.text}
                    </Text>
                )
            )}

            {counted && (
                <Box className={classes.tileFoot}>
                    <Text c="dimmed" fz={11.5} mb={6}>
                        {tr('Load at peak', 'Загрузка в пик')}
                    </Text>
                    <Stack gap={6}>
                        {RESOURCES.map((resource) => (
                            <Group gap={10} key={resource} wrap="nowrap">
                                <Text
                                    c={resource === row.bottleneck ? 'white' : 'dimmed'}
                                    fw={resource === row.bottleneck ? 600 : 400}
                                    fz={12}
                                    w={74}
                                >
                                    {RESOURCE_TITLE(resource)}
                                </Text>
                                <Box style={{ flex: 1 }}>
                                    {resource === 'channel' && row.channel === null ? (
                                        <Text c="dimmed" fz={12}>
                                            {tr(
                                                'set the channel width to count it',
                                                'укажите канал — тогда посчитаем'
                                            )}
                                        </Text>
                                    ) : (
                                        <LoadBar
                                            accent={resource === row.bottleneck}
                                            limit={limits[resource]}
                                            value={row[resource]}
                                        />
                                    )}
                                </Box>
                            </Group>
                        ))}
                    </Stack>
                    {row.preliminary && (
                        <Text c="yellow.4" fz={11.5} mt={8}>
                            ≈{' '}
                            {tr(
                                'Preliminary: no channel width or less than 3 days of data',
                                'Предварительно: не указан канал или замеров меньше 3 дней'
                            )}
                        </Text>
                    )}
                </Box>
            )}

            {down && (
                <Text c="red.3" fz={12.5} lh={1.45}>
                    {tr(
                        'The node is not responding — its room is not counted now.',
                        'Нода не отвечает — её запас сейчас не учитывается.'
                    )}
                </Text>
            )}
        </Box>
    )
}

export function WaveHomeCapacity() {
    const isMobile = useIsMobile()
    const { data } = useGetWaveCapacity()
    const { data: nodes } = useGetNodes()
    const { data: day } = useGetWaveStats(1)

    if (!data)
        return (
            <Stack gap="sm">
                <Skeleton h={150} radius="md" />
                <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="xs">
                    <Skeleton h={260} radius="md" />
                    <Skeleton h={260} radius="md" />
                    <Skeleton h={260} radius="md" />
                </SimpleGrid>
            </Stack>
        )

    const live = new Map<string, ILive>(
        (nodes ?? []).map((node) => [
            node.uuid,
            { connected: node.isConnected, online: node.usersOnline ?? 0 }
        ])
    )
    const colors = new Map(data.rows.map((row, index) => [row.uuid, nodeColor(index)]))
    const counted = data.rows.filter(
        (row) =>
            row.skipped === null &&
            row.extra !== null &&
            row.peakOnline !== null &&
            live.get(row.uuid)?.connected !== false
    )
    const limit = counted.reduce((sum, row) => sum + (row.peakOnline ?? 0) + (row.extra ?? 0), 0)
    const room = counted.reduce((sum, row) => sum + (row.extra ?? 0), 0)
    const peak = counted.reduce((sum, row) => sum + (row.peakOnline ?? 0), 0)
    const onlineNow = counted.reduce((sum, row) => sum + (live.get(row.uuid)?.online ?? 0), 0)
    const tightest = [...counted].sort(
        (a, b) =>
            (a.extra ?? 0) / ((a.peakOnline ?? 0) + (a.extra ?? 0) || 1) -
            (b.extra ?? 0) / ((b.peakOnline ?? 0) + (b.extra ?? 0) || 1)
    )[0]
    const down = data.rows.filter(
        (row) => row.skipped !== 'disabled' && live.get(row.uuid)?.connected === false
    )
    const notCounted =
        data.rows.length -
        data.rows.filter((row) => row.skipped === null && row.extra !== null).length

    const series = day?.online.series ?? []
    const times = series.map((point) => Date.parse(point.t))
    const axis = timeAxis(times, 'day')
    const byNode = new Map((day?.online.byNode ?? []).map((line) => [line.uuid, line.values]))
    const stackedNodes = data.rows.filter((row) => byNode.get(row.uuid)?.some((value) => value))
    const stacked = series.map((_, i) => ({
        time: axis.labels[i],
        ...Object.fromEntries(
            stackedNodes.map((row) => [row.uuid, byNode.get(row.uuid)?.[i] ?? null])
        )
    }))

    return (
        <Stack gap="sm">
            <Card className={classes.hero} p={0}>
                <Box className={classes.heroGrid}>
                    <Stack gap={10} justify="center" p={isMobile ? 'md' : 22}>
                        <Text c="dimmed" fw={500} fz={13}>
                            {tr('The fleet can take at peak', 'Ноды на связи потянут в пик ещё')}
                        </Text>
                        {counted.length ? (
                            <>
                                <Group align="baseline" gap={10} wrap="wrap">
                                    <Text
                                        c={`${roomColor(room, limit)}.4`}
                                        className={classes.heroValue}
                                    >
                                        ~{fmt(room)}
                                    </Text>
                                    <Text c="dimmed" fz={14}>
                                        {tr('people', 'человек')} · {tr('limit', 'предел')} ~
                                        {fmt(limit)}
                                    </Text>
                                </Group>
                                <CapacityBar
                                    color="cyan"
                                    now={limit ? onlineNow / limit : null}
                                    peak={limit ? peak / limit : null}
                                    thick
                                />
                                <Group gap="md" wrap="wrap">
                                    <Text c="gray.3" fz={12.5}>
                                        <span
                                            className={classes.legendDot}
                                            style={{ background: 'var(--mantine-color-cyan-5)' }}
                                        />
                                        {tr('now', 'сейчас')} {fmt(onlineNow)} ·{' '}
                                        {Math.round((onlineNow / limit) * 100)}&nbsp;%
                                    </Text>
                                    <Text c="gray.3" fz={12.5}>
                                        <span
                                            className={classes.legendDot}
                                            style={{
                                                background:
                                                    'color-mix(in srgb, var(--mantine-color-cyan-5) 35%, transparent)'
                                            }}
                                        />
                                        {tr('peak', 'в пик')} {fmt(peak)} ·{' '}
                                        {Math.round((peak / limit) * 100)}&nbsp;%
                                    </Text>
                                </Group>
                            </>
                        ) : (
                            <Text c="gray.3" fz={14} lh={1.5} maw={520}>
                                {tr(
                                    'Not calculated yet: a node needs at least 3 hours of measurements in busy hours with 30+ people.',
                                    'Пока не посчитано: ноде нужно хотя бы 3 часа замеров в загруженные часы, когда на ней 30 человек и больше.'
                                )}
                            </Text>
                        )}
                    </Stack>
                    <Box className={classes.heroSide}>
                        {tightest && (
                            <Box className={classes.stripCell} py={14}>
                                <Figure
                                    caption={`${tr('room', 'ещё')} ~${fmt(tightest.extra ?? 0)}${tightest.bottleneck ? ` · ${tr('will hit the', 'упрётся в')} ${RESOURCE_WORD(tightest.bottleneck)}` : ''}`}
                                    label={tr('Closest to the limit', 'Ближе всех к пределу')}
                                    value={tightest.name}
                                    valueColor={`${roomColor(tightest.extra ?? 0, (tightest.peakOnline ?? 0) + (tightest.extra ?? 0))}.4`}
                                />
                            </Box>
                        )}
                        <Box className={classes.stripCell} py={14}>
                            <Figure
                                caption={
                                    notCounted
                                        ? tr(
                                              'the rest: little load, few measurements or disabled',
                                              'остальные — мало людей, мало замеров или выключены'
                                          )
                                        : tr('all nodes', 'все ноды')
                                }
                                label={tr('Calculated', 'Посчитано')}
                                value={`${data.rows.length - notCounted} ${tr('of', 'из')} ${nodesCount(data.rows.length)}`}
                            />
                        </Box>
                        {down.length > 0 && (
                            <Box className={classes.stripCell} py={14}>
                                <Figure
                                    caption={down.map((row) => row.name).join(', ')}
                                    label={tr(
                                        'Not responding — their room is not counted',
                                        'Не отвечают — их запас не учитывается'
                                    )}
                                    value={nodesCount(down.length)}
                                    valueColor="red.4"
                                />
                            </Box>
                        )}
                    </Box>
                </Box>
            </Card>

            <HomeSection
                right={
                    <Text c="dimmed" fz={12}>
                        {tr(
                            `Limit: processor ${data.limits.cpu} %, memory ${data.limits.ram} %, channel ${data.limits.channel} %`,
                            `Предел: процессор ${data.limits.cpu} %, память ${data.limits.ram} %, канал ${data.limits.channel} %`
                        )}
                    </Text>
                }
                title={tr('Nodes', 'Ноды')}
            >
                <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="xs">
                    {data.rows.map((row, index) => (
                        <Appear index={index} key={row.uuid}>
                            <CapacityTile
                                color={colors.get(row.uuid) ?? 'gray'}
                                limits={data.limits}
                                live={live.get(row.uuid)}
                                row={row}
                            />
                        </Appear>
                    ))}
                </SimpleGrid>
            </HomeSection>

            <HomeSection
                title={tr('Who carries how many people, 24 h', 'Кто сколько людей тянет за сутки')}
            >
                <Card p="md">
                    {stackedNodes.length ? (
                        <AreaChart
                            curveType="monotone"
                            data={stacked}
                            dataKey="time"
                            fillOpacity={0.45}
                            gridAxis="y"
                            h={isMobile ? 220 : 260}
                            series={stackedNodes.map((row) => ({
                                name: row.uuid,
                                label: row.name,
                                color: `${colors.get(row.uuid)}.6`
                            }))}
                            strokeWidth={1.2}
                            tickLine="none"
                            type="stacked"
                            valueFormatter={fmt}
                            withDots={false}
                            withGradient={false}
                            withLegend
                            xAxisProps={axis.xAxisProps}
                            yAxisProps={{ width: 44, allowDecimals: false }}
                        />
                    ) : (
                        <NoData
                            h={isMobile ? 200 : 240}
                            text={tr(
                                'No people on the nodes in the last 24 hours',
                                'За сутки на нодах не было людей — делить нечего'
                            )}
                        />
                    )}
                </Card>
            </HomeSection>

            <Text c="dimmed" fz={12} lh={1.5}>
                {tr(
                    `How it works: over the last ${data.days} days the panel looks at how processor, memory and channel load grow with online in busy hours and finds the online at which the first of them reaches its limit. A node with a peak below 30 people is not calculated. «≈» — the channel width is not set or there are less than 3 days of data.`,
                    `Как считается: по замерам ${data.days} дней панель смотрит, как растёт загрузка процессора, памяти и канала с онлайном в загруженные часы, и находит онлайн, при котором первый из них дойдёт до предела. Ноду с пиком меньше 30 человек не считаем. «≈» — не указан канал или замеров меньше 3 дней.`
                )}
            </Text>
        </Stack>
    )
}
