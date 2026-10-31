import {
    ActionIcon,
    Box,
    Button,
    Card,
    Group,
    Modal,
    MultiSelect,
    NumberInput,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    Textarea,
    TextInput,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { useMemo, useState } from 'react'
import { TbCreditCard, TbPlus } from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'
import { useGetInfraProviders, useGetNodes } from '@shared/api/hooks'
import {
    TWaveBillingCurrency,
    TWaveBillingItem,
    TWaveBillingKind,
    TWaveBillingSummary,
    TWaveBillingUnit,
    WAVE_BILLING_CURRENCIES,
    WAVE_BILLING_KINDS,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

import { WaveDateTimeField } from './wave-billing-fields'
import classes from './wave-billing.module.css'
import {
    CURRENCY_SIGN,
    KIND_HINT,
    KIND_ICON,
    KIND_LABEL,
    PERIOD_PRESETS,
    rateDayPhrase,
    rub,
    tr
} from './wave-billing.texts'
import { WaveProviderAvatar } from './wave-provider-avatar'

const Optional = () => (
    <Text c="dimmed" component="span" fw={400} size="xs">
        {tr('optional', 'необязательно')}
    </Text>
)

const NODE_LABEL = (kind: TWaveBillingKind) =>
    ({
        server: tr('Node', 'Нода'),
        rent: tr('Node', 'Нода'),
        domain: tr('Where it is used', 'Где используется'),
        cert: tr('Where it is deployed', 'Где развёрнут'),
        other: tr('Nodes', 'Ноды')
    })[kind]

const NODE_HINT = (kind: TWaveBillingKind) =>
    ({
        server: tr(
            'The node that runs on this server. The title and provider are taken from it if empty.',
            'Нода, которая работает на этом сервере. Название и провайдер подставятся из неё, если пустые.'
        ),
        rent: tr('The node the rent belongs to.', 'Нода, к которой относится аренда.'),
        domain: tr(
            'Nodes the domain points to. For reference.',
            'Ноды, на которые смотрит домен. Для справки.'
        ),
        cert: tr(
            'Nodes where the certificate lives — that is where to renew it.',
            'Ноды, где лежит сертификат, — там его и продлевать.'
        ),
        other: tr(
            'If the payment belongs to nodes, mark them.',
            'Если оплата относится к нодам — отметьте их.'
        )
    })[kind]

const UNITS = (): { label: string; value: Exclude<TWaveBillingUnit, 'once'> }[] => [
    { value: 'day', label: tr('days', 'дней') },
    { value: 'week', label: tr('weeks', 'недель') },
    { value: 'month', label: tr('months', 'месяцев') },
    { value: 'year', label: tr('years', 'лет') }
]

const REMIND = (): { label: string; value: string }[] => [
    { value: 'default', label: tr('As usual', 'Как обычно') },
    { value: '1', label: tr('1 day before', 'За 1 день') },
    { value: '7', label: tr('7 days before', 'За 7 дней') },
    { value: '14', label: tr('14 days before', 'За 14 дней') }
]

/**
 * Wave: добавить или изменить оплату (как в nodeservice) — что, кто, где, сколько, как часто, до какого числа.
 * Содержимое окна собирается заново при каждом открытии — поля всегда из выбранной оплаты.
 */
export function WaveBillingItemModal({
    item,
    onClose,
    opened,
    rates
}: {
    item: null | TWaveBillingItem
    onClose: () => void
    opened: boolean
    rates: TWaveBillingSummary['rates'] | undefined
}) {
    return (
        <Modal
            centered
            onClose={onClose}
            opened={opened}
            size={720}
            title={
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={TbCreditCard}
                    iconVariant="soft"
                    title={
                        item
                            ? tr('Edit payment', 'Изменить оплату')
                            : tr('New payment', 'Новая оплата')
                    }
                />
            }
        >
            <ItemForm item={item} onClose={onClose} rates={rates} />
        </Modal>
    )
}

function ItemForm({
    item,
    onClose,
    rates
}: {
    item: null | TWaveBillingItem
    onClose: () => void
    rates: TWaveBillingSummary['rates'] | undefined
}) {
    const { data: nodes } = useGetNodes()
    const { data: providers } = useGetInfraProviders()

    const [kind, setKind] = useState<TWaveBillingKind>(item?.kind ?? 'server')
    const [title, setTitle] = useState(item?.title ?? '')
    const [providerUuid, setProviderUuid] = useState<null | string>(item?.providerUuid ?? null)
    const [nodeUuids, setNodeUuids] = useState<string[]>(item?.nodes.map((node) => node.uuid) ?? [])
    const [domain, setDomain] = useState(item?.domain ?? '')
    const [amount, setAmount] = useState<number | string>(item ? item.amountMinor / 100 : '')
    const [currency, setCurrency] = useState<TWaveBillingCurrency>(item?.currency ?? 'RUB')
    const [unit, setUnit] = useState<TWaveBillingUnit>(item?.periodUnit ?? 'month')
    const [count, setCount] = useState(item?.periodCount ?? 1)
    const [custom, setCustom] = useState(
        item
            ? !PERIOD_PRESETS().some(
                  (p) => p.unit === item.periodUnit && p.count === item.periodCount
              )
            : false
    )
    const [paidUntil, setPaidUntil] = useState<null | string>(
        () => item?.paidUntil ?? new Date(Date.now() + 30 * 86_400_000).toISOString()
    )
    const [remind, setRemind] = useState(
        item && item.remindDays !== null ? String(item.remindDays) : 'default'
    )
    const [autoCharge, setAutoCharge] = useState(item?.autoCharge ?? false)
    const [note, setNote] = useState(item?.note ?? '')
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [busy, setBusy] = useState(false)

    const nodeOptions = useMemo(() => {
        const current = (nodes ?? []).map((node) => ({
            value: node.uuid,
            label: node.name,
            countryCode: node.countryCode,
            address: node.address
        }))
        // Удалённые ноды из старой привязки — чтобы не пропали молча.
        const gone = (item?.nodes ?? [])
            .filter((ref) => !current.some((node) => node.value === ref.uuid))
            .map((ref) => ({
                value: ref.uuid,
                label: ref.name,
                countryCode: 'XX',
                address: tr('the node was deleted', 'нода удалена')
            }))
        return [...current, ...gone]
    }, [nodes, item?.nodes])

    const providerOptions = (providers?.providers ?? []).map((provider) => ({
        value: provider.uuid,
        label: provider.name
    }))
    const providerOf = (uuid: null | string) =>
        providers?.providers.find((provider) => provider.uuid === uuid) ?? null

    const single = kind === 'server' || kind === 'rent'
    const amountNum = typeof amount === 'number' ? amount : Number(String(amount).replace(',', '.'))
    const rate = currency === 'RUB' ? null : (rates?.[currency] ?? null)

    const pickSingleNode = (uuid: null | string) => {
        setNodeUuids(uuid ? [uuid] : [])
        const node = nodes?.find((candidate) => candidate.uuid === uuid)
        if (!node) return
        if (!title.trim()) setTitle(node.name)
        if (!providerUuid && node.providerUuid) setProviderUuid(node.providerUuid)
    }

    const submit = async () => {
        const next: Record<string, string> = {}
        if (!title.trim()) next.title = tr('Enter a title', 'Укажите название')
        if (amount === '' || !Number.isFinite(amountNum) || amountNum < 0)
            next.amount = tr(
                'Enter the amount as a number, e.g. 9.50 or 0',
                'Укажите сумму числом, например 9.50 или 0'
            )
        if (!paidUntil) next.paidUntil = tr('Choose the date and time', 'Укажите дату и время')
        setErrors(next)
        if (Object.keys(next).length > 0 || !paidUntil) return
        setBusy(true)
        try {
            await waveBilling.save(item?.id ?? null, {
                kind,
                title: title.trim(),
                providerUuid,
                nodeUuids: single ? nodeUuids.slice(0, 1) : nodeUuids,
                domain: kind === 'domain' || kind === 'cert' ? domain.trim() || null : null,
                amount: amountNum,
                currency,
                periodUnit: unit,
                periodCount: unit === 'once' ? 1 : count,
                paidUntil,
                autoCharge: unit === 'once' ? false : autoCharge,
                remindDays: remind === 'default' ? null : Number(remind),
                note: note.trim() || null
            })
            onClose()
        } catch {
            // Сообщение об ошибке показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    const presetOn = (p: { count: number; unit: TWaveBillingUnit }) =>
        !custom && p.unit === unit && p.count === count
    const periodHint =
        unit === 'once'
            ? tr(
                  'One-time: after the date the card can be extended by days or archived.',
                  'Разовая оплата: после срока карточку можно продлить на дни или убрать в архив.'
              )
            : unit === 'month'
              ? tr(
                    '«Month» — the same day of the next month, as most hosters do.',
                    '«Месяц» — то же число следующего месяца, как у большинства хостеров.'
                )
              : unit === 'day' && count === 30
                ? tr(
                      '«30 days» — exactly 30 days from the payment.',
                      '«30 дней» — ровно 30 суток от оплаты.'
                  )
                : tr(
                      'The next payment is counted from «Paid until».',
                      'Следующая оплата отсчитывается от даты «Оплачено до».'
                  )
    const provider = providerOf(providerUuid)

    return (
        <Stack gap="lg">
            <Text c="dimmed" mt={-6} size="sm">
                {tr(
                    'What we pay for, to whom, how much and until when. Rubles are counted at the Central Bank rate on the payment day.',
                    'Что оплачиваем, кому, сколько и до какого числа. Сумма в рублях считается по курсу ЦБ на день оплаты.'
                )}
            </Text>

            <div>
                <Text fw={500} mb={6} size="sm">
                    {tr('What we pay for', 'Что оплачиваем')}{' '}
                    <Text c="red" component="span">
                        *
                    </Text>
                </Text>
                <SimpleGrid cols={{ base: 3, sm: 5 }} spacing="xs">
                    {WAVE_BILLING_KINDS.map((value) => {
                        const Icon = KIND_ICON[value]
                        return (
                            <UnstyledButton
                                aria-pressed={kind === value}
                                className={classes.kind}
                                data-active={kind === value || undefined}
                                key={value}
                                onClick={() => {
                                    setKind(value)
                                    if (value === 'server' || value === 'rent')
                                        setNodeUuids((prev) => prev.slice(0, 1))
                                }}
                            >
                                <Icon size={18} />
                                {KIND_LABEL(value)}
                            </UnstyledButton>
                        )
                    })}
                </SimpleGrid>
                <Text c="dimmed" mt={6} size="xs">
                    {KIND_HINT(kind)}
                </Text>
            </div>

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <TextInput
                    error={errors.title}
                    label={tr('Title', 'Название')}
                    maxLength={120}
                    onChange={(e) => {
                        setTitle(e.currentTarget.value)
                        setErrors((prev) => ({ ...prev, title: '' }))
                    }}
                    placeholder={
                        kind === 'domain'
                            ? 'example.com'
                            : kind === 'cert'
                              ? '*.example.com'
                              : tr('Finland #01', 'Финляндия #01')
                    }
                    required
                    value={title}
                />
                <Group align="flex-end" gap={8} wrap="nowrap">
                    <Select
                        clearable
                        data={providerOptions}
                        label={
                            <>
                                {tr('Provider', 'Провайдер')} <Optional />
                            </>
                        }
                        leftSection={
                            provider ? (
                                <WaveProviderAvatar provider={provider} size={20} />
                            ) : undefined
                        }
                        nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                        onChange={setProviderUuid}
                        placeholder={tr('No provider', 'Без провайдера')}
                        renderOption={({ option }) => {
                            const found = providerOf(option.value)
                            return (
                                <Group gap={8} wrap="nowrap">
                                    {found && <WaveProviderAvatar provider={found} size={20} />}
                                    <Text size="sm">{option.label}</Text>
                                </Group>
                            )
                        }}
                        searchable
                        style={{ flex: 1 }}
                        value={providerUuid}
                    />
                    <Tooltip label={tr('Add a provider', 'Добавить провайдера')} withArrow>
                        <ActionIcon
                            aria-label={tr('Add a provider', 'Добавить провайдера')}
                            color="gray"
                            onClick={() => showModal('infraBilling_createInfraProviderModal')}
                            size="input-sm"
                            variant="light"
                        >
                            <TbPlus size={18} />
                        </ActionIcon>
                    </Tooltip>
                </Group>
            </SimpleGrid>

            <div>
                {single ? (
                    <Select
                        clearable
                        data={nodeOptions}
                        label={
                            <>
                                {NODE_LABEL(kind)} <Optional />
                            </>
                        }
                        nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                        onChange={pickSingleNode}
                        placeholder={tr('No node', 'Без ноды')}
                        renderOption={({ option }) => {
                            const node = nodeOptions.find((n) => n.value === option.value)
                            return (
                                <Group gap={8} wrap="nowrap">
                                    <CountryFlag countryCode={node?.countryCode ?? 'XX'} />
                                    <Text size="sm">{option.label}</Text>
                                    <Text c="dimmed" ff="monospace" size="xs">
                                        {node?.address}
                                    </Text>
                                </Group>
                            )
                        }}
                        searchable
                        value={nodeUuids[0] ?? null}
                    />
                ) : (
                    <MultiSelect
                        clearable
                        data={nodeOptions}
                        label={
                            <>
                                {NODE_LABEL(kind)} <Optional />
                            </>
                        }
                        maxValues={20}
                        nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                        onChange={setNodeUuids}
                        placeholder={
                            nodeUuids.length ? undefined : tr('Choose nodes', 'Выберите ноды')
                        }
                        searchable
                        value={nodeUuids}
                    />
                )}
                <Text c="dimmed" mt={6} size="xs">
                    {NODE_HINT(kind)}
                </Text>
            </div>

            {(kind === 'domain' || kind === 'cert') && (
                <TextInput
                    autoCapitalize="none"
                    description={
                        kind === 'cert'
                            ? tr(
                                  'The certificate domain. The panel does not renew it — it only reminds.',
                                  'Домен сертификата. Продлевать его панель не умеет — только напомнит.'
                              )
                            : tr(
                                  'Renewed at the registrar, the panel reminds about the date.',
                                  'Продлевается у регистратора, панель напомнит о сроке.'
                              )
                    }
                    ff="monospace"
                    inputWrapperOrder={['label', 'input', 'description', 'error']}
                    label={
                        <>
                            {tr('Domain', 'Домен')} <Optional />
                        </>
                    }
                    onChange={(e) => setDomain(e.currentTarget.value)}
                    placeholder="example.com"
                    spellCheck={false}
                    value={domain}
                />
            )}

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <NumberInput
                    allowNegative={false}
                    decimalScale={2}
                    decimalSeparator=","
                    description={
                        rate && amount !== '' && Number.isFinite(amountNum)
                            ? `≈ ${rub(Math.round(amountNum * 100 * rate))} ${tr('at the CB rate', 'по курсу ЦБ')} ${rateDayPhrase(rates?.date)}`
                            : kind === 'cert'
                              ? tr(
                                    'A free certificate — 0: the reminder still comes.',
                                    'Бесплатный сертификат — 0: напоминание всё равно придёт.'
                                )
                              : tr(
                                    'How much is charged for one period.',
                                    'Сколько списывают за один период.'
                                )
                    }
                    error={errors.amount}
                    hideControls
                    inputWrapperOrder={['label', 'input', 'description', 'error']}
                    label={tr('Amount', 'Сумма')}
                    max={100_000_000}
                    onChange={(value) => {
                        setAmount(value)
                        setErrors((prev) => ({ ...prev, amount: '' }))
                    }}
                    placeholder={kind === 'cert' ? '0' : '9,50'}
                    required
                    rightSection={
                        <Text c="dimmed" size="sm">
                            {CURRENCY_SIGN[currency]}
                        </Text>
                    }
                    thousandSeparator=" "
                    value={amount}
                />
                <div>
                    <Text fw={500} mb={4} size="sm">
                        {tr('Currency', 'Валюта')}{' '}
                        <Text c="red" component="span">
                            *
                        </Text>
                    </Text>
                    <SegmentedControl
                        data={WAVE_BILLING_CURRENCIES.map((value) => ({
                            value,
                            label: CURRENCY_SIGN[value]
                        }))}
                        fullWidth
                        onChange={(value) => setCurrency(value as TWaveBillingCurrency)}
                        value={currency}
                    />
                    <Text c="dimmed" mt={6} size="xs">
                        {currency === 'RUB'
                            ? tr('Rubles — no conversion.', 'Рубли — без пересчёта.')
                            : rate
                              ? `${tr('CB rate', 'Курс ЦБ')} ${rateDayPhrase(rates?.date)}: ${rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`
                              : tr(
                                    'The CB rate is taken at the moment of payment.',
                                    'Курс ЦБ подставится в момент оплаты.'
                                )}
                    </Text>
                </div>
            </SimpleGrid>

            <div>
                <Text fw={500} mb={6} size="sm">
                    {tr('How often to pay', 'Как часто платить')}{' '}
                    <Text c="red" component="span">
                        *
                    </Text>
                </Text>
                <Group gap={6}>
                    {PERIOD_PRESETS().map((preset) => (
                        <Button
                            color={presetOn(preset) ? 'cyan' : 'gray'}
                            key={preset.label}
                            onClick={() => {
                                setCustom(false)
                                setUnit(preset.unit)
                                setCount(preset.count)
                            }}
                            size="xs"
                            variant={presetOn(preset) ? 'light' : 'default'}
                        >
                            {preset.label}
                        </Button>
                    ))}
                    <Button
                        color={custom ? 'cyan' : 'gray'}
                        onClick={() => {
                            setCustom(true)
                            if (unit === 'once') setUnit('day')
                        }}
                        size="xs"
                        variant={custom ? 'light' : 'default'}
                    >
                        {tr('custom…', 'своё…')}
                    </Button>
                </Group>
                {custom && (
                    <Group gap="xs" mt="sm" wrap="nowrap">
                        <Text c="dimmed" size="sm">
                            {tr('Every', 'Каждые')}
                        </Text>
                        <NumberInput
                            allowDecimal={false}
                            allowNegative={false}
                            aria-label={tr('How many', 'Сколько')}
                            hideControls
                            max={1000}
                            min={1}
                            onChange={(value) =>
                                setCount(Math.max(1, Math.min(1000, Number(value) || 1)))
                            }
                            size="xs"
                            value={count}
                            w={72}
                        />
                        <SegmentedControl
                            data={UNITS()}
                            onChange={(value) => setUnit(value as TWaveBillingUnit)}
                            size="xs"
                            value={unit === 'once' ? 'day' : unit}
                        />
                    </Group>
                )}
                <Text c="dimmed" mt={6} size="xs">
                    {periodHint}
                </Text>
            </div>

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <WaveDateTimeField
                    description={tr(
                        'When the next payment is needed. Time matters for daily plans.',
                        'Когда нужна следующая оплата. Время важно для посуточных тарифов.'
                    )}
                    error={errors.paidUntil}
                    label={tr('Paid until', 'Оплачено до')}
                    onChange={(iso) => {
                        setPaidUntil(iso)
                        setErrors((prev) => ({ ...prev, paidUntil: '' }))
                    }}
                    required
                    value={paidUntil}
                />
                <div>
                    <Text fw={500} mb={4} size="sm">
                        {tr('Remind', 'Напомнить')} <Optional />
                    </Text>
                    <SegmentedControl
                        data={REMIND()}
                        fullWidth
                        onChange={setRemind}
                        size="xs"
                        value={remind}
                    />
                    <Text c="dimmed" mt={6} size="xs">
                        {tr(
                            '«As usual» — 3 days before silently and on the due date with sound.',
                            '«Как обычно» — за 3 дня без звука и в день срока со звуком.'
                        )}
                    </Text>
                </div>
            </SimpleGrid>

            {unit !== 'once' && (
                <Card p="sm" withBorder>
                    <Group justify="space-between" wrap="nowrap">
                        <Box>
                            <Text fw={600} size="sm">
                                {tr('Charged automatically', 'Списывается сама')}
                            </Text>
                            <Text c="dimmed" size="xs">
                                {tr(
                                    'Auto-payment at the provider: on the date the panel extends the date and counts the amount itself. No reminders.',
                                    'Автоплатёж у провайдера: в срок панель сама продлит дату и учтёт сумму. Напоминаний не будет.'
                                )}
                            </Text>
                        </Box>
                        <Switch
                            checked={autoCharge}
                            onChange={(e) => setAutoCharge(e.currentTarget.checked)}
                            size="md"
                        />
                    </Group>
                </Card>
            )}

            <Textarea
                autosize
                label={
                    <>
                        {tr('Note', 'Заметка')} <Optional />
                    </>
                }
                maxLength={1000}
                maxRows={5}
                minRows={2}
                onChange={(e) => setNote(e.currentTarget.value)}
                placeholder={tr(
                    'How to pay, account login, contract number…',
                    'Как платить, логин кабинета, номер договора…'
                )}
                value={note}
            />

            <Group gap="sm" justify="space-between" wrap="wrap">
                <Text c="dimmed" size="xs">
                    <Text c="red" component="span" size="xs">
                        *
                    </Text>{' '}
                    {tr(
                        'required fields. Changes go to the Logs.',
                        'обязательные поля. Изменения попадают в «Логи».'
                    )}
                </Text>
                <Group gap="xs">
                    <Button color="gray" disabled={busy} onClick={onClose} variant="subtle" w={128}>
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button
                        color="teal"
                        loading={busy}
                        onClick={() => void submit()}
                        variant="soft"
                        w={128}
                    >
                        {item ? tr('Save', 'Сохранить') : tr('Add', 'Добавить')}
                    </Button>
                </Group>
            </Group>
        </Stack>
    )
}
