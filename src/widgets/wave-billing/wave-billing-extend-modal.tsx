import {
    Anchor,
    Box,
    Button,
    Card,
    Checkbox,
    Group,
    Modal,
    NumberInput,
    Stack,
    Text
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbArrowNarrowRight } from 'react-icons/tb'

import {
    IWaveBillingExtend,
    TWaveBillingItem,
    TWaveBillingUnit,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'

import { WaveBillingIcon } from './wave-billing-card'
import { WaveDateTimeField } from './wave-billing-fields'
import {
    addPeriod,
    CURRENCY_SIGN,
    DUE_COLOR,
    dueWords,
    formatDue,
    KIND_LABEL,
    money,
    periodLabel,
    plural,
    rateDayPhrase,
    rub,
    tr
} from './wave-billing.texts'

type TStep = Exclude<TWaveBillingUnit, 'once'>

interface IPreset {
    count: number
    key: string
    label: string
    unit: TStep
}

/** Примерная длина шага в днях — чтобы подсказать сумму за другой срок (месяц → 3 месяца = ×3). */
const APPROX_DAYS: Record<TStep, number> = { day: 1, week: 7, month: 30.4375, year: 365.25 }

/** «1 день», «неделя», «3 месяца», «год». */
export function stepLabel(unit: TStep, count: number): string {
    if (unit === 'day') return plural(count, ['day', 'days'], ['день', 'дня', 'дней'])
    if (count === 1)
        return { week: tr('week', 'неделя'), month: tr('month', 'месяц'), year: tr('year', 'год') }[
            unit
        ]
    if (unit === 'week') return plural(count, ['week', 'weeks'], ['неделя', 'недели', 'недель'])
    if (unit === 'month') return plural(count, ['month', 'months'], ['месяц', 'месяца', 'месяцев'])
    return plural(count, ['year', 'years'], ['год', 'года', 'лет'])
}

const presetKey = (unit: TStep, count: number) => `${unit}:${count}`

/** Сроки на выбор; период карточки — всегда среди них. */
function presetsFor(item: TWaveBillingItem): IPreset[] {
    const base: [TStep, number][] = [
        ['day', 1],
        ['week', 1],
        ['month', 1],
        ['month', 3],
        ['year', 1]
    ]
    if (
        item.periodUnit !== 'once' &&
        !base.some(([u, c]) => u === item.periodUnit && c === item.periodCount)
    ) {
        base.push([item.periodUnit, item.periodCount])
    }
    return base
        .sort((a, b) => APPROX_DAYS[a[0]] * a[1] - APPROX_DAYS[b[0]] * b[1])
        .map(([unit, count]) => ({
            key: presetKey(unit, count),
            unit,
            count,
            label: stepLabel(unit, count)
        }))
}

/** Новая дата по сроку — от «Оплачено до», по календарю пояса оплаты (как на сервере). */
const shift = (item: TWaveBillingItem, unit: TStep, count: number) =>
    addPeriod(
        new Date(item.paidUntil),
        unit,
        count,
        item.billingTimeZone,
        item.billingDay
    ).toISOString()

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
            size={560}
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

/** Сообщение «Продлено до …» с кнопкой «Отменить» — окно уже закрыто. */
export function notifyExtended(title: string, until: string, paymentId: string) {
    const id = `wave-extended-${paymentId}`
    notifications.show({
        id,
        color: 'teal',
        title: tr('Extended', 'Продлено'),
        autoClose: 8000,
        message: (
            <Group gap="xs" justify="space-between" wrap="nowrap">
                <Text size="sm">
                    «{title}» {tr('until', 'до')} {formatDue(until)}
                </Text>
                <Anchor
                    c="cyan"
                    component="button"
                    onClick={async () => {
                        notifications.hide(id)
                        try {
                            await waveBilling.undoPayment(paymentId)
                            notifications.show({
                                color: 'gray',
                                message: tr(
                                    'The extension was undone.',
                                    'Продление отменено, дата вернулась.'
                                )
                            })
                        } catch {
                            // Ошибку показал общий обработчик запросов.
                        }
                    }}
                    size="sm"
                >
                    {tr('Undo', 'Отменить')}
                </Anchor>
            </Group>
        )
    })
}

/**
 * Wave: «Продлить». Выбираете срок (период карточки выбран заранее) или свою дату — тогда срок снимается; видно, до
 * какого числа станет. Сумма подставлена из карточки (за другой срок — пересчитана), её можно поправить или не
 * учитывать. «Продлить» записывает продление и закрывает окно; отменить можно из сообщения или в истории оплат.
 */
function ExtendForm({
    item,
    onClose,
    rateDate
}: {
    item: TWaveBillingItem
    onClose: () => void
    rateDate: null | string | undefined
}) {
    const presets = presetsFor(item)
    const ownKey =
        item.periodUnit === 'once'
            ? presetKey('month', 1)
            : presetKey(item.periodUnit, item.periodCount)
    const [choice, setChoice] = useState<string>(ownKey)
    const [customDate, setCustomDate] = useState<null | string>(null)
    const [counted, setCounted] = useState(true)
    const [typedAmount, setTypedAmount] = useState<null | number | string>(null)
    const [busy, setBusy] = useState(false)

    const preset = presets.find((p) => p.key === choice) ?? null
    const until = preset ? shift(item, preset.unit, preset.count) : customDate
    const later = until !== null && Date.parse(until) > Date.parse(item.paidUntil)

    // Подсказка суммы: за период карточки — как в карточке, за другой срок — пропорционально.
    const cardDays =
        item.periodUnit === 'once' ? null : APPROX_DAYS[item.periodUnit] * item.periodCount
    const suggested = (() => {
        const base = item.amountMinor / 100
        if (!preset || cardDays === null || choice === ownKey) return base
        return Math.round(((base * APPROX_DAYS[preset.unit] * preset.count) / cardDays) * 100) / 100
    })()
    const amount = typedAmount ?? suggested
    const amountNum = typeof amount === 'number' ? amount : Number(String(amount).replace(',', '.'))
    const amountOk = !counted || (amount !== '' && Number.isFinite(amountNum) && amountNum >= 0)
    const rate =
        item.currency !== 'RUB' && item.amountRubTodayMinor !== null && item.amountMinor > 0
            ? item.amountRubTodayMinor / item.amountMinor
            : null
    const sign = CURRENCY_SIGN[item.currency]

    const submit = async () => {
        if (!until || !later || !amountOk) return
        const body: Pick<IWaveBillingExtend, 'period' | 'until'> =
            choice === ownKey && item.periodUnit !== 'once' ? { period: true } : { until }
        setBusy(true)
        try {
            const res = await waveBilling.extend(item.id, {
                ...body,
                count: counted,
                ...(counted ? { amount: amountNum } : {})
            })
            onClose()
            notifyExtended(item.title, res.item.paidUntil, res.payment.id)
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            <Card bg="dark.6" p="sm">
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    <Box miw={0}>
                        <Text c="dimmed" size="xs">
                            {tr('Paid until', 'Оплачено до')}
                        </Text>
                        <Text c="white" fw={600} size="sm">
                            {formatDue(item.paidUntil)}
                        </Text>
                        <Text c={`${DUE_COLOR[item.dueState]}.4`} size="xs">
                            {dueWords(item.paidUntil)}
                        </Text>
                    </Box>
                    <TbArrowNarrowRight
                        color="var(--mantine-color-dimmed)"
                        size={20}
                        style={{ flexShrink: 0 }}
                    />
                    <Box miw={0} ta="right">
                        <Text c="dimmed" size="xs">
                            {tr('Will be paid until', 'Станет до')}
                        </Text>
                        <Text c={later ? 'teal.4' : 'dimmed'} fw={600} size="sm">
                            {until ? formatDue(until) : '—'}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {preset
                                ? `+${preset.label}`
                                : until
                                  ? tr('your date', 'своя дата')
                                  : tr('choose a date', 'выберите дату')}
                        </Text>
                    </Box>
                </Group>
            </Card>

            <div>
                <Text fw={500} mb={6} size="sm">
                    {tr('Extend by', 'На сколько продлить')}
                </Text>
                <Group gap={6}>
                    {presets.map((p) => (
                        <Button
                            color={choice === p.key ? 'cyan' : 'gray'}
                            key={p.key}
                            onClick={() => setChoice(p.key)}
                            size="xs"
                            variant={choice === p.key ? 'light' : 'default'}
                        >
                            {p.label}
                            {p.key === ownKey && item.periodUnit !== 'once'
                                ? ` · ${tr('as the card', 'как в карточке')}`
                                : ''}
                        </Button>
                    ))}
                </Group>
            </div>

            <WaveDateTimeField
                description={
                    choice === 'custom'
                        ? later
                            ? tr(
                                  'Your own date is chosen — the terms above are off.',
                                  'Выбрана своя дата — сроки выше сняты.'
                              )
                            : tr(
                                  'The date must be later than «Paid until».',
                                  'Дата должна быть позже «Оплачено до».'
                              )
                        : tr(
                              'Or set an exact date and time — the terms above will be unselected.',
                              'Или задайте точную дату и время — выбор срока выше снимется.'
                          )
                }
                error={choice === 'custom' && until !== null && !later ? ' ' : undefined}
                label={tr('Or your own date', 'Или своя дата')}
                onChange={(iso) => {
                    setCustomDate(iso)
                    setChoice('custom')
                }}
                value={choice === 'custom' ? customDate : null}
            />

            <Card p="sm" withBorder>
                <Stack gap="xs">
                    <Checkbox
                        checked={counted}
                        label={tr('Count the payment in statistics', 'Учесть оплату в статистике')}
                        onChange={(e) => setCounted(e.currentTarget.checked)}
                    />
                    <Group gap="sm" wrap="nowrap">
                        <NumberInput
                            allowNegative={false}
                            aria-label={tr('Payment amount', 'Сумма оплаты')}
                            decimalScale={2}
                            decimalSeparator=","
                            disabled={!counted || busy}
                            error={counted && !amountOk}
                            hideControls
                            onChange={setTypedAmount}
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
                            {!counted
                                ? tr(
                                      'Only the date changes, the amount is not counted.',
                                      'Меняется только дата, сумма не учитывается.'
                                  )
                                : rate !== null && amountOk
                                  ? `≈ ${rub(Math.round(amountNum * 100 * rate))} ${tr('at the CB rate', 'по курсу ЦБ')} ${rateDayPhrase(rateDate)} (${rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽/${sign})`
                                  : typedAmount === null && choice !== ownKey && choice !== 'custom'
                                    ? tr(
                                          'Recalculated from the card for this term.',
                                          'Пересчитана из карточки на этот срок.'
                                      )
                                    : tr(
                                          'The amount is taken from the card.',
                                          'Сумма подставлена из карточки.'
                                      )}
                        </Text>
                    </Group>
                </Stack>
            </Card>

            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Text c="dimmed" size="xs">
                    {tr(
                        'Goes to the Logs and the payment history.',
                        'Запишется в «Логи» и в историю оплат.'
                    )}
                </Text>
                <Group gap="xs" wrap="nowrap">
                    <Button disabled={busy} onClick={onClose} variant="subtle" w={110}>
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!later || !amountOk}
                        loading={busy}
                        onClick={() => void submit()}
                        variant="soft"
                        w={130}
                    >
                        {tr('Extend', 'Продлить')}
                    </Button>
                </Group>
            </Group>
        </Stack>
    )
}
