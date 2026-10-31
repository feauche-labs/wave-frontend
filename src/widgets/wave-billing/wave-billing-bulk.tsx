import {
    Affix,
    Badge,
    Box,
    Button,
    Checkbox,
    CloseButton,
    Group,
    Modal,
    Paper,
    ScrollArea,
    Stack,
    Text,
    Tooltip,
    Transition
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbCalendarPlus } from 'react-icons/tb'

import { TWaveBillingItem, waveBilling } from '@shared/api/hooks/wave/wave-billing.hooks'

import { WaveBillingIcon } from './wave-billing-card'
import { addPeriod, formatDue, money, paymentsCount, tr } from './wave-billing.texts'

/** Новая дата на период карточки (разовую на период не продлить). */
const nextUntil = (item: TWaveBillingItem) =>
    item.periodUnit === 'once'
        ? null
        : addPeriod(
              new Date(item.paidUntil),
              item.periodUnit,
              item.periodCount,
              item.billingTimeZone,
              item.billingDay
          ).toISOString()

/** Wave: полоса внизу, пока выбраны карточки — как у выбора нод в Ремне. */
export function WaveBillingSelectionBar({
    count,
    onClear,
    onExtend
}: {
    count: number
    onClear: () => void
    onExtend: () => void
}) {
    return (
        <Affix position={{ bottom: 80, right: 20 }} zIndex={100}>
            <Transition mounted={count > 0} transition="slide-up">
                {(styles) => (
                    <Paper p={4} shadow="md" style={{ ...styles, width: 300 }} withBorder>
                        <Paper
                            p="md"
                            style={{
                                borderRadius: 'calc(var(--mantine-radius-default) - 4px)',
                                border: '1px solid var(--mantine-color-dark-5)'
                            }}
                        >
                            <Stack gap="sm">
                                <Group justify="space-between">
                                    <Badge color="shaded-gray" size="lg" variant="soft">
                                        {tr('Selected', 'Выбрано')}: {count}
                                    </Badge>
                                    <Tooltip
                                        label={tr('Clear the selection', 'Снять выбор')}
                                        withArrow
                                    >
                                        <CloseButton onClick={onClear} />
                                    </Tooltip>
                                </Group>
                                <Button
                                    color="teal"
                                    fullWidth
                                    leftSection={<TbCalendarPlus size={18} />}
                                    onClick={onExtend}
                                    variant="soft"
                                >
                                    {tr('Extend by their period', 'Продлить на их период')}
                                </Button>
                            </Stack>
                        </Paper>
                    </Paper>
                )}
            </Transition>
        </Affix>
    )
}

/**
 * Wave: продлить несколько оплат разом — каждую на её период и на сумму из карточки. Разовые пропускаются: у них
 * нет периода.
 */
export function WaveBillingBulkExtendModal({
    items,
    onClose,
    onDone,
    opened
}: {
    items: TWaveBillingItem[]
    onClose: () => void
    onDone: () => void
    opened: boolean
}) {
    const [counted, setCounted] = useState(true)
    const [busy, setBusy] = useState(false)
    const ready = items.filter((item) => item.periodUnit !== 'once')
    const skipped = items.length - ready.length

    const run = async () => {
        setBusy(true)
        let done = 0
        for (const item of ready) {
            try {
                await waveBilling.extend(item.id, {
                    period: true,
                    count: counted,
                    ...(counted ? { amount: item.amountMinor / 100 } : {})
                })
                done += 1
            } catch {
                // Ошибку по этой оплате показал общий обработчик; остальные продлеваем дальше.
            }
        }
        setBusy(false)
        notifications.show({
            color: done === ready.length ? 'teal' : 'yellow',
            title: tr('Extended', 'Продлено'),
            message: `${paymentsCount(done)} ${tr('of', 'из')} ${ready.length}. ${tr('Each can be undone in its payment history.', 'Отменить любую можно в её истории оплат.')}`
        })
        onDone()
    }

    return (
        <Modal
            centered
            onClose={() => !busy && onClose()}
            opened={opened}
            size={560}
            title={tr('Extend several payments', 'Продлить несколько оплат')}
        >
            <Stack gap="md">
                <Text c="dimmed" size="sm">
                    {tr(
                        'Each payment is extended by its own period, counting from its «Paid until».',
                        'Каждая оплата продлится на свой период — от её «Оплачено до».'
                    )}
                </Text>
                <ScrollArea.Autosize mah={320} type="auto">
                    <Stack gap={6}>
                        {items.map((item) => {
                            const until = nextUntil(item)
                            return (
                                <Group
                                    gap="sm"
                                    key={item.id}
                                    p="xs"
                                    style={{
                                        borderRadius: 'var(--mantine-radius-md)',
                                        background: 'var(--mantine-color-dark-6)',
                                        opacity: until ? 1 : 0.6
                                    }}
                                    wrap="nowrap"
                                >
                                    <WaveBillingIcon item={item} size={30} />
                                    <Box miw={0} style={{ flex: 1 }}>
                                        <Text fw={500} size="sm" truncate="end">
                                            {item.title}
                                        </Text>
                                        <Text c="dimmed" size="xs" truncate="end">
                                            {until
                                                ? `${formatDue(item.paidUntil)} → ${formatDue(until)}`
                                                : tr('one-time — skipped', 'разовая — пропустим')}
                                        </Text>
                                    </Box>
                                    <Text fw={600} size="sm">
                                        {money(item.amountMinor, item.currency)}
                                    </Text>
                                </Group>
                            )
                        })}
                    </Stack>
                </ScrollArea.Autosize>
                <Checkbox
                    checked={counted}
                    description={tr(
                        'Amounts from the cards, rubles at the CB rate of today.',
                        'Суммы из карточек, рубли — по курсу ЦБ на сегодня.'
                    )}
                    label={tr('Count the payments in statistics', 'Учесть оплаты в статистике')}
                    onChange={(e) => setCounted(e.currentTarget.checked)}
                />
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    <Text c="dimmed" size="xs">
                        {skipped > 0
                            ? `${tr('One-time ones are skipped', 'Разовые пропустим')}: ${skipped}`
                            : tr(
                                  'Goes to the Logs and payment histories.',
                                  'Запишется в «Логи» и в истории оплат.'
                              )}
                    </Text>
                    <Group gap="xs" wrap="nowrap">
                        <Button disabled={busy} onClick={onClose} variant="subtle" w={110}>
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="teal"
                            disabled={ready.length === 0}
                            loading={busy}
                            onClick={() => void run()}
                            variant="soft"
                        >
                            {tr('Extend', 'Продлить')} {ready.length}
                        </Button>
                    </Group>
                </Group>
            </Stack>
        </Modal>
    )
}
