import { BarChart } from '@mantine/charts'
import {
    Alert,
    Badge,
    Box,
    Card,
    Divider,
    Group,
    Progress,
    ScrollArea,
    SegmentedControl,
    SimpleGrid,
    Skeleton,
    Stack,
    Text,
    UnstyledButton
} from '@mantine/core'
import { TbRepeat } from 'react-icons/tb'

import {
    TWaveBillingForecast,
    TWaveBillingStatPeriod,
    useGetWaveBillingForecast,
    useGetWaveBillingStats,
    WAVE_BILLING_KINDS
} from '@shared/api/hooks/wave/wave-billing.hooks'

import classes from './wave-billing.module.css'
import {
    currencyLine,
    dueWords,
    KIND_COLOR,
    KIND_LABEL,
    money,
    monthLong,
    monthShort,
    paymentsCount,
    rub,
    shortDate,
    tr
} from './wave-billing.texts'

/** Плитка итога: подпись, сумма крупно, ниже — пунктир и пояснение. */
export function WaveBillingTile({
    foot,
    label,
    sub,
    value
}: {
    foot?: React.ReactNode
    label: string
    sub?: React.ReactNode
    value: null | string
}) {
    return (
        <Card className={classes.tile} p="md" withBorder>
            <Text c="dimmed" size="xs" truncate="end">
                {label}
            </Text>
            {value === null ? (
                <Skeleton h={58} mt={6} radius="md" />
            ) : (
                <>
                    <Text c="white" fw={700} mt={2} size="xl">
                        {value}
                    </Text>
                    {sub && (
                        <Text c="dimmed" mb="xs" size="xs" truncate="end">
                            {sub}
                        </Text>
                    )}
                    {foot && (
                        <Text className={classes.tileFoot} size="xs">
                            {foot}
                        </Text>
                    )}
                </>
            )}
        </Card>
    )
}

const weekRange = (week: TWaveBillingForecast['weeks'][number]) =>
    `${shortDate(week.from)} – ${shortDate(new Date(Date.parse(week.to) - 1).toISOString())}`

function Weeks({
    onOpen,
    weeks
}: {
    onOpen: (itemId: string) => void
    weeks: TWaveBillingForecast['weeks']
}) {
    return (
        <Card p={0} withBorder>
            <Group
                h={52}
                justify="space-between"
                px="md"
                style={{ borderBottom: '1px solid var(--mantine-color-dark-4)' }}
            >
                <Text fw={600}>{tr('Upcoming payments', 'Ближайшие оплаты')}</Text>
                <Text c="dimmed" size="xs">
                    {tr('by weeks', 'по неделям')}
                </Text>
            </Group>
            <ScrollArea.Autosize mah={560} px="md" type="auto">
                {weeks.map((week, index) => (
                    <Box
                        key={week.from}
                        py="sm"
                        style={
                            index > 0
                                ? { borderTop: '1px solid var(--mantine-color-dark-5)' }
                                : undefined
                        }
                    >
                        <Group justify="space-between" mb={4}>
                            <Text c="dimmed" size="xs">
                                {index === 0 ? `${tr('This week', 'Эта неделя')} · ` : ''}
                                {weekRange(week)}
                            </Text>
                            <Text c="white" fw={600} size="sm">
                                {week.items.length === 0
                                    ? tr('no payments', 'нет оплат')
                                    : `≈ ${rub(week.rubMinor)}`}
                            </Text>
                        </Group>
                        {week.items.map((row) => (
                            <UnstyledButton
                                className={classes.forecastRow}
                                key={`${row.itemId}:${row.date}`}
                                onClick={() => onOpen(row.itemId)}
                            >
                                <Text
                                    c={row.overdue ? 'red.4' : 'dimmed'}
                                    fw={row.overdue ? 500 : 400}
                                    size="sm"
                                >
                                    {row.overdue ? tr('now', 'сейчас') : shortDate(row.date)}
                                </Text>
                                <Group gap={6} miw={0} wrap="nowrap">
                                    <Text size="sm" truncate="end">
                                        {row.title}
                                        {row.provider && (
                                            <Text c="dimmed" component="span" size="sm">
                                                {' '}
                                                · {row.provider}
                                            </Text>
                                        )}
                                    </Text>
                                    {row.auto && (
                                        <Badge
                                            color="teal"
                                            leftSection={<TbRepeat size={10} />}
                                            radius="sm"
                                            size="xs"
                                            variant="light"
                                        >
                                            {tr('auto', 'сама')}
                                        </Badge>
                                    )}
                                </Group>
                                <Box ta="right">
                                    <Text fw={600} size="sm">
                                        {money(row.amountMinor, row.currency)}
                                    </Text>
                                    {row.currency !== 'RUB' && row.rubMinor !== null && (
                                        <Text c="dimmed" size="xs">
                                            ≈ {rub(row.rubMinor)}
                                        </Text>
                                    )}
                                </Box>
                            </UnstyledButton>
                        ))}
                    </Box>
                ))}
            </ScrollArea.Autosize>
        </Card>
    )
}

