import {
    Anchor,
    Box,
    Button,
    Card,
    Checkbox,
    Group,
    Modal,
    NumberInput,
    SimpleGrid,
    Stack,
    Text
} from '@mantine/core'
import { useRef, useState } from 'react'
import { TbArrowBackUp, TbCheck } from 'react-icons/tb'

import {
    IWaveBillingExtend,
    TWaveBillingItem,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'

import { WaveBillingIcon } from './wave-billing-card'
import { WaveDateTimeField } from './wave-billing-fields'
import {
    addPeriod,
    CURRENCY_SIGN,
    daysCount,
    DUE_COLOR,
    dueWords,
    formatDue,
    KIND_LABEL,
    money,
    periodLabel,
    rateDayPhrase,
    rub,
    tr
} from './wave-billing.texts'

interface ILogRow {
    paymentId: string
    text: string
    undone: boolean
}

/**
 * Wave: «Продлить» (как в nodeservice). Быстрые кнопки продлевают сразу, окно остаётся открытым; после продления
 * галочка «Учесть оплату» снимается — случайный второй клик не запишет оплату дважды. Сделанное — в «В этом окне»
 * с кнопкой «Отменить». Новая дата считается от «Оплачено до», а не от сегодня.
 */
export function WaveBillingExtendModal({
    item,
    onClose,
    opened,
    rateDate
}: {
    item: null | TWaveBillingItem
    onClose: () => void
    opened: boolean
    rateDate: null | string | undefined
}) {
    return (
        <Modal
            centered
            onClose={onClose}
            opened={opened && item !== null}
            size={540}
            title={
                item && (
                    <Group gap="sm" wrap="nowrap">
                        <WaveBillingIcon item={item} size={34} />
                        <Box miw={0}>
                            <Text fw={600} truncate="end">
                                {tr('Extend', 'Продлить')} «{item.title}»
                            </Text>
                            <Text c="dimmed" size="xs" truncate="end">
                                {[
                                    item.provider?.name,
                                    KIND_LABEL(item.kind),
                                    periodLabel(item.periodUnit, item.periodCount),
                                    money(item.amountMinor, item.currency)
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </Text>
                        </Box>
                    </Group>
                )
            }
        >
            {item && <ExtendForm item={item} onClose={onClose} rateDate={rateDate} />}
        </Modal>
    )
}

/** Начальная «точная дата» — следующий срок по периоду карточки (у разовой — +30 дней). */
const nextDate = (item: TWaveBillingItem) =>
    (item.periodUnit === 'once'
        ? new Date(Date.parse(item.paidUntil) + 30 * 86_400_000)
        : addPeriod(
              new Date(item.paidUntil),
              item.periodUnit,
              item.periodCount,
              item.billingTimeZone,
              item.billingDay
          )
    ).toISOString()

function ExtendForm({
    item,
    onClose,
    rateDate
}: {
    item: TWaveBillingItem
    onClose: () => void
    rateDate: null | string | undefined
}) {
    const [cur, setCur] = useState<TWaveBillingItem>(item)
    const [count, setCount] = useState(true)
    const [amount, setAmount] = useState<number | string>(item.amountMinor / 100)
    const [days, setDays] = useState<number | string>('')
    const [until, setUntil] = useState<null | string>(() => nextDate(item))
    const [log, setLog] = useState<ILogRow[]>([])
    const [busy, setBusy] = useState(false)
    const running = useRef(false)

    const amountNum = typeof amount === 'number' ? amount : Number(String(amount).replace(',', '.'))
    const amountOk = !count || (amount !== '' && Number.isFinite(amountNum) && amountNum >= 0)
    const rate =
        cur.currency !== 'RUB' && cur.amountRubTodayMinor !== null && cur.amountMinor > 0
            ? cur.amountRubTodayMinor / cur.amountMinor
            : null
    const sign = CURRENCY_SIGN[cur.currency]

    // Всегда четыре кнопки: три коротких срока и период карточки (выделен); у разовой — четыре срока.
    const periodDays =
        cur.periodUnit === 'day'
            ? cur.periodCount
            : cur.periodUnit === 'week'
              ? cur.periodCount * 7
              : null
    const quick: {
        body: Pick<IWaveBillingExtend, 'days' | 'period'>
        key: string
        label: string
        main: boolean
    }[] = [1, 3, 7, 14, 30]
        .filter((d) => d !== periodDays)
        .slice(0, cur.periodUnit === 'once' ? 4 : 3)
        .map((d) => ({ key: `d${d}`, label: daysCount(d), body: { days: d }, main: false }))
    if (cur.periodUnit !== 'once') {
        quick.push({
            key: 'period',
            label:
                periodDays !== null
                    ? daysCount(periodDays)
                    : periodLabel(cur.periodUnit, cur.periodCount)
                          .replace(/^раз в /, 'на ')
                          .replace(/^каждые /, 'на ')
                          .replace(/^every /, '1 '),
            body: { period: true },
            main: true
        })
    }

    const run = async (
        body: Pick<IWaveBillingExtend, 'days' | 'period' | 'until'>,
        label: string
    ) => {
        if (running.current || !amountOk) return
        running.current = true
        setBusy(true)
        try {
            const res = await waveBilling.extend(cur.id, {
                ...body,
                count,
                ...(count ? { amount: amountNum } : {})
            })
            setCur(res.item)
            setLog((prev) => [
                {
                    paymentId: res.payment.id,
                    text: `${label} → ${tr('until', 'до')} ${formatDue(res.item.paidUntil)}${
                        res.payment.counted
                            ? ` · ${tr('counted', 'учтено')} ${money(res.payment.amountMinor, res.payment.currency)}`
                            : ` · ${tr('no amount', 'без суммы')}`
                    }`,
                    undone: false
                },
                ...prev
            ])
            setCount(false)
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            running.current = false
            setBusy(false)
        }
    }

    const undo = async (row: ILogRow) => {
        setBusy(true)
        try {
            setCur(await waveBilling.undoPayment(row.paymentId))
            setLog((prev) =>
                prev.map((r) => (r.paymentId === row.paymentId ? { ...r, undone: true } : r))
            )
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }
    const lastLive = log.find((row) => !row.undone)?.paymentId ?? null
    const daysNum = Number(days)

    return (
        <Stack gap="md">
            <Card bg="dark.6" p="sm">
                <Group justify="space-between" wrap="nowrap">
                    <Text c="dimmed" size="sm">
                        {tr('Paid until', 'Оплачено до')}
                    </Text>
                    <Box ta="right">
                        <Text c="white" fw={700}>
                            {formatDue(cur.paidUntil)}
                        </Text>
                        <Text c={`${DUE_COLOR[cur.dueState]}.4`} fw={500} size="xs">
                            {dueWords(cur.paidUntil)}
                        </Text>
                    </Box>
                </Group>
            </Card>

            <div>
                <Text fw={500} mb={6} size="sm">
                    {tr('Extend by', 'Продлить на')}
                </Text>
                <SimpleGrid cols={4} spacing="xs">
                    {quick.map((q) => (
                        <Button
                            color={q.main ? 'cyan' : 'gray'}
                            disabled={busy || !amountOk}
                            key={q.key}
                            onClick={(event) =>
                                event.detail <= 1 && void run(q.body, `+${q.label}`)
                            }
                            px={6}
                            variant={q.main ? 'light' : 'default'}
                        >
                            {q.label}
                        </Button>
                    ))}
                </SimpleGrid>
                <Text c="dimmed" mt={6} size="xs">
                    {cur.periodUnit === 'once'
                        ? tr(
                              'One-time payment: extended by days or to a date.',
                              'Разовая оплата: продлевается на дни или до даты.'
                          )
                        : tr(
                              'The highlighted button is the period of this card. A click extends right away, the window stays open.',
                              'Выделенная кнопка — период этой карточки. Нажатие продлевает сразу, окно остаётся открытым.'
                          )}
                </Text>
            </div>

            <Group align="flex-end" gap="xs" wrap="nowrap">
                <NumberInput
                    allowDecimal={false}
                    allowNegative={false}
                    disabled={busy}
                    hideControls
                    label={tr('Or your own number of days', 'Или своё число дней')}
                    max={3650}
                    onChange={setDays}
                    placeholder={tr('for example, 14', 'например, 14')}
                    style={{ flex: 1 }}
                    value={days}
                />
                <Button
                    color="gray"
                    disabled={busy || !(daysNum >= 1) || !amountOk}
                    onClick={(event) =>
                        event.detail <= 1 && void run({ days: daysNum }, `+${daysCount(daysNum)}`)
                    }
                    variant="light"
                    w={132}
                >
                    {tr('Extend', 'Продлить')}
                </Button>
            </Group>

            <Group align="flex-end" gap="xs" wrap="nowrap">
                <Box style={{ flex: 1 }}>
                    <WaveDateTimeField
                        label={tr('Or an exact date and time', 'Или точная дата и время')}
                        onChange={setUntil}
                        value={until}
                    />
                </Box>
                <Button
                    color="gray"
                    disabled={busy || !until || !amountOk}
                    onClick={(event) =>
                        event.detail <= 1 &&
                        until &&
                        void run({ until }, tr('Date set', 'Дата установлена'))
                    }
                    variant="light"
                    w={132}
                >
                    {tr('Set', 'Установить')}
                </Button>
            </Group>

            <Card p="sm" withBorder>
                <Stack gap="xs">
                    <Checkbox
                        checked={count}
                        label={tr('Count the payment in statistics', 'Учесть оплату в статистике')}
                        onChange={(e) => setCount(e.currentTarget.checked)}
                    />
                    <Group gap="sm" wrap="nowrap">
                        <NumberInput
                            allowNegative={false}
                            aria-label={tr('Payment amount', 'Сумма оплаты')}
                            decimalScale={2}
                            decimalSeparator=","
                            disabled={!count || busy}
                            error={count && !amountOk}
                            hideControls
                            onChange={setAmount}
                            rightSection={
                                <Text c="dimmed" size="sm">
                                    {sign}
                                </Text>
                            }
                            thousandSeparator=" "
                            value={amount}
                            w={160}
                        />
                        <Text c="dimmed" size="xs">
                            {rate !== null && amountOk && count
                                ? `≈ ${rub(Math.round(amountNum * 100 * rate))} ${tr('at the CB rate', 'по курсу ЦБ')} ${rateDayPhrase(rateDate)} (${rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽/${sign})`
                                : count
                                  ? tr(
                                        'The amount is taken from the card.',
                                        'Сумма подставлена из карточки.'
                                    )
                                  : tr(
                                        'Without the checkbox only the date changes.',
                                        'Без галочки меняется только дата.'
                                    )}
                        </Text>
                    </Group>
                </Stack>
            </Card>

            <div>
                <Text fw={500} mb={6} size="sm">
                    {tr('In this window', 'В этом окне')}
                </Text>
                <Stack gap={6}>
                    {log.length === 0 ? (
                        <Card bg="dark.6" p="xs" px="sm">
                            <Text c="dimmed" size="sm">
                                {tr('Nothing extended yet.', 'Пока ничего не продлевали.')}
                            </Text>
                        </Card>
                    ) : (
                        log.map((row) => (
                            <Card bg="dark.6" key={row.paymentId} p="xs" px="sm">
                                <Group gap="xs" wrap="nowrap">
                                    <TbCheck
                                        color="var(--mantine-color-teal-5)"
                                        size={14}
                                        style={{ flexShrink: 0 }}
                                    />
                                    <Text
                                        c={row.undone ? 'dimmed' : undefined}
                                        size="sm"
                                        style={{
                                            flex: 1,
                                            textDecoration: row.undone ? 'line-through' : undefined
                                        }}
                                    >
                                        {row.text}
                                    </Text>
                                    {!row.undone && row.paymentId === lastLive && (
                                        <Anchor
                                            c="cyan"
                                            component="button"
                                            disabled={busy}
                                            onClick={() => void undo(row)}
                                            size="sm"
                                        >
                                            <Group gap={4} wrap="nowrap">
                                                <TbArrowBackUp size={14} />
                                                {tr('Undo', 'Отменить')}
                                            </Group>
                                        </Anchor>
                                    )}
                                </Group>
                            </Card>
                        ))
                    )}
                </Stack>
            </div>

            <Group justify="space-between" wrap="nowrap">
                <Text c="dimmed" size="xs">
                    {tr(
                        'Everything goes to the Logs and the payment history.',
                        'Всё записывается в «Логи» и в историю оплат.'
                    )}
                </Text>
                <Button color="teal" disabled={busy} onClick={onClose} variant="soft" w={128}>
                    {tr('Done', 'Готово')}
                </Button>
            </Group>
        </Stack>
    )
}
