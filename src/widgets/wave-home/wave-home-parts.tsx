import { AreaChart } from '@mantine/charts'
import { Box, Group, Stack, Text, Title, Tooltip } from '@mantine/core'
import homeClasses from '@pages/dashboard/home/components/home.module.css'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { CSSProperties, ReactNode } from 'react'
import { PiTrendDown, PiTrendUp } from 'react-icons/pi'

import classes from './wave-home.module.css'

/**
 * Wave: части главной, «Статистики» и «Ёмкости» — разделы и числа в стиле главной Ремны, график онлайна
 * со сравнением, полоски загрузки и запаса, тепловая карта, подписи времени.
 */

/** Мбит/с из байт в секунду; от 1000 — Гбит/с. */
export function speed(bytesPerSec: null | number | undefined): string {
    if (bytesPerSec === null || bytesPerSec === undefined) return '—'
    const mbit = (bytesPerSec * 8) / 1e6
    return mbit >= 1000
        ? `${num(mbit / 1000, 2)} ${tr('Gbit/s', 'Гбит/с')}`
        : `${num(mbit, mbit < 10 ? 1 : 0)} ${tr('Mbit/s', 'Мбит/с')}`
}

/** Объём: ГБ или ТБ. */
export function volume(bytes: null | number | undefined): string {
    if (bytes === null || bytes === undefined) return '—'
    const gb = bytes / 1024 ** 3
    if (gb >= 1024) return `${num(gb / 1024, 2)} ${tr('TB', 'ТБ')}`
    if (gb >= 1) return `${num(gb, gb < 10 ? 1 : 0)} ${tr('GB', 'ГБ')}`
    return `${num(bytes / 1024 ** 2, 0)} ${tr('MB', 'МБ')}`
}

/** «25 окт., 20:48». */
export const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    })

export const fmt = (value: number) => Math.round(value).toLocaleString(tr('en-US', 'ru-RU'))

const NODE_COLORS = [
    'cyan',
    'violet',
    'teal',
    'blue',
    'orange',
    'pink',
    'lime',
    'indigo',
    'grape',
    'yellow',
    'green',
    'red'
]
/** Цвет ноды на графиках — по её месту в списке нод. */
export const nodeColor = (index: number) => NODE_COLORS[index % NODE_COLORS.length]

/** «+12 %», «−3 %» — изменение к прошлому сроку; пробел неразрывный, чтобы «%» не уезжал на строку ниже. */
export function delta(current: null | number | undefined, previous: null | number | undefined) {
    if (current === null || current === undefined || !previous) return null
    const value = Math.round(((current - previous) / previous) * 100)
    return { value, text: `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)} %` }
}

export const percent = (value: number, digits = 2) => `${value.toFixed(digits).replace('.', ',')} %`

const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (t: number) => {
    const date = new Date(t)
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}
export const weekdayShort = (t: number) =>
    new Date(t)
        .toLocaleDateString(tr('en-GB', 'ru-RU'), { weekday: 'short' })
        .replace('.', '')
        .toLowerCase()
export const dateShort = (t: number) =>
    new Date(t).toLocaleDateString(tr('en-GB', 'ru-RU'), { day: '2-digit', month: '2-digit' })

const DAY_MS = 86_400_000

/** «сегодня в 21:00», «вчера в 21:00», «сб в 21:00», «28.10 в 21:00». */
export function when(t: number, now = Date.now()) {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    const at = tr('at', 'в')
    if (t >= start.getTime()) return `${tr('today', 'сегодня')} ${at} ${clock(t)}`
    if (t >= start.getTime() - DAY_MS) return `${tr('yesterday', 'вчера')} ${at} ${clock(t)}`
    if (t >= start.getTime() - 6 * DAY_MS) return `${weekdayShort(t)} ${at} ${clock(t)}`
    return `${dateShort(t)} ${at} ${clock(t)}`
}