function Plan({ forecast }: { forecast: TWaveBillingForecast }) {
    const now = new Date()
    const data = forecast.months.map((m) => ({
        month: monthShort(m.month),
        paid: Math.round(m.paidRubMinor / 100),
        forecast: Math.round(m.forecastRubMinor / 100)
    }))
    const focus =
        forecast.months.find(
            (m) => m.year === now.getFullYear() && m.month === now.getMonth() + 1
        ) ?? forecast.months[0]
    const weekMax = Math.max(1, ...forecast.weeks.map((w) => w.rubMinor))
    return (
        <Card p={0} withBorder>
            <Group
                h={52}
                justify="space-between"
                px="md"
                style={{ borderBottom: '1px solid var(--mantine-color-dark-4)' }}
            >
                <Text fw={600}>{tr('Spending plan', 'План расходов')}</Text>
                <Text c="dimmed" size="xs">
                    {tr('paid and forecast', 'оплачено и прогноз')}
                </Text>
            </Group>
            <Stack gap="md" p="md">
                <BarChart
                    barProps={{ radius: 4 }}
                    data={data}
                    dataKey="month"
                    gridAxis="y"
                    h={200}
                    series={[
                        { name: 'paid', label: tr('Paid', 'Оплачено'), color: 'cyan.6' },
                        { name: 'forecast', label: tr('Forecast', 'Прогноз'), color: 'cyan.9' }
                    ]}
                    type="stacked"
                    valueFormatter={(value) => `${value.toLocaleString('ru-RU')} ₽`}
                    withLegend
                    yAxisProps={{ width: 70 }}
                />
                {focus && (
                    <SimpleGrid cols={3} spacing="xs">
                        <MonthStat label={tr('Paid', 'Оплачено')} value={rub(focus.paidRubMinor)} />
                        <MonthStat
                            label={tr('Left this month', 'Ещё до конца месяца')}
                            value={`≈ ${rub(focus.forecastRubMinor)}`}
                        />
                        <MonthStat
                            label={tr('Total for the month', 'Итого за месяц')}
                            value={`≈ ${rub(focus.paidRubMinor + focus.forecastRubMinor)}`}
                        />
                    </SimpleGrid>
                )}
                <Divider />
                <div>
                    <Text fw={600} mb="xs" size="sm">
                        {tr('Load over the next weeks', 'Нагрузка по ближайшим неделям')}
                    </Text>
                    <Stack gap={8}>
                        {forecast.weeks.map((week, index) => (
                            <Group gap="sm" key={week.from} wrap="nowrap">
                                <Text c="dimmed" size="xs" style={{ flexShrink: 0 }} w={124}>
                                    {index === 0 ? tr('This week', 'Эта неделя') : weekRange(week)}
                                </Text>
                                <Progress
                                    color="cyan"
                                    size="sm"
                                    style={{ flex: 1 }}
                                    value={(week.rubMinor / weekMax) * 100}
                                />
                                <Text fw={500} size="xs" ta="right" w={90}>
                                    ≈ {rub(week.rubMinor)}
                                </Text>
                            </Group>
                        ))}
                    </Stack>
                </div>
            </Stack>
        </Card>
    )
}

function MonthStat({ label, value }: { label: string; value: string }) {
    return (
        <Card bg="dark.6" p="xs" px="sm">
            <Text c="dimmed" size="xs" truncate="end">
                {label}
            </Text>
            <Text c="white" fw={600} size="sm" truncate="end">
                {value}
            </Text>
        </Card>
    )
}

