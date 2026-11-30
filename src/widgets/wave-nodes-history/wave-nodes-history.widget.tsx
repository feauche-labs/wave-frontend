import { LineChart } from '@mantine/charts'
import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Collapse,
    Group,
    MultiSelect,
    SegmentedControl,
    Select,
    SimpleGrid,
    Skeleton,
    Stack,
    Switch,
    Text,
    Tooltip
} from '@mantine/core'
import { DateTimePicker } from '@mantine/dates'
import { kindTitle } from '@widgets/wave-events/wave-events.texts'
import i18n from 'i18next'
import { useMemo, useState } from 'react'
import { PiCalendarDuotone } from 'react-icons/pi'
import { TbAlertCircleFilled, TbChartLine, TbCircleCheckFilled, TbDownload } from 'react-icons/tb'

import { useGetNodes } from '@shared/api/hooks'
import {
    TWaveNodesHistoryEvent,
    useGetWaveNodesHistory
} from '@shared/api/hooks/wave/wave-nodes-history.hooks'
import { TWaveIncidentKind } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { wt } from '@shared/i18n/wave-translate'

import {
    axisLabel,
    browserZone,
    buildCsv,
    downloadText,
    fromWall,
    METRICS,
    metricTitle,
    TMetricKey,
    toWall,
    zoneOptions
} from './wave-nodes-history.utils'

/**
 * Wave: «История метрик» — несколько нод и показателей за выбранный период, выгрузка в CSV
 * (перенесено из RemnaDrop, AGPL). Данные — поминутные замеры мониторинга Wave (хранятся 30 дней);
 * на графиках отмечены события мониторинга этих нод.
 */

type TPreset = '1h' | '6h' | '24h' | '7d' | '30d' | 'custom'

const PRESET_HOURS: Record<Exclude<TPreset, 'custom'>, number> = {
    '1h': 1,
    '6h': 6,
    '24h': 24,
    '7d': 168,
    '30d': 720
}
const RETENTION_DAYS = 30
const DEFAULT_NODES = 3
const MAX_NODES = 50
const MAX_MARKERS = 60
const COLORS = [
    'cyan.5',
    'violet.5',
    'orange.5',
    'teal.5',
    'red.5',
    'pink.5',
    'yellow.5',
    'blue.5',
    'lime.5',
    'grape.5'
]
const ZONE_KEY = 'wave-nodes-history-zone'

function loadZone(): string {
    try {
        return localStorage.getItem(ZONE_KEY) || browserZone()
    } catch {
        return browserZone()
    }
}

function WallField({
    label,
    onChange,
    value
}: {
    label: string
    onChange: (wall: string) => void
    value: string
}) {
    return (
        <DateTimePicker
            dropdownType="popover"
            headerControlsOrder={['previous', 'next', 'level']}
            highlightToday
            label={label}
            leftSection={<PiCalendarDuotone size="16px" />}
            locale={i18n.language}
            onChange={(next) => next && onChange(String(next))}
            popoverProps={{ withinPortal: true }}
            timePickerProps={{ withDropdown: true }}
            value={value}
            valueFormat="DD.MM.YYYY HH:mm"
            w={210}
        />
    )
}

