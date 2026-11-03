import {
    Badge,
    Box,
    Button,
    Group,
    NumberInput,
    Popover,
    SimpleGrid,
    Stack,
    Table,
    Text,
    Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { nodesCount, tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'
import { PiCpuDuotone, PiMemoryDuotone } from 'react-icons/pi'
import { TbArrowsDownUp, TbGauge, TbServer2, TbUsersPlus } from 'react-icons/tb'

import { waveNodeMonitoring } from '@shared/api/hooks/wave/wave-node-monitoring.hooks'
import {
    TWaveCapacity,
    TWaveCapacityResource,
    TWaveCapacityRow,
    useGetWaveCapacity,
    WAVE_CAPACITY_KEY
} from '@shared/api/hooks/wave/wave-stats.hooks'
import { queryClient } from '@shared/api/query-client'
import { CountryFlag } from '@shared/ui/get-country-flag'

import { ChartCard, NoData, StatTile } from './wave-home-parts'
import classes from './wave-home.module.css'

const RESOURCE = (): Record<TWaveCapacityResource, string> => ({
    cpu: tr('Processor', 'Процессор'),
    ram: tr('Memory', 'Память'),
    channel: tr('Channel', 'Канал')
})

/** Полоса загрузки в пик: до 80 % предела — зелёная, ближе к пределу — жёлтая, за пределом — красная. */
function LoadBar({ limit, value }: { limit: number; value: null | number }) {
    if (value === null)
        return (
            <Text c="dimmed" size="xs">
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
                <Box className={classes.bar} style={{ flex: 1, minWidth: 60 }}>
                    <Box
                        className={classes.barFill}
                        style={{
                            width: `${Math.min(100, (value / limit) * 100)}%`,
                            background: `var(--mantine-color-${color}-5)`
                        }}
                    />
                </Box>
                <Text ff="monospace" size="xs" w={40}>
                    {num(value)} %
                </Text>
            </Group>
        </Tooltip>
    )
}

/** «Указать канал» — ширина канала сервера, без неё запас по каналу не считается. */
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
                    onClick={() => setOpened((v) => !v)}
                    size="compact-xs"
                    variant="light"
                >
                    {row.channelMbps
                        ? `${num(row.channelMbps)} ${tr('Mbit/s', 'Мбит/с')}`
                        : tr('Set channel', 'Указать канал')}
                </Button>
            </Popover.Target>
            <Popover.Dropdown>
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

function reason(row: TWaveCapacityRow): string {
    if (row.skipped === 'disabled') return tr('Disabled', 'Выключена')
    if (row.skipped === 'idle')
        return tr('Too little load to measure', 'Мало нагрузки — не измерить')
    if (row.skipped === 'collecting')
        return tr(`Collecting data (${row.days} d.)`, `Собираем замеры (${row.days} дн.)`)
    return '—'
}

function CapacityTable({ capacity }: { capacity: TWaveCapacity }) {
    const names = RESOURCE()
    return (
        <Table.ScrollContainer minWidth={760}>
            <Table highlightOnHover verticalSpacing="xs">
                <Table.Thead>
                    <Table.Tr>
                        <Table.Th>{tr('Node', 'Нода')}</Table.Th>
                        <Table.Th ta="right">{tr('Peak online', 'Пик онлайна')}</Table.Th>
                        <Table.Th w={150}>{tr('Processor', 'Процессор')}</Table.Th>
                        <Table.Th w={150}>{tr('Memory', 'Память')}</Table.Th>
                        <Table.Th w={170}>{tr('Channel', 'Канал')}</Table.Th>
                        <Table.Th ta="right">{tr('Will hold more', 'Выдержит ещё')}</Table.Th>
                    </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                    {capacity.rows.map((row) => (
                        <Table.Tr key={row.uuid} opacity={row.skipped === 'disabled' ? 0.5 : 1}>
                            <Table.Td>
                                <Group gap={8} wrap="nowrap">
                                    <CountryFlag countryCode={row.countryCode} />
                                    <Text c="white" fw={500} size="sm" truncate="end">
                                        {row.name}
                                    </Text>
                                    {row.cores && (
                                        <Text c="dimmed" size="xs">
                                            {row.cores} {tr('cores', 'яд.')}
                                        </Text>
                                    )}
                                </Group>
                            </Table.Td>
                            <Table.Td ff="monospace" ta="right">
                                {row.peakOnline === null ? '—' : num(row.peakOnline)}
                            </Table.Td>
                            <Table.Td>
                                <LoadBar limit={capacity.limits.cpu} value={row.cpu} />
                            </Table.Td>
                            <Table.Td>
                                <LoadBar limit={capacity.limits.ram} value={row.ram} />
                            </Table.Td>
                            <Table.Td>
                                {row.channel !== null ? (
                                    <LoadBar limit={capacity.limits.channel} value={row.channel} />
                                ) : row.skipped === 'disabled' ? (
                                    <Text c="dimmed" size="xs">
                                        —
                                    </Text>
                                ) : (
                                    <ChannelButton row={row} />
                                )}
                            </Table.Td>
                            <Table.Td ta="right">
                                {row.extra !== null ? (
                                    <Group gap={6} justify="flex-end" wrap="nowrap">
                                        <Text c="teal.4" ff="monospace" fw={700} size="sm">
                                            +{num(row.extra)}
                                        </Text>
                                        {row.bottleneck && (
                                            <Badge
                                                color="gray"
                                                radius="sm"
                                                size="sm"
                                                style={{ textTransform: 'none' }}
                                                variant="light"
                                            >
                                                {names[row.bottleneck]}
                                            </Badge>
                                        )}
                                        {row.preliminary && (
                                            <Tooltip
                                                label={tr(
                                                    'Preliminary: no channel width or less than 3 days of data',
                                                    'Предварительно: не указан канал или замеров меньше 3 дней'
                                                )}
                                                withArrow
                                            >
                                                <Text c="yellow.4" size="xs">
                                                    ≈
                                                </Text>
                                            </Tooltip>
                                        )}
                                    </Group>
                                ) : (
                                    <Text c="dimmed" size="xs">
                                        {reason(row)}
                                    </Text>
                                )}
                            </Table.Td>
                        </Table.Tr>
                    ))}
                </Table.Tbody>
            </Table>
        </Table.ScrollContainer>
    )
}

/**
 * Wave: «Ёмкость» на главной (как в nodeservice) — сколько ещё пользователей выдержит каждая нода, пока процессор,
 * память или канал не дойдут до безопасного предела. Считается по замерам последних 14 дней.
 */
export function WaveHomeCapacity() {
    const { data } = useGetWaveCapacity()
    const rows = data?.rows ?? []
    const counted = rows.filter((row) => row.extra !== null)
    const total = counted.reduce((sum, row) => sum + (row.extra ?? 0), 0)
    const tally = counted.reduce<Partial<Record<TWaveCapacityResource, number>>>((acc, row) => {
        if (row.bottleneck) acc[row.bottleneck] = (acc[row.bottleneck] ?? 0) + 1
        return acc
    }, {})
    const bottleneck = (Object.entries(tally) as Array<[TWaveCapacityResource, number]>).sort(
        (a, b) => b[1] - a[1]
    )[0]
    const names = RESOURCE()
    const BottleneckIcon =
        bottleneck?.[0] === 'ram'
            ? PiMemoryDuotone
            : bottleneck?.[0] === 'channel'
              ? TbArrowsDownUp
              : PiCpuDuotone

    return (
        <Stack gap="sm">
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xs">
                <StatTile
                    color="teal"
                    hint={tr(
                        'users the fleet will hold over the peak',
                        'пользователей парк выдержит сверх пика'
                    )}
                    Icon={TbUsersPlus}
                    title={tr('Fleet total', 'Итог по парку')}
                    value={counted.length ? `+${num(total)}` : '—'}
                />
                <StatTile
                    color="cyan"
                    hint={
                        rows.length && counted.length < rows.length
                            ? tr(
                                  'the rest: little load or few measurements',
                                  'остальные — мало нагрузки или замеров'
                              )
                            : undefined
                    }
                    Icon={TbServer2}
                    title={tr('Calculated', 'Рассчитано')}
                    value={
                        rows.length
                            ? `${counted.length} ${tr('of', 'из')} ${nodesCount(rows.length)}`
                            : '—'
                    }
                />
                <StatTile
                    color="yellow"
                    hint={
                        bottleneck
                            ? tr(
                                  `ends first on ${bottleneck[1]} node(s)`,
                                  `кончается первым у ${nodesCount(bottleneck[1])}`
                              )
                            : undefined
                    }
                    Icon={BottleneckIcon}
                    title={tr('Bottleneck', 'Узкое место')}
                    value={bottleneck ? names[bottleneck[0]] : '—'}
                />
            </SimpleGrid>

            <ChartCard
                color="teal"
                Icon={TbGauge}
                subtitle={
                    data
                        ? tr(
                              `By the last ${data.days} days. Safe limits: processor ${data.limits.cpu} % (load per core), memory ${data.limits.ram} %, channel ${data.limits.channel} %.`,
                              `По замерам ${data.days} дней. Безопасные пределы: процессор ${data.limits.cpu} % (нагрузка на ядро), память ${data.limits.ram} %, канал ${data.limits.channel} %.`
                          )
                        : undefined
                }
                title={tr('Headroom by node', 'Запас по нодам')}
            >
                {data ? <CapacityTable capacity={data} /> : <NoData h={160} />}
            </ChartCard>

            <Text c="dimmed" size="xs">
                {tr(
                    'How it works: for each node the panel looks at how processor, memory and channel load grow with online in busy hours, and finds the online at which the first of them reaches its limit. A node with a peak below 30 users is not calculated — the load is too small to measure. «≈» — the channel width is not set or there are less than 3 days of data.',
                    'Как считается: для каждой ноды панель смотрит, как растёт загрузка процессора, памяти и канала с онлайном в загруженные часы, и находит онлайн, при котором первый из них дойдёт до предела. Ноду с пиком меньше 30 пользователей не считаем — нагрузку не измерить. «≈» — не указан канал или замеров меньше 3 дней.'
                )}
            </Text>
        </Stack>
    )
}