/** Прогноз: четыре итога вперёд, ближайшие оплаты по неделям и план по месяцам. */
export function WaveBillingForecastView({ onOpenItem }: { onOpenItem: (itemId: string) => void }) {
    const { data: forecast } = useGetWaveBillingForecast()
    if (!forecast) {
        return (
            <Stack>
                <SimpleGrid cols={{ base: 2, lg: 4 }}>
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton h={110} key={i} radius="md" />
                    ))}
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, xl: 2 }}>
                    <Skeleton h={320} radius="md" />
                    <Skeleton h={320} radius="md" />
                </SimpleGrid>
            </Stack>
        )
    }
    const avg =
        forecast.restOfYear.months > 0
            ? Math.round(forecast.restOfYear.rubMinor / forecast.restOfYear.months)
            : 0
    return (
        <Stack>
            <SimpleGrid cols={{ base: 2, lg: 4 }}>
                <WaveBillingTile
                    foot={
                        forecast.next7.count === 0
                            ? tr('no payments', 'оплат нет')
                            : `${paymentsCount(forecast.next7.count)}${
                                  forecast.first
                                      ? ` · ${tr('next', 'ближайшая')} «${forecast.first.title}» ${
                                            forecast.first.overdue
                                                ? tr('is overdue', 'просрочена')
                                                : dueWords(forecast.first.date)
                                        }`
                                      : ''
                              }`
                    }
                    label={tr('Next 7 days', 'Следующие 7 дней')}
                    value={`≈ ${rub(forecast.next7.rubMinor)}`}
                />
                <WaveBillingTile
                    foot={`${paymentsCount(forecast.next30.count)}${
                        forecast.next30.auto
                            ? ` · ${tr('charged automatically', 'из них сами спишутся')} ${forecast.next30.auto}`
                            : ''
                    }`}
                    label={tr('Next 30 days', 'Следующие 30 дней')}
                    value={`≈ ${rub(forecast.next30.rubMinor)}`}
                />
                <WaveBillingTile
                    foot={`${tr('on average', 'в среднем')} ≈ ${rub(avg)} ${tr('a month', 'в месяц')}`}
                    label={tr('Until the end of the year', 'До конца года')}
                    value={`≈ ${rub(forecast.restOfYear.rubMinor)}`}
                />
                <WaveBillingTile
                    foot={tr(
                        'if nothing is added or removed',
                        'если ничего не добавлять и не убирать'
                    )}
                    label={tr('Per year with current payments', 'В год при нынешних оплатах')}
                    value={`≈ ${rub(forecast.perYearRubMinor)}`}
                />
            </SimpleGrid>
            {forecast.rateMissing && (
                <Alert color="yellow" variant="light">
                    {tr(
                        'There is no CB rate right now — amounts in $ and € are not converted, totals are incomplete.',
                        'Курса ЦБ сейчас нет — суммы в $ и € в рубли не пересчитаны, итоги неполные.'
                    )}
                </Alert>
            )}
            <SimpleGrid cols={{ base: 1, xl: 2 }}>
                <Weeks onOpen={onOpenItem} weeks={forecast.weeks} />
                <Plan forecast={forecast} />
            </SimpleGrid>
        </Stack>
    )
}