export function WaveNodesHistoryWidget() {
    const { data: nodesData } = useGetNodes()
    const nodes = useMemo(
        () => [...(nodesData ?? [])].sort((a, b) => a.viewPosition - b.viewPosition),
        [nodesData]
    )
    const metricsList = METRICS()

    const [picked, setPicked] = useState<null | string[]>(null)
    // Пока ничего не выбирали — первые ноды списка, чтобы график был виден сразу.
    const selected = picked ?? nodes.slice(0, DEFAULT_NODES).map((node) => node.uuid)
    const [metricKeys, setMetricKeys] = useState<TMetricKey[]>(['online'])
    const [preset, setPreset] = useState<TPreset>('24h')
    const [zone, setZone] = useState(loadZone)
    const [live, setLive] = useState(false)
    const [rangeOpen, setRangeOpen] = useState(false)
    const [custom, setCustom] = useState<{ from: Date; to: Date } | null>(null)
    const [draft, setDraft] = useState({ from: '', to: '' })
    const [rangeError, setRangeError] = useState('')

    const rangeKey =
        preset === 'custom' && custom
            ? `${custom.from.toISOString()}_${custom.to.toISOString()}`
            : preset
    const { data, error, isFetching, isLoading } = useGetWaveNodesHistory({
        nodes: selected.slice(0, MAX_NODES),
        key: rangeKey,
        live: live && preset !== 'custom',
        range: () =>
            preset === 'custom' && custom
                ? custom
                : {
                      from: new Date(
                          Date.now() - PRESET_HOURS[preset as keyof typeof PRESET_HOURS] * 3_600_000
                      ),
                      to: new Date()
                  }
    })

    const nodeName = (uuid: null | string) =>
        nodes.find((node) => node.uuid === uuid)?.name ?? uuid ?? '—'
    const colorOf = (uuid: string) => COLORS[Math.max(0, selected.indexOf(uuid)) % COLORS.length]

    const changeZone = (value: null | string) => {
        if (!value) return
        setZone(value)
        try {
            localStorage.setItem(ZONE_KEY, value)
        } catch {
            // хранилище браузера выключено — пояс просто не запомнится
        }
    }

    const openRange = () => {
        const end = custom?.to ?? new Date()
        const start = custom?.from ?? new Date(end.getTime() - 86_400_000)
        setDraft({ from: toWall(start, zone), to: toWall(end, zone) })
        setRangeError('')
        setRangeOpen(true)
    }

    const applyRange = () => {
        const from = fromWall(draft.from, zone)
        const to = fromWall(draft.to, zone)
        if (!from || !to || from >= to) {
            setRangeError(wt('The start of the period must be before its end'))
            return
        }
        if (to.getTime() > Date.now() + 60_000) {
            setRangeError(wt('The end of the period cannot be in the future'))
            return
        }
        if (to.getTime() - from.getTime() > RETENTION_DAYS * 86_400_000) {
            setRangeError(
                wt('The period is too long: measurements are kept for {days} days').replace(
                    '{days}',
                    String(RETENTION_DAYS)
                )
            )
            return
        }
        setCustom({ from, to })
        setPreset('custom')
        setLive(false)
        setRangeOpen(false)
    }

    const selectPreset = (value: string) => {
        if (value === 'custom') {
            openRange()
            return
        }
        setRangeOpen(false)
        setPreset(value as TPreset)
    }

    // ——— Данные графиков ———
    const rows = useMemo(() => data?.rows ?? [], [data])
    const span = data ? Date.parse(data.to) - Date.parse(data.from) : 0
    const withDate = span > 12 * 3_600_000
    const times = useMemo(() => [...new Set(rows.map((row) => row.at))].sort(), [rows])
    const label = (iso: string) => axisLabel(iso, zone, withDate)

    const charts = metricKeys
        .map((key) => metricsList.find((metric) => metric.key === key)!)
        .filter(Boolean)
        .map((metric) => {
            const byTime = new Map<string, Record<string, null | number | string>>(
                times.map((time) => [time, { time: label(time) }])
            )
            for (const row of rows) {
                const value = metric.value(row)
                byTime.get(row.at)![row.nodeUuid] =
                    value === null ? null : Number(value.toFixed(metric.digits))
            }
            return { metric, points: [...byTime.values()] }
        })

    // События: отметка на шкале над графиками и пунктир на каждом графике.
    const first = times.length ? Date.parse(times[0]) : 0
    const last = times.length ? Date.parse(times[times.length - 1]) : 0
    const nearestLabel = (time: number) => {
        let best: null | string = null
        let distance = Infinity
        for (const candidate of times) {
            const d = Math.abs(Date.parse(candidate) - time)
            if (d < distance) {
                distance = d
                best = candidate
            }
        }
        return best ? label(best) : null
    }
    const markers = (data?.events ?? [])
        .filter((event) => event.nodeUuid && selected.includes(event.nodeUuid))
        .flatMap((event) => {
            const points: { at: number; event: TWaveNodesHistoryEvent; resolved: boolean }[] = [
                { at: Date.parse(event.openedAt), event, resolved: false }
            ]
            if (event.resolvedAt)
                points.push({ at: Date.parse(event.resolvedAt), event, resolved: true })
            return points
        })
        .filter((marker) => last > first && marker.at >= first && marker.at <= last)
        .slice(0, MAX_MARKERS)
    const referenceLines = markers
        .filter((marker) => !marker.resolved)
        .map((marker) => ({
            x: nearestLabel(marker.at) ?? '',
            color: marker.event.severity === 'crit' ? 'red.6' : 'yellow.6',
            strokeDasharray: '3 4'
        }))
        .filter((line) => line.x)

    const eventText = (marker: (typeof markers)[number]) =>
        `${toWall(marker.at, zone).slice(0, 16)} · ${nodeName(marker.event.nodeUuid)} · ${kindTitle(
            marker.event.kind as TWaveIncidentKind
        )}${marker.resolved ? ` — ${wt('resolved')}` : ''}`

    const exportCsv = () => {
        if (!rows.length) return
        const stamp = toWall(Date.now(), zone).slice(0, 16).replace(/[: ]/g, '-')
        downloadText(
            buildCsv(rows, (uuid) => nodeName(uuid), zone),
            `node-metrics-${stamp}.csv`,
            'text/csv;charset=utf-8'
        )
    }

    const seriesCount = selected.length

    return (
        <Card mb="md" p="md" radius="md" withBorder>
            <Stack gap="sm">
                <Group gap="xs" justify="space-between" wrap="wrap">
                    <Group gap="xs">
                        <TbChartLine size={20} />
                        <Text fw={700}>{wt('Metrics history')}</Text>
                        <Badge color="gray" variant="light">
                            {wt('Nodes')}: {selected.length}
                        </Badge>
                    </Group>
                    <Group gap="sm">
                        <Tooltip
                            label={wt('Reload the chart every minute (for the last hours)')}
                            withArrow
                        >
                            <div>
                                <Switch
                                    checked={live && preset !== 'custom'}
                                    disabled={preset === 'custom'}
                                    label={wt('Auto-refresh')}
                                    onChange={(event) => setLive(event.currentTarget.checked)}
                                    size="xs"
                                />
                            </div>
                        </Tooltip>
                        <Tooltip
                            label={wt('All metrics of the chosen nodes for the period, time in the chosen time zone')}
                            maw={280}
                            multiline
                            withArrow
                        >
                            <Button
                                disabled={!rows.length || isFetching}
                                leftSection={<TbDownload size={16} />}
                                onClick={exportCsv}
                                size="compact-sm"
                                variant="light"
                            >
                                CSV
                            </Button>
                        </Tooltip>
                    </Group>
                </Group>

                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
                    <Stack gap={4}>
                        <MultiSelect
                            clearable
                            comboboxProps={{ withinPortal: true }}
                            data={nodes.map((node) => ({ value: node.uuid, label: node.name }))}
                            label={wt('Nodes')}
                            maxDropdownHeight={280}
                            maxValues={MAX_NODES}
                            onChange={setPicked}
                            placeholder={selected.length ? undefined : wt('Choose nodes')}
                            searchable
                            size="sm"
                            value={selected}
                        />
                        <Group gap="xs">
                            <Button
                                onClick={() => setPicked(nodes.slice(0, MAX_NODES).map((node) => node.uuid))}
                                size="compact-xs"
                                variant="subtle"
                            >
                                {wt('Select all')}
                            </Button>
                            <Button
                                color="gray"
                                onClick={() => setPicked([])}
                                size="compact-xs"
                                variant="subtle"
                            >
                                {wt('Clear')}
                            </Button>
                        </Group>
                    </Stack>
                    <MultiSelect
                        comboboxProps={{ withinPortal: true }}
                        data={metricsList.map((metric) => ({
                            value: metric.key,
                            label: metricTitle(metric)
                        }))}
                        description={wt('Each metric is a separate chart')}
                        label={wt('Metrics')}
                        maxDropdownHeight={280}
                        onChange={(value) =>
                            setMetricKeys(value.length ? (value as TMetricKey[]) : ['online'])
                        }
                        size="sm"
                        value={metricKeys}
                    />
                </SimpleGrid>

                <Group align="center" gap="xs" justify="space-between" wrap="wrap">
                    <Box maw="100%" style={{ overflowX: 'auto' }}>
                        <SegmentedControl
                            data={[
                                { value: '1h', label: wt('1 h') },
                                { value: '6h', label: wt('6 h') },
                                { value: '24h', label: wt('24 h') },
                                { value: '7d', label: wt('7 d') },
                                { value: '30d', label: wt('30 d') },
                                { value: 'custom', label: wt('Custom') }
                            ]}
                            onChange={selectPreset}
                            size="xs"
                            value={rangeOpen ? 'custom' : preset}
                        />
                    </Box>
                    <Select
                        aria-label={wt('Time zone')}
                        comboboxProps={{ withinPortal: true }}
                        data={zoneOptions()}
                        leftSection={<PiCalendarDuotone size="16px" />}
                        onChange={changeZone}
                        searchable
                        size="xs"
                        title={wt('Time zone of the chart and the CSV file')}
                        value={zone}
                        w={260}
                    />
                </Group>

                <Collapse expanded={rangeOpen}>
                    <Group align="flex-end" gap="sm" wrap="wrap">
                        <WallField
                            label={wt('From')}
                            onChange={(from) => setDraft((value) => ({ ...value, from }))}
                            value={draft.from}
                        />
                        <WallField
                            label={wt('To')}
                            onChange={(to) => setDraft((value) => ({ ...value, to }))}
                            value={draft.to}
                        />
                        <Button
                            color="gray"
                            onClick={() => setRangeOpen(false)}
                            size="sm"
                            variant="subtle"
                        >
                            {wt('Cancel')}
                        </Button>
                        <Button onClick={applyRange} size="sm">
                            {wt('Apply')}
                        </Button>
                    </Group>
                    {rangeError && (
                        <Text c="red" mt={6} size="xs">
                            {rangeError}
                        </Text>
                    )}
                    <Text c="dimmed" mt={6} size="xs">
                        {wt('Time is in the chosen time zone')}: {zone}
                    </Text>
                </Collapse>

                {error && (
                    <Alert color="red" variant="light">
                        {wt('Could not load the history')}: {wt(error.message)}
                    </Alert>
                )}

                {data && (
                    <Text c="dimmed" size="xs">
                        {wt('Step')}: {Math.round(data.bucketSeconds / 60)} {wt('min')} ·{' '}
                        {wt('Kept for')} {data.retentionDays} {wt('days')} · {wt('Time')}: {zone}
                    </Text>
                )}

                {!selected.length ? (
                    <Text c="dimmed" py="xl" ta="center">
                        {wt('Choose one or more nodes')}
                    </Text>
                ) : isLoading ? (
                    <Skeleton h={300} radius="md" />
                ) : !rows.length ? (
                    <Text c="dimmed" py="xl" ta="center">
                        {wt('No measurements for this period yet')}
                    </Text>
                ) : (
                    <Stack gap="lg" style={{ opacity: isFetching ? 0.7 : 1 }}>
                        {markers.length > 0 && (
                            <Stack gap={4}>
                                <Group gap="xs" justify="space-between">
                                    <Text c="dimmed" size="xs">
                                        {wt('Node events on the timeline — hover for details')}
                                    </Text>
                                    <Badge variant="light">
                                        {wt('Events')}: {markers.filter((m) => !m.resolved).length}
                                    </Badge>
                                </Group>
                                <Box
                                    aria-label={wt('Node events on the timeline')}
                                    h={30}
                                    ml={60}
                                    mr={20}
                                    pos="relative"
                                    role="group"
                                    style={{
                                        borderBottom: '1px solid var(--mantine-color-default-border)'
                                    }}
                                >
                                    {markers.map((marker) => (
                                        <Tooltip
                                            key={`${marker.event.uuid}-${marker.resolved}`}
                                            label={eventText(marker)}
                                            maw={300}
                                            multiline
                                            withArrow
                                        >
                                            <Box
                                                aria-label={eventText(marker)}
                                                pos="absolute"
                                                style={{
                                                    left: `${((marker.at - first) / (last - first)) * 100}%`,
                                                    top: 4,
                                                    transform: 'translateX(-50%)',
                                                    lineHeight: 0
                                                }}
                                                tabIndex={0}
                                            >
                                                {marker.resolved ? (
                                                    <TbCircleCheckFilled
                                                        color="var(--mantine-color-teal-6)"
                                                        size={18}
                                                    />
                                                ) : (
                                                    <TbAlertCircleFilled
                                                        color={
                                                            marker.event.severity === 'crit'
                                                                ? 'var(--mantine-color-red-6)'
                                                                : 'var(--mantine-color-yellow-6)'
                                                        }
                                                        size={18}
                                                    />
                                                )}
                                            </Box>
                                        </Tooltip>
                                    ))}
                                </Box>
                            </Stack>
                        )}

                        {charts.map(({ metric, points }) => (
                            <Stack gap={6} key={metric.key}>
                                <Text fw={600} size="sm">
                                    {metricTitle(metric)}
                                </Text>
                                <LineChart
                                    connectNulls={false}
                                    curveType="linear"
                                    data={points}
                                    dataKey="time"
                                    gridAxis="y"
                                    h={charts.length > 1 ? 240 : 340}
                                    referenceLines={referenceLines}
                                    series={selected.map((uuid) => ({
                                        name: uuid,
                                        label: nodeName(uuid),
                                        color: colorOf(uuid)
                                    }))}
                                    strokeWidth={2}
                                    tickLine="none"
                                    tooltipProps={{
                                        wrapperStyle: { zIndex: 5 },
                                        contentStyle: { maxHeight: 320, overflowY: 'auto' }
                                    }}
                                    valueFormatter={(value) =>
                                        `${Number(value).toLocaleString(i18n.language, {
                                            maximumFractionDigits: metric.digits
                                        })}${metric.unit ? ` ${metric.unit}` : ''}`
                                    }
                                    withDots={false}
                                    withLegend={seriesCount > 1 && seriesCount <= 12}
                                    xAxisProps={{ minTickGap: 48, interval: 'preserveStartEnd' }}
                                    yAxisProps={{ width: 56, allowDecimals: metric.digits > 0 }}
                                />
                            </Stack>
                        ))}

                        {markers.length > 0 && (
                            <Group gap="xs">
                                <Badge
                                    color="red"
                                    leftSection={<TbAlertCircleFilled size={12} />}
                                    variant="light"
                                >
                                    {wt('Failure')}
                                </Badge>
                                <Badge
                                    color="yellow"
                                    leftSection={<TbAlertCircleFilled size={12} />}
                                    variant="light"
                                >
                                    {wt('Warning')}
                                </Badge>
                                <Badge
                                    color="teal"
                                    leftSection={<TbCircleCheckFilled size={12} />}
                                    variant="light"
                                >
                                    {wt('Resolved')}
                                </Badge>
                            </Group>
                        )}
                    </Stack>
                )}
            </Stack>
        </Card>
    )
}