/** Раздел как на главной Ремны: заголовок слева, справа — переключатель или пояснение. */
export function HomeSection({
    children,
    fill,
    right,
    title
}: {
    children: ReactNode
    /** Растянуть на высоту соседа в сетке: рамка внутри займёт остаток. */
    fill?: boolean
    right?: ReactNode
    title: string
}) {
    return (
        <div
            className={homeClasses.section}
            data-fill={fill || undefined}
            style={fill ? FILL : undefined}
        >
            <Group align="center" justify="space-between" m="xs" ml={0} wrap="wrap">
                <Title className={homeClasses.title} order={4}>
                    {title}
                </Title>
                {right}
            </Group>
            {fill ? <Box style={FILL_BODY}>{children}</Box> : children}
        </div>
    )
}

const FILL: CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%' }
const FILL_BODY: CSSProperties = { display: 'flex', flex: 1, flexDirection: 'column' }

/** Появление карточек по очереди — как на главной Ремны. */
export function Appear({ children, index }: { children: ReactNode; index: number }) {
    return (
        <Box
            className={homeClasses.card}
            h="100%"
            style={{ '--card-index': index } as CSSProperties}
        >
            {children}
        </Box>
    )
}

/** Изменение к прошлому сроку строкой: стрелка и проценты. */
export function Change({
    change,
    label
}: {
    change: null | { text: string; value: number }
    label: string
}) {
    if (!change) return null
    return (
        <Group gap={4} wrap="nowrap">
            {change.value >= 0 ? (
                <PiTrendUp
                    color="var(--mantine-color-teal-6)"
                    size={14}
                    style={{ flexShrink: 0 }}
                />
            ) : (
                <PiTrendDown
                    color="var(--mantine-color-red-6)"
                    size={14}
                    style={{ flexShrink: 0 }}
                />
            )}
            <Text
                c={change.value >= 0 ? 'teal.6' : 'red.6'}
                fw={600}
                size="xs"
                style={{ flexShrink: 0 }}
            >
                {change.text}
            </Text>
            {label && (
                <Text c="dimmed" size="xs" truncate="end">
                    {label}
                </Text>
            )}
        </Group>
    )
}

/** Крупное число с подписью сверху и пояснением снизу — для полос итогов. */
export function Figure({
    caption,
    children,
    label,
    value,
    valueColor
}: {
    caption?: ReactNode
    children?: ReactNode
    label: string
    value: string
    valueColor?: string
}) {
    return (
        <Stack gap={2} miw={0}>
            <Text c="dimmed" fw={500} fz={13} truncate="end">
                {label}
            </Text>
            <Text c={valueColor ?? 'white'} className={classes.figure}>
                {value}
            </Text>
            {caption && (
                <Text c="dimmed" fz={12} truncate="end">
                    {caption}
                </Text>
            )}
            {children}
        </Stack>
    )
}

/** Точка цвета (нода, состояние); live — мягко пульсирует. */
export function StateDot({ color, live }: { color: string; live?: boolean }) {
    return (
        <span
            className={classes.dot}
            data-live={live || undefined}
            style={{ '--dot-color': `var(--mantine-color-${color}-5)` } as CSSProperties}
        />
    )
}

/** Полоска загрузки с числом справа: до 80 % предела — зелёная, ближе к пределу — жёлтая, за пределом — красная. */
export function LoadBar({
    accent,
    limit,
    value
}: {
    accent?: boolean
    limit: number
    value: null | number
}) {
    if (value === null)
        return (
            <Text c="dimmed" fz={12.5}>
                —
            </Text>
        )
    const color = value >= limit ? 'red' : value >= limit * 0.8 ? 'yellow' : 'teal'
    return (
        <Tooltip
            label={`${tr('At peak', 'В пик')} ${num(value)} % · ${tr('limit', 'предел')} ${limit} %`}
            withArrow
        >
            <Group gap={8} wrap="nowrap">
                <Box className={classes.track} style={{ flex: 1 }}>
                    <Box
                        className={classes.fill}
                        style={{
                            width: `${Math.min(100, value)}%`,
                            background: `var(--mantine-color-${color}-6)`
                        }}
                    />
                </Box>
                <Text
                    c={accent ? 'white' : 'gray.4'}
                    ff="monospace"
                    fw={accent ? 700 : 400}
                    fz={12.5}
                    ta="right"
                    w={42}
                >
                    {Math.round(value)}&nbsp;%
                </Text>
            </Group>
        </Tooltip>
    )
}

