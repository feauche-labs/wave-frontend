import {
    Alert,
    Button,
    Card,
    Group,
    SegmentedControl,
    SimpleGrid,
    Skeleton,
    Stack,
    Text,
    TextInput,
    ThemeIcon,
    Tooltip
} from '@mantine/core'
import { useInterval } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import {
    WaveBillingBulkExtendModal,
    WaveBillingSelectionBar
} from '@widgets/wave-billing/wave-billing-bulk'
import { WaveBillingCard } from '@widgets/wave-billing/wave-billing-card'
import { WaveBillingExtendModal } from '@widgets/wave-billing/wave-billing-extend-modal'
import { WaveBillingHistoryModal } from '@widgets/wave-billing/wave-billing-history-modal'
import { WaveBillingItemModal } from '@widgets/wave-billing/wave-billing-item-modal'
import {
    WaveBillingForecastView,
    WaveBillingPaidView,
    WaveBillingTile
} from '@widgets/wave-billing/wave-billing-stats'
import classes from '@widgets/wave-billing/wave-billing.module.css'
import {
    currencyLine,
    KIND_LABEL,
    monthLong,
    moscowDate,
    paymentsCount,
    rateDay,
    ratesUpdatedLabel,
    rub,
    shortDate,
    tr
} from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useMemo, useState } from 'react'
import {
    TbBuildingWarehouse,
    TbChecks,
    TbCreditCard,
    TbDatabaseImport,
    TbPlus,
    TbSearch
} from 'react-icons/tb'
import { useNavigate, useSearchParams } from 'react-router'