/** Оплачено: по месяцам года с разбивкой по видам и выбранный период по провайдерам. */
export function WaveBillingPaidView({
    onPeriod,
    period
}: {
    onPeriod: (period: TWaveBillingStatPeriod) => void
    period: TWaveBillingStatPeriod
}) {
    const { data: stats } = useGetWaveBillingStats(period)
    const now = new Date()
    const periodTitle =
        period === 'day'
            ? tr('Today', 'Сегодня')
            : period === 'week'
              ? tr('This week', 'Эта неделя')
              : period === 'month'
                ? monthLong(now.getMonth() + 1)
                : `${now.getFullYear()} ${tr('year', 'год')}`
    const provMax = Math.max(1, ...(stats?.byProvider.map((p) => p.rubMinor) ?? [1]))

    return (
        <Stack>
            <Group gap="md" justify="space-between" wrap="wrap">
                <Text c="dimmed" maw={640} size="sm" style={{ flex: 1, minWidth: 260 }}>
                    {tr(
                        'In rubles at the CB rate on the day of each payment — not recalculated later. Periods are calendar ones: the week starts on Monday, the month on the 1st.',
                        'В рублях по курсу ЦБ РФ на день каждой оплаты — задним числом не пересчитывается. Периоды календарные: неделя с понедельника, месяц с первого числа.'
                    )}
                </Text>
                <SegmentedControl
                    data={[
                        { value: 'day', label: tr('Day', 'День') },
                        { value: 'week', label: tr('Week', 'Неделя') },
                        { value: 'month', label: tr('Month', 'Месяц') },
                        { value: 'year', label: tr('Year', 'Год') }
                    ]}
                    onChange={(value) => onPeriod(value as TWaveBillingStatPeriod)}
                    value={period}
                />
            </Group>
            {!stats ? (
                <SimpleGrid cols={{ base: 1, lg: 2 }}>
                    <Skeleton h={300} radius="md" />
                    <Skeleton h={300} radius="md" />
                </SimpleGrid>
            ) : (
                <SimpleGrid cols={{ base: 1, lg: 2 }}>
                    <Card p="md" withBorder>
                        <Text fw={600} mb="sm">
                            {tr('By months', 'По месяцам')}, {now.getFullYear()}
                        </Text>
                        <BarChart
                            barProps={{ radius: 3 }}
                            data={stats.months.map((m) => ({
                                month: monthShort(m.month),
                                ...Object.fromEntries(
                                    WAVE_BILLING_KINDS.map((kind) => [
                                        kind,
                                        Math.round((m.byKind[kind] ?? 0) / 100)
                                    ])
                                )
                            }))}
                            dataKey="month"
                            gridAxis="y"
                            h={220}
                            series={WAVE_BILLING_KINDS.map((kind) => ({
                                name: kind,
                                label: KIND_LABEL(kind),
                                color: KIND_COLOR[kind]
                            }))}
                            type="stacked"
                            valueFormatter={(value) => `${value.toLocaleString('ru-RU')} ₽`}
                            withLegend
                            yAxisProps={{ width: 70 }}
                        />
                    </Card>
                    <Card p="md" withBorder>
                        <Text fw={600} mb="sm">
                            {periodTitle}: {rub(stats.total.spentRubMinor)}
                        </Text>
                        {stats.byProvider.length === 0 ? (
                            <Card p="xl" style={{ borderStyle: 'dashed' }} withBorder>
                                <Text c="dimmed" size="sm" ta="center">
                                    {tr(
                                        'No payments in this period yet.',
                                        'За этот период оплат ещё не было.'
                                    )}
                                </Text>
                            </Card>
                        ) : (
                            <Stack gap="sm">
                                {stats.byProvider.map((p) => (
                                    <div key={p.providerUuid ?? 'none'}>
                                        <Group justify="space-between" mb={4} wrap="nowrap">
                                            <Text size="sm" truncate="end">
                                                {p.providerUuid
                                                    ? p.name
                                                    : tr('No provider', 'Без провайдера')}
                                            </Text>
                                            <Text fw={600} size="sm">
                                                {rub(p.rubMinor)}
                                            </Text>
                                        </Group>
                                        <Progress
                                            color="cyan"
                                            size="sm"
                                            value={Math.max(2, (p.rubMinor / provMax) * 100)}
                                        />
                                    </div>
                                ))}
                            </Stack>
                        )}
                        <Stack gap={6} mt="md">
                            {stats.byKind.length > 0 && (
                                <Group gap={6}>
                                    {stats.byKind.map((k) => (
                                        <Badge
                                            color={KIND_COLOR[k.kind].split('.')[0]}
                                            key={k.kind}
                                            radius="sm"
                                            style={{ textTransform: 'none' }}
                                            variant="light"
                                        >
                                            {KIND_LABEL(k.kind)}: {rub(k.rubMinor)}
                                        </Badge>
                                    ))}
                                </Group>
                            )}
                            <Text c="dimmed" size="xs">
                                {stats.total.byCurrency.length > 0
                                    ? `${tr('In currency', 'В валюте')}: ${currencyLine(stats.total)}. `
                                    : ''}
                                {tr(
                                    'Still expected until the end of the period',
                                    'Ещё ожидается до конца периода'
                                )}
                                : ≈ {rub(stats.total.expectedRubMinor)}{' '}
                                {tr('at today’s rate', 'по сегодняшнему курсу')}.
                            </Text>
                        </Stack>
                    </Card>
                </SimpleGrid>
            )}
        </Stack>
    )
}