/** Запас: занято сейчас (сплошная заливка) и в пик (бледнее) — от предела. */
export function CapacityBar({
    color,
    now,
    peak,
    thick
}: {
    color: string
    now: null | number
    peak: null | number
    thick?: boolean
}) {
    return (
        <Box
            className={classes.capacity}
            data-thick={thick || undefined}
            style={{ '--cap-color': `var(--mantine-color-${color}-5)` } as CSSProperties}
        >
            {peak !== null && (
                <Box
                    className={classes.capacityPeak}
                    style={{ width: `${Math.min(100, peak * 100)}%` }}
                />
            )}
            {now !== null && (
                <Box
                    className={classes.capacityNow}
                    style={{ width: `${Math.min(100, now * 100)}%` }}
                />
            )}
        </Box>
    )
}

/** Цвет запаса: меньше 15 % предела — жёлтый, меньше 5 % — красный. */
export const roomColor = (extra: number, limit: number) =>
    extra < limit * 0.05 ? 'red' : extra < limit * 0.15 ? 'yellow' : 'teal'

/** Пусто: данных ещё нет — спокойная рамка с пояснением. */
export function NoData({ h = 200, text }: { h?: number; text?: string }) {
    return (
        <Box className={classes.empty} h={h}>
            <Text c="dimmed" fz={13} maw={420} px="md" ta="center">
                {text ?? tr('No data yet', 'Данных пока нет')}
            </Text>
        </Box>
    )
}

export type TRange = 'day' | 'month' | 'week'

/** Был ли за срок хоть кто-то онлайн — иначе вместо плоской линии на нуле пишем словами. */
export const hasOnline = (series: { v: null | number }[]) =>
    series.some((point) => (point.v ?? 0) > 0)

const pointLabel = (t: number, range: TRange) =>
    range === 'day'
        ? clock(t)
        : range === 'week'
          ? `${weekdayShort(t)}, ${clock(t)}`
          : `${dateShort(t)}, ${clock(t)}`

/** Ровные отметки оси: каждые 3 часа, начало каждых суток, каждые 5 дней. */
function ticksOf(times: number[], range: TRange) {
    const out: number[] = []
    times.forEach((t, i) => {
        const date = new Date(t)
        const prev = i > 0 ? new Date(times[i - 1]) : null
        if (range === 'day') {
            const block = Math.floor(date.getHours() / 3)
            if (prev && Math.floor(prev.getHours() / 3) !== block && date.getHours() % 3 === 0)
                out.push(i)
            return
        }
        if (!prev || prev.getDate() === date.getDate()) return
        if (range === 'week' || date.getDate() % 5 === 0) out.push(i)
    })
    return out
}

/** Ось времени: подписи точек и ровные отметки. */
export function timeAxis(times: number[], range: TRange) {
    const labels = times.map((t) => pointLabel(t, range))
    const ticks = ticksOf(times, range).map((i) => labels[i])
    return {
        labels,
        xAxisProps: {
            ticks,
            // На узком экране лишние подписи прячутся, чтобы не налезали друг на друга.
            interval: 'preserveStartEnd' as const,
            minTickGap: 14,
            tickFormatter: (value: string) => (range === 'day' ? value : value.split(',')[0])
        }
    }
}

const PREVIOUS = (range: TRange) =>
    range === 'day'
        ? tr('a day earlier', 'сутки назад')
        : range === 'week'
          ? tr('a week earlier', 'неделю назад')
          : tr('a month earlier', 'месяц назад')

