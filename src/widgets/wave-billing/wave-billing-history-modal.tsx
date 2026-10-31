import {
    ActionIcon,
    Box,
    Button,
    Card,
    Group,
    Modal,
    NumberInput,
    Skeleton,
    Stack,
    Text,
    Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbArrowBackUp, TbEdit, TbHistory } from 'react-icons/tb'

import {
    TWaveBillingItem,
    TWaveBillingPayment,
    useGetWaveBillingPayments,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

import { WaveDateTimeField } from './wave-billing-fields'
import { CURRENCY_SIGN, formatDue, money, shortDate, tr } from './wave-billing.texts'

/** Wave: история оплат одной карточки — когда, сколько, по какому курсу; последнюю можно отменить, любую — поправить. */
export function WaveBillingHistoryModal({
    item,
    onClose,
    opened
}: {
    item: null | TWaveBillingItem
    onClose: () => void
    opened: boolean
}) {
    const { data, isLoading } = useGetWaveBillingPayments(opened ? (item?.id ?? null) : null)
    const [editing, setEditing] = useState<null | string>(null)
    const [busy, setBusy] = useState(false)
    const rows = data?.items ?? []

    const undo = async (payment: TWaveBillingPayment) => {
        setBusy(true)
        try {
            await waveBilling.undoPayment(payment.id)
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    return (
        <Modal
            centered
            onClose={onClose}
            opened={opened && item !== null}
            size={580}
            title={
                <BaseOverlayHeader
                    iconColor="cyan"
                    IconComponent={TbHistory}
                    iconVariant="soft"
                    title={`${tr('Payment history', 'История оплат')} «${item?.title ?? ''}»`}
                />
            }
        >
            <Stack gap="sm">
                <Text c="dimmed" mt={-6} size="sm">
                    {tr(
                        'Rubles are at the CB rate on the payment day and are not recalculated later. Only the last extension can be undone.',
                        'Рубли — по курсу ЦБ на день оплаты, потом не пересчитываются. Отменить можно последнее продление.'
                    )}
                </Text>
                {isLoading ? (
                    <>
                        <Skeleton h={56} radius="md" />
                        <Skeleton h={56} radius="md" />
                    </>
                ) : rows.length === 0 ? (
                    <Card p="lg" style={{ borderStyle: 'dashed' }} withBorder>
                        <Text c="dimmed" size="sm" ta="center">
                            {tr(
                                'No extensions yet. They appear after «Extend».',
                                'Продлений пока не было. Они появятся после «Продлить».'
                            )}
                        </Text>
                    </Card>
                ) : (
                    rows.map((payment) =>
                        editing === payment.id ? (
                            <EditRow
                                key={payment.id}
                                onDone={() => setEditing(null)}
                                payment={payment}
                            />
                        ) : (
                            <Card bg="dark.6" key={payment.id} p="sm">
                                <Group gap="sm" justify="space-between" wrap="nowrap">
                                    <Box miw={0}>
                                        <Text fw={500} size="sm" truncate="end">
                                            {shortDate(payment.paidAt)} · {tr('until', 'до')}{' '}
                                            {formatDue(payment.extendedTo)}
                                        </Text>
                                        <Text c="dimmed" size="xs" truncate="end">
                                            {payment.counted
                                                ? `${money(payment.amountMinor, payment.currency)}${
                                                      payment.currency !== 'RUB'
                                                          ? payment.rate > 0
                                                              ? ` = ${money(payment.amountRubMinor, 'RUB')} ${tr('at', 'по')} ${payment.rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`
                                                              : ` · ${tr('the CB rate will be added later', 'курс ЦБ досчитается позже')}`
                                                          : ''
                                                  }`
                                                : tr(
                                                      'Date only, no amount',
                                                      'Только дата, без суммы'
                                                  )}
                                            {payment.actor ? ` · ${payment.actor}` : ''}
                                        </Text>
                                    </Box>
                                    <Group gap={4} wrap="nowrap">
                                        <Tooltip
                                            label={tr(
                                                'Fix the date or amount',
                                                'Поправить дату или сумму'
                                            )}
                                            withArrow
                                        >
                                            <ActionIcon
                                                aria-label={tr(
                                                    'Fix the date or amount',
                                                    'Поправить дату или сумму'
                                                )}
                                                color="gray"
                                                onClick={() => setEditing(payment.id)}
                                                variant="subtle"
                                            >
                                                <TbEdit size={16} />
                                            </ActionIcon>
                                        </Tooltip>
                                        {payment.undoable && (
                                            <Button
                                                color="cyan"
                                                leftSection={<TbArrowBackUp size={14} />}
                                                loading={busy}
                                                onClick={() => void undo(payment)}
                                                size="compact-sm"
                                                variant="subtle"
                                            >
                                                {tr('Undo', 'Отменить')}
                                            </Button>
                                        )}
                                    </Group>
                                </Group>
                            </Card>
                        )
                    )
                )}
                <Group justify="flex-end" mt="xs">
                    <Button color="gray" onClick={onClose} variant="light" w={128}>
                        {tr('Close', 'Закрыть')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}

function EditRow({ onDone, payment }: { onDone: () => void; payment: TWaveBillingPayment }) {
    const [at, setAt] = useState<null | string>(payment.paidAt)
    const [amount, setAmount] = useState<number | string>(payment.amountMinor / 100)
    const [busy, setBusy] = useState(false)
    const value = typeof amount === 'number' ? amount : Number(String(amount).replace(',', '.'))
    const valid = at !== null && Number.isFinite(value) && value >= 0

    const save = async () => {
        if (!valid || !at) return
        if (Date.parse(at) > Date.now() + 60_000) {
            notifications.show({
                color: 'red',
                message: tr(
                    'The payment date cannot be in the future: the rate for it is not known yet.',
                    'Дата оплаты не может быть в будущем: курс на неё ещё неизвестен.'
                )
            })
            return
        }
        setBusy(true)
        try {
            await waveBilling.updatePayment(payment.id, { paidAt: at, amount: value })
            onDone()
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    return (
        <Card p="sm" style={{ borderColor: 'var(--mantine-color-cyan-6)' }} withBorder>
            <Group align="flex-end" gap="xs" wrap="wrap">
                <Box style={{ flex: 1, minWidth: 220 }}>
                    <WaveDateTimeField
                        label={tr('Payment date', 'Дата оплаты')}
                        maxDate={new Date()}
                        onChange={setAt}
                        value={at}
                    />
                </Box>
                <NumberInput
                    allowNegative={false}
                    decimalScale={2}
                    decimalSeparator=","
                    hideControls
                    label={tr('Amount', 'Сумма')}
                    onChange={setAmount}
                    rightSection={
                        <Text c="dimmed" size="sm">
                            {CURRENCY_SIGN[payment.currency]}
                        </Text>
                    }
                    value={amount}
                    w={130}
                />
                <Group gap={6}>
                    <Button color="gray" onClick={onDone} variant="subtle">
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!valid}
                        loading={busy}
                        onClick={() => void save()}
                        variant="soft"
                    >
                        {tr('Save', 'Сохранить')}
                    </Button>
                </Group>
            </Group>
            <Text c="dimmed" mt={6} size="xs">
                {tr(
                    'The date cannot be in the future; the rate is taken for the new date.',
                    'Дата не может быть в будущем; курс возьмётся на новую дату.'
                )}
            </Text>
        </Card>
    )
}