import {
    TWaveBillingItem,
    TWaveBillingKind,
    TWaveBillingStatPeriod,
    TWaveBillingTotal,
    useGetWaveBillingImport,
    useGetWaveBillingItems,
    useGetWaveBillingSummary,
    WAVE_BILLING_KINDS,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'
import { ROUTES } from '@shared/constants'
import { Page, PageHeaderShared } from '@shared/ui'

type TView = 'archive' | 'items' | 'stats'

interface IDialog {
    item: null | TWaveBillingItem
    opened: boolean
}
const CLOSED: IDialog = { item: null, opened: false }
const open = (item: null | TWaveBillingItem): IDialog => ({ item, opened: true })
const close = (prev: IDialog): IDialog => ({ ...prev, opened: false })

/** Итог периода: оплачено (по курсу дня оплаты), по валютам и сколько ещё ожидается. */
function TotalTile({
    expected,
    label,
    total
}: {
    expected: string
    label: string
    total: TWaveBillingTotal | undefined
}) {
    return (
        <WaveBillingTile
            foot={
                total ? (
                    <>
                        <Text c="dimmed" component="span" size="xs">
                            {expected}:
                        </Text>{' '}
                        <b>≈ {rub(total.expectedRubMinor)}</b>
                    </>
                ) : undefined
            }
            label={label}
            sub={
                total
                    ? total.payments === 0
                        ? tr('no payments', 'оплат не было')
                        : currencyLine(total) || paymentsCount(total.payments)
                    : undefined
            }
            value={total ? rub(total.spentRubMinor) : null}
        />
    )
}

/**
 * Wave: «Биллинг» как в nodeservice — что и когда оплачивать. Вкладки: оплаты (итоги за день, неделю, месяц и год,
 * карточки по ближайшему сроку), статистика (прогноз и оплаченное), архив.
 */
export function WaveBillingPage() {
    const navigate = useNavigate()
    const [params, setParams] = useSearchParams()
    const view = (
        ['items', 'stats', 'archive'].includes(params.get('view') ?? '')
            ? params.get('view')
            : 'items'
    ) as TView
    const setView = (next: TView) =>
        setParams((prev) => {
            const copy = new URLSearchParams(prev)
            if (next === 'items') copy.delete('view')
            else copy.set('view', next)
            return copy
        })

    const archived = view === 'archive'
    const { data: items, isLoading } = useGetWaveBillingItems(archived)
    const { data: active } = useGetWaveBillingItems(false)
    const { data: archive } = useGetWaveBillingItems(true)
    const { data: summary, dataUpdatedAt } = useGetWaveBillingSummary()
    const { data: importInfo } = useGetWaveBillingImport()

    const [now, setNow] = useState(() => Date.now())
    const ticker = useInterval(() => setNow(Date.now()), 60_000)
    useEffect(() => {
        ticker.start()
        return ticker.stop
    }, [])

    const [search, setSearch] = useState('')
    // «Выбрать несколько» — продлить разом.
    const [selecting, setSelecting] = useState(false)
    const [selected, setSelected] = useState<Set<string>>(() => new Set())
    const [bulkOpen, setBulkOpen] = useState(false)
    const toggleSelected = (id: string) =>
        setSelected((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    const stopSelecting = () => {
        setSelecting(false)
        setSelected(new Set())
    }
    const [kind, setKind] = useState<'all' | TWaveBillingKind>('all')
    const [period, setPeriod] = useState<TWaveBillingStatPeriod>('month')
    // Окна держат последнюю оплату и после закрытия — чтобы не мигали пустыми, пока уезжают.
    const [editing, setEditing] = useState<IDialog>(CLOSED)
    const [extending, setExtending] = useState<IDialog>(CLOSED)
    const [history, setHistory] = useState<IDialog>(CLOSED)
    const [importing, setImporting] = useState(false)

    const list = items?.items ?? []
    // Из уведомления «Открыть биллинг»: ?item=<id> — сразу «Продлить» у этой оплаты.
    const focusId = params.get('item')
    const focusItem = focusId ? (active?.items.find((item) => item.id === focusId) ?? null) : null
    const closeExtend = () => {
        setExtending((prev) => ({ item: focusItem ?? prev.item, opened: false }))
        if (focusId)
            setParams((prev) => {
                const copy = new URLSearchParams(prev)
                copy.delete('item')
                return copy
            })
    }

    const counts = useMemo(() => {
        const result: Record<string, number> = { all: list.length }
        for (const item of list) result[item.kind] = (result[item.kind] ?? 0) + 1
        return result
    }, [list])

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase()
        return list.filter((item) => {
            if (kind !== 'all' && item.kind !== kind) return false
            if (!needle) return true
            return [
                item.title,
                item.provider?.name,
                item.nodes.map((node) => node.name).join(' '),
                item.domain,
                item.note
            ]
                .join(' ')
                .toLowerCase()
                .includes(needle)
        })
    }, [list, search, kind])

    const archiveItem = async (item: TWaveBillingItem) => {
        try {
            await waveBilling.archive(item.id, item.archivedAt === null)
        } catch {
            // Ошибку показал общий обработчик запросов.
        }
    }

    const deleteItem = (item: TWaveBillingItem) =>
        modals.openConfirmModal({
            title: `${tr('Delete the payment', 'Удалить оплату')} «${item.title}»?`,
            children: (
                <Text size="sm">
                    {tr(
                        'The card is deleted together with its extension history, its amounts leave the statistics. If the payment is simply no longer needed, «Archive» is better: the history stays.',
                        'Карточка удалится вместе с историей продлений, из статистики уйдут её суммы. Если оплата просто больше не нужна — лучше «В архив»: история останется.'
                    )}
                </Text>
            ),
            labels: { confirm: tr('Yes, delete', 'Да, удалить'), cancel: tr('Cancel', 'Отмена') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: () => void waveBilling.remove(item.id).catch(() => undefined)
        })

    const runImport = async () => {
        setImporting(true)
        try {
            await waveBilling.importFromNodes()
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setImporting(false)
        }
    }

    const today = new Date(now)
    const rates = summary?.rates
    // Курс не на московскую дату ответа — ЦБ не ответил, показан последний известный.
    const ratesStale = Boolean(rates?.date && rates.date < moscowDate(dataUpdatedAt || now))
    const kindItems = [
        { value: 'all', label: `${tr('All', 'Все')} ${counts.all ?? 0}` },
        ...WAVE_BILLING_KINDS.filter((k) => counts[k]).map((k) => ({
            value: k,
            label: `${KIND_LABEL(k)} ${counts[k]}`
        }))
    ]

    return (
        <Page title={tr('Billing', 'Биллинг')}>
            <PageHeaderShared
                actions={
                    <Group gap="xs">
                        <Button
                            color="gray"
                            leftSection={<TbBuildingWarehouse size={16} />}
                            onClick={() => navigate(ROUTES.DASHBOARD.CRM.INFRA_PROVIDERS)}
                            variant="light"
                        >
                            {tr('Providers', 'Провайдеры')}
                        </Button>
                        <Button
                            color="teal"
                            leftSection={<TbPlus size={16} />}
                            onClick={() => setEditing(open(null))}
                            variant="light"
                        >
                            {tr('Add a payment', 'Добавить оплату')}
                        </Button>
                    </Group>
                }
                description={tr(
                    'What to pay and when: servers, rent, domains and certificates',
                    'Что и когда оплачивать: серверы, аренда, домены и сертификаты'
                )}
                icon={<TbCreditCard size={24} />}
                title={tr('Billing', 'Биллинг')}
            />

            <Stack gap="md">
                <Group gap="sm" justify="space-between" wrap="wrap">
                    <SegmentedControl
                        data={[
                            {
                                value: 'items',
                                label: `${tr('Payments', 'Оплаты')}${active ? ` ${active.items.length}` : ''}`
                            },
                            { value: 'stats', label: tr('Statistics', 'Статистика') },
                            {
                                value: 'archive',
                                label: `${tr('Archive', 'Архив')}${archive?.items.length ? ` ${archive.items.length}` : ''}`
                            }
                        ]}
                        onChange={(value) => setView(value as TView)}
                        value={view}
                    />
                    {!summary ? (
                        <Skeleton h={14} radius="sm" w={260} />
                    ) : rates?.USD ? (
                        <Tooltip
                            label={
                                ratesStale
                                    ? tr(
                                          'The CB does not answer the panel — the last known rate is shown. The panel retries every half hour.',
                                          `ЦБ РФ не отвечает панели — показан последний известный курс${rates.date ? `, на ${rateDay(rates.date)}` : ''}. Панель повторяет запрос раз в полчаса.`
                                      )
                                    : tr(
                                          'The CB rate. The panel fetches it once a day, after midnight Moscow time.',
                                          `Курс ЦБ РФ${rates.date ? ` на ${rateDay(rates.date)}` : ''}. Панель получает его раз в сутки, после полуночи по Москве.`
                                      )
                            }
                            multiline
                            w={320}
                            withArrow
                        >
                            <Text c="dimmed" size="xs">
                                {tr('CB', 'ЦБ')}: ${' '}
                                {rates.USD.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽
                                · €{' '}
                                {rates.EUR?.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽
                                {rates.fetchedAt && (
                                    <Text
                                        c={ratesStale ? 'yellow.5' : 'dimmed'}
                                        component="span"
                                        size="xs"
                                    >
                                        {' · '}
                                        {ratesUpdatedLabel(rates.fetchedAt, now)}
                                        {ratesStale
                                            ? ` · ${tr('CB does not answer', 'ЦБ не отвечает')}`
                                            : ''}
                                    </Text>
                                )}
                            </Text>
                        </Tooltip>
                    ) : (
                        <Tooltip
                            label={tr(
                                'The panel could not get the CB rate and has none newer than a week. Payments in $ and € are not in the ruble totals yet.',
                                'Панель не смогла получить курс ЦБ РФ, а сохранённого свежее недели нет. Оплаты в $ и € пока не входят в итоги в рублях.'
                            )}
                            multiline
                            w={320}
                            withArrow
                        >
                            <Text c="yellow.5" size="xs">
                                {tr('CB: no rate', 'ЦБ: курс не получен')}
                            </Text>
                        </Tooltip>
                    )}
                </Group>

                {(importInfo?.available ?? 0) > 0 && (
                    <Alert
                        color="cyan"
                        icon={<TbDatabaseImport size={18} />}
                        title={tr(
                            'There are records in the old node billing',
                            'В прежнем учёте оплат нод есть записи'
                        )}
                        variant="light"
                    >
                        <Group gap="md" justify="space-between" wrap="wrap">
                            <Text size="sm">
                                {tr(
                                    `${importInfo?.available} records can be moved here: node, provider and next payment date.`,
                                    `Можно перенести сюда ${importInfo?.available}: нода, провайдер и дата следующей оплаты. Сумму проверьте после переноса.`
                                )}
                            </Text>
                            <Button
                                color="cyan"
                                loading={importing}
                                onClick={() => void runImport()}
                                size="xs"
                                variant="light"
                            >
                                {tr('Move here', 'Перенести')}
                            </Button>
                        </Group>
                    </Alert>
                )}

                {view === 'stats' ? (
                    <Stack gap="xl">
                        <Stack gap="sm">
                            <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                                {tr(
                                    'Forecast — how much is still to pay',
                                    'Прогноз — сколько предстоит заплатить'
                                )}
                            </Text>
                            <WaveBillingForecastView
                                onOpenItem={(id) => {
                                    const found = active?.items.find((item) => item.id === id)
                                    if (found) setExtending(open(found))
                                }}
                            />
                        </Stack>
                        <Stack gap="sm">
                            <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                                {tr('Paid', 'Оплачено')}
                            </Text>
                            <WaveBillingPaidView onPeriod={setPeriod} period={period} />
                        </Stack>
                    </Stack>
                ) : (
                    <>
                        {view === 'items' && (
                            <SimpleGrid cols={{ base: 1, xs: 2, xl: 4 }} spacing="md">
                                <TotalTile
                                    expected={tr('Still today', 'Ещё сегодня')}
                                    label={`${tr('Today', 'Сегодня')} · ${today.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`}
                                    total={summary?.day}
                                />
                                <TotalTile
                                    expected={tr('Until Sunday', 'До воскресенья')}
                                    label={
                                        summary
                                            ? `${tr('Week', 'Неделя')} · ${shortDate(summary.week.from)} – ${shortDate(new Date(Date.parse(summary.week.to) - 1).toISOString())}`
                                            : tr('Week', 'Неделя')
                                    }
                                    total={summary?.week}
                                />
                                <TotalTile
                                    expected={tr('Left this month', 'Осталось в месяце')}
                                    label={monthLong(today.getMonth() + 1)}
                                    total={summary?.month}
                                />
                                <TotalTile
                                    expected={tr('Until the end of the year', 'До конца года')}
                                    label={`${today.getFullYear()} ${tr('year', 'год')}`}
                                    total={summary?.year}
                                />
                            </SimpleGrid>
                        )}

                        <Group gap="sm" wrap="wrap">
                            <TextInput
                                leftSection={<TbSearch size={16} />}
                                onChange={(event) => setSearch(event.currentTarget.value)}
                                placeholder={tr(
                                    'Title, provider, node, domain…',
                                    'Название, провайдер, нода, домен…'
                                )}
                                style={{ flex: 1, minWidth: 220, maxWidth: 420 }}
                                value={search}
                            />
                            {list.length > 0 && (
                                <SegmentedControl
                                    data={kindItems}
                                    onChange={(value) => setKind(value as 'all' | TWaveBillingKind)}
                                    value={kindItems.some((k) => k.value === kind) ? kind : 'all'}
                                />
                            )}
                            {view === 'items' && list.length > 1 && (
                                <Button
                                    color={selecting ? 'cyan' : 'gray'}
                                    leftSection={<TbChecks size={16} />}
                                    ml="auto"
                                    onClick={() =>
                                        selecting ? stopSelecting() : setSelecting(true)
                                    }
                                    variant="light"
                                >
                                    {selecting
                                        ? tr('Done selecting', 'Закончить выбор')
                                        : tr('Select several', 'Выбрать несколько')}
                                </Button>
                            )}
                        </Group>

                        {isLoading ? (
                            <div className={classes.grid}>
                                {[0, 1, 2, 3, 4, 5].map((i) => (
                                    <Skeleton h={150} key={i} radius="md" />
                                ))}
                            </div>
                        ) : list.length === 0 ? (
                            <Card p="xl" withBorder>
                                <Stack align="center" gap="xs" py="lg">
                                    <ThemeIcon
                                        color={archived ? 'gray' : 'teal'}
                                        radius="lg"
                                        size="xl"
                                        variant="soft"
                                    >
                                        <TbCreditCard size={24} />
                                    </ThemeIcon>
                                    <Text c="white" fw={600}>
                                        {archived
                                            ? tr('The archive is empty', 'Архив пуст')
                                            : tr('No payments yet', 'Оплат пока нет')}
                                    </Text>
                                    <Text c="dimmed" maw={480} size="sm" ta="center">
                                        {archived
                                            ? tr(
                                                  'Things that are no longer paid go here: the «⋮» menu on a card → «Archive». The history is kept.',
                                                  'Сюда попадает то, что больше не оплачивается: меню «⋮» у карточки → «В архив». История оплат сохраняется.'
                                              )
                                            : tr(
                                                  'Add servers, rent, domains and certificates with the next payment date. The panel reminds in Telegram and counts the spending in rubles at the CB rate.',
                                                  'Добавьте серверы, аренду, домены и сертификаты с датой следующей оплаты. Панель напомнит в Telegram и посчитает расходы в рублях по курсу ЦБ.'
                                              )}
                                    </Text>
                                    {!archived && (
                                        <Button
                                            color="teal"
                                            leftSection={<TbPlus size={16} />}
                                            mt="xs"
                                            onClick={() => setEditing(open(null))}
                                            variant="light"
                                        >
                                            {tr('Add the first payment', 'Добавить первую оплату')}
                                        </Button>
                                    )}
                                </Stack>
                            </Card>
                        ) : filtered.length === 0 ? (
                            <Card p="xl" style={{ borderStyle: 'dashed' }} withBorder>
                                <Text c="dimmed" size="sm" ta="center">
                                    {tr('Nothing found', 'Ничего не найдено')}
                                    {search ? ` ${tr('for', 'по')} «${search}»` : ''}.
                                </Text>
                            </Card>
                        ) : (
                            <div
                                className={classes.grid}
                                style={archived ? { opacity: 0.9 } : undefined}
                            >
                                {filtered.map((item) => (
                                    <WaveBillingCard
                                        item={item}
                                        key={item.id}
                                        now={now}
                                        onArchive={() => void archiveItem(item)}
                                        onDelete={() => deleteItem(item)}
                                        onEdit={() => setEditing(open(item))}
                                        onExtend={() => setExtending(open(item))}
                                        onHistory={() => setHistory(open(item))}
                                        selection={
                                            selecting && view === 'items'
                                                ? {
                                                      checked: selected.has(item.id),
                                                      onToggle: () => toggleSelected(item.id)
                                                  }
                                                : undefined
                                        }
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </Stack>

            <WaveBillingItemModal
                item={editing.item}
                onClose={() => setEditing(close)}
                opened={editing.opened}
                rates={rates}
            />
            <WaveBillingExtendModal
                item={focusItem ?? extending.item}
                onClose={closeExtend}
                opened={extending.opened || focusItem !== null}
                rateDate={rates?.date}
            />
            <WaveBillingHistoryModal
                item={history.item}
                onClose={() => setHistory(close)}
                opened={history.opened}
            />
            <WaveBillingSelectionBar
                count={selecting && view === 'items' ? selected.size : 0}
                onClear={() => setSelected(new Set())}
                onExtend={() => setBulkOpen(true)}
            />
            {bulkOpen && (
                <WaveBillingBulkExtendModal
                    items={(active?.items ?? []).filter((item) => selected.has(item.id))}
                    onClose={() => setBulkOpen(false)}
                    onDone={() => {
                        setBulkOpen(false)
                        stopSelecting()
                    }}
                    opened
                />
            )}
        </Page>
    )
}