/** Онлайн за срок — и пунктиром тот же срок раньше, чтобы было видно, больше людей или меньше. */
export function OnlineChart({
    h,
    previous,
    range,
    series
}: {
    h: number
    previous?: (null | number)[]
    range: TRange
    series: { t: string; v: null | number }[]
}) {
    const times = series.map((point) => Date.parse(point.t))
    const axis = timeAxis(times, range)
    const withPrevious = !!previous && previous.some((value) => value !== null)
    const data = series.map((point, i) => ({
        time: axis.labels[i],
        online: point.v,
        before: withPrevious ? (previous?.[i] ?? null) : null
    }))
    return (
        <AreaChart
            areaProps={(item) => (item.name === 'before' ? { fill: 'none' } : {})}
            curveType="monotone"
            data={data}
            dataKey="time"
            fillOpacity={0.32}
            gridAxis="y"
            h={h}
            series={[
                { name: 'online', label: tr('Online', 'Онлайн'), color: 'cyan.5' },
                ...(withPrevious
                    ? [
                          {
                              name: 'before',
                              label: PREVIOUS(range),
                              color: 'gray.6',
                              strokeDasharray: '4 4'
                          }
                      ]
                    : [])
            ]}
            strokeWidth={2}
            tickLine="none"
            valueFormatter={fmt}
            withDots={false}
            withLegend={withPrevious}
            xAxisProps={axis.xAxisProps}
            yAxisProps={{ width: 44, allowDecimals: false }}
        />
    )
}

const WEEKDAYS = () => tr('Mo Tu We Th Fr Sa Su', 'Пн Вт Ср Чт Пт Сб Вс').split(' ')
const hours = (window: { from: number; to: number }) =>
    `${pad(window.from)}:00–${pad(window.to)}:00`

/** Тепловая карта: дни недели × часы, ярче — больше людей. Под ней — когда людей больше всего и тихие часы. */
export function OnlineHeatmap({
    cells,
    days,
    peak,
    quiet
}: {
    cells: (null | number)[][]
    days: number
    peak: null | { from: number; to: number }
    quiet: null | { from: number; to: number }
}) {
    const flat = cells.flat().filter((value): value is number => value !== null)
    if (!flat.length || !flat.some((value) => value > 0))
        return (
            <NoData
                h={190}
                text={
                    flat.length
                        ? tr(
                              'Nobody was on the nodes — the map appears once people connect',
                              'Людей на нодах не было — карта появится, когда кто-то подключится'
                          )
                        : tr(
                              'Not enough data yet',
                              'Замеров пока мало — карта появится, когда наберутся сутки'
                          )
                }
            />
        )
    const max = Math.max(...flat)
    const min = Math.min(...flat)
    return (
        <Stack gap={10}>
            <Box className={classes.heat}>
                <span />
                {Array.from({ length: 24 }, (_, hour) => (
                    <Text c="dimmed" fz={10} key={hour} ta="center">
                        {hour % 3 === 0 ? pad(hour) : ''}
                    </Text>
                ))}
                {cells.map((row, day) => (
                    <Box key={day} style={{ display: 'contents' }}>
                        <Text c="dimmed" fz={11} lh="14px">
                            {WEEKDAYS()[day]}
                        </Text>
                        {row.map((value, hour) => (
                            <Tooltip
                                disabled={value === null}
                                key={hour}
                                label={`${WEEKDAYS()[day]}, ${pad(hour)}:00–${pad((hour + 1) % 24)}:00 — ${tr('online about', 'онлайн около')} ${fmt(value ?? 0)}`}
                                openDelay={120}
                                withArrow
                            >
                                <Box
                                    className={classes.heatCell}
                                    data-empty={value === null || undefined}
                                    style={
                                        value === null
                                            ? undefined
                                            : {
                                                  background: `color-mix(in srgb, var(--mantine-color-cyan-5) ${Math.round(5 + ((value - min) / Math.max(1, max - min)) ** 1.3 * 88)}%, transparent)`
                                              }
                                    }
                                />
                            </Tooltip>
                        ))}
                    </Box>
                ))}
            </Box>
            <Group gap="lg" wrap="wrap">
                {peak && (
                    <Text c="dimmed" fz={12}>
                        {tr('Busiest', 'Больше всего людей')}:{' '}
                        <Text c="white" component="span" fz={12}>
                            {hours(peak)}
                        </Text>
                    </Text>
                )}
                {quiet && (
                    <Text c="dimmed" fz={12}>
                        {tr('Quietest', 'Тише всего')}:{' '}
                        <Text c="white" component="span" fz={12}>
                            {hours(quiet)}
                        </Text>{' '}
                        — {tr('a good time for maintenance', 'удобно для обслуживания')}
                    </Text>
                )}
                <Text c="dimmed" fz={12}>
                    {tr(`average over ${days} days`, `в среднем за ${days} дн.`)}
                </Text>
            </Group>
        </Stack>
    )
}
