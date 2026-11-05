import {
    Alert,
    Button,
    Chip,
    Group,
    Loader,
    Modal,
    Radio,
    Select,
    SimpleGrid,
    Skeleton,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useMemo, useState } from 'react'
import { TbAlertTriangle, TbPlayerPlay } from 'react-icons/tb'

import {
    IBsPreviewBody,
    TBsConnections,
    TBsPreview,
    TBsRun,
    TBsUnit
} from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsUnitsModal } from './wave-bs-units.modal'
import { credits, failText, formOf, pointsCount, privateAddress } from './wave-bs.texts'

/**
 * Wave: форма проверки BS Checker — нода (или адрес вручную), её подключение из профиля (порт и имена SNI), TCP /
 * ICMP / SNI, точки «оператор × округ»; цена считается сама и бесплатно, платный запуск — только кнопкой.
 */

export interface IBsCheckApi {
    connections: (nodeUuid: string) => Promise<TBsConnections>
    execute: (id: string) => Promise<TBsRun>
    preview: (body: IBsPreviewBody) => Promise<TBsPreview>
    /** Заново прочитать баланс и точки проверки. */
    refresh: () => Promise<unknown>
    /** Запуск по номеру — если он уже ушёл (до запуска сервер отвечает «не найдена»). */
    run: (id: string) => Promise<TBsRun>
}

export interface IBsNodeOption {
    address: string
    name: string
    uuid: string
    /** Отмечена как «сервер белого списка» — в списке первыми. */
    whitelist: boolean
}

export interface IBsCheckInitial {
    host?: string
    nodeUuid?: null | string
    operators?: string[]
    port?: number
    sniHost?: null | string
}

const UNITS_KEY = 'wave-bs-units'
const MANUAL = '__manual__'

const savedUnits = (): string[] => {
    try {
        const value = JSON.parse(localStorage.getItem(UNITS_KEY) ?? '[]') as unknown
        return Array.isArray(value)
            ? value.filter((item): item is string => typeof item === 'string')
            : []
    } catch {
        return []
    }
}

const saveUnits = (keys: string[]) => {
    try {
        localStorage.setItem(UNITS_KEY, JSON.stringify(keys))
    } catch {
        // Хранилище браузера недоступно — выбор просто не запомнится.
    }
}

export function BsCheckForm({
    api,
    balance,
    initial = {},
    nodes,
    onStarted,
    units,
    unitsError
}: {
    api: IBsCheckApi
    balance: null | number
    initial?: IBsCheckInitial
    nodes: IBsNodeOption[]
    onStarted: (run: TBsRun) => void
    units: TBsUnit[]
    unitsError: null | string
}) {
    const isMobile = useIsMobile()
    const [target, setTarget] = useState<null | string>(
        initial.nodeUuid ?? (initial.host ? MANUAL : null)
    )
    const [manualHost, setManualHost] = useState(initial.nodeUuid ? '' : (initial.host ?? ''))
    const [tag, setTag] = useState<null | string>(null)
    const [portText, setPortText] = useState<null | string>(
        initial.port ? String(initial.port) : null
    )
    const [tcp, setTcp] = useState(true)
    const [icmp, setIcmp] = useState(true)
    const [sni, setSni] = useState(!!initial.sniHost)
    const [sniName, setSniName] = useState<null | string>(initial.sniHost ?? null)
    const [operators, setOperators] = useState<string[]>(() => {
        const live = new Set(units.filter((unit) => unit.probeable).map((unit) => unit.op_key))
        return (initial.operators ?? savedUnits()).filter((key) => live.has(key))
    })
    const [unitsOpen, setUnitsOpen] = useState(false)
    const [running, setRunning] = useState(false)
    const [refreshing, setRefreshing] = useState(false)
    const [error, setError] = useState('')

    const node = nodes.find((item) => item.uuid === target) ?? null
    const connections = useQuery({
        queryKey: ['wave-bs-form-connections', node?.uuid ?? null],
        enabled: !!node,
        queryFn: () => api.connections(node!.uuid),
        retry: false,
        staleTime: 60_000
    })
    // Подключение по умолчанию — основное (первое Reality); выбор и порт владельца важнее.
    const connection =
        connections.data?.items.find((item) => item.tag === (tag ?? connections.data?.primary)) ??
        null
    const port = Number(portText ?? connection?.port ?? 443)
    const names = connection?.names ?? []
    const sniHost = sni ? (sniName ?? names[0] ?? '').trim() : ''
    const host = node ? node.address : manualHost.trim()
    const blockedPrivate = !!node && privateAddress(node.address)

    const ready =
        !!host &&
        !blockedPrivate &&
        Number.isInteger(port) &&
        port >= 1 &&
        port <= 65_535 &&
        operators.length > 0 &&
        (tcp || icmp) &&
        (!sni || sniHost.length >= 3)
    const body: IBsPreviewBody | null = ready
        ? {
              host,
              port,
              operators,
              tcp,
              icmp,
              ...(node ? { nodeUuid: node.uuid } : {}),
              ...(sni ? { sniHost } : {})
          }
        : null
    // Ждём полсекунды тишины по строке, а не по объекту: новый объект на каждой отрисовке сбрасывал бы таймер
    // и перерисовывал форму без конца.
    const bodyKey = body ? JSON.stringify(body) : ''
    const [debouncedKey] = useDebouncedValue(bodyKey, 500)
    const debounced = useMemo(
        () => (debouncedKey ? (JSON.parse(debouncedKey) as IBsPreviewBody) : null),
        [debouncedKey]
    )
    const price = useQuery({
        queryKey: ['wave-bs-price', debounced],
        enabled: !!debounced,
        queryFn: () => api.preview(debounced!),
        retry: false,
        staleTime: 240_000
    })
    const settled = debouncedKey === bodyKey
    const preview = settled ? (price.data ?? null) : null
    const affordable = !preview || balance === null || preview.costCredits <= balance

    const run = async () => {
        if (!preview) return
        setRunning(true)
        setError('')
        try {
            onStarted(await api.execute(preview.id))
            void price.refetch()
        } catch (failure) {
            // Связь могла оборваться, когда проверка уже ушла: сначала ищем её по номеру — новая цена дала бы
            // новый номер, и повторное нажатие запустило бы вторую платную проверку.
            const sent = await api.run(preview.id).catch(() => null)
            if (sent) {
                onStarted(sent)
                void price.refetch()
            } else {
                setError(failText(failure))
                void price.refetch()
            }
        } finally {
            setRunning(false)
        }
    }

    const groups = [
        {
            label: tr('Whitelist servers', 'Сервер белого списка'),
            items: nodes.filter((item) => item.whitelist)
        },
        {
            label: tr('Other nodes', 'Остальные ноды'),
            items: nodes.filter((item) => !item.whitelist)
        }
    ].filter((group) => group.items.length)
    const names3 = (list: string[]) =>
        list.length > 3
            ? `${list.slice(0, 3).join(', ')} ${tr(`and ${list.length - 3} more`, `и ещё ${list.length - 3}`)}`
            : list.join(', ')
    const chosen = units.filter((unit) => operators.includes(unit.op_key))
    const chosenOperators = [...new Set(chosen.map((unit) => unit.name))]
    const chosenModes = new Set(chosen.map((unit) => unit.dpi))

    return (
        <Stack gap="md">
            <Select
                data={[
                    {
                        value: MANUAL,
                        label: tr('Enter an IP or a domain by hand', 'Ввести IP или домен вручную')
                    },
                    ...groups.map((group) => ({
                        group: group.label,
                        items: group.items.map((item) => ({
                            value: item.uuid,
                            label: `${item.name} · ${item.address}`
                        }))
                    }))
                ]}
                description={tr(
                    'Whitelist servers go first. You can enter an address by hand.',
                    'Ноды с отметкой «Сервер белого списка» — первыми. Можно ввести адрес вручную.'
                )}
                label={tr('What to check', 'Что проверяем')}
                nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                onChange={(value) => {
                    setTarget(value)
                    setTag(null)
                    setPortText(null)
                    setSniName(null)
                    if (value === MANUAL) setManualHost('')
                }}
                placeholder={tr('Choose a node', 'Выберите ноду')}
                searchable
                value={target}
            />

            {target === MANUAL && (
                <TextInput
                    label={tr('IP or domain', 'IP или домен')}
                    onChange={(event) => setManualHost(event.currentTarget.value)}
                    placeholder="8.8.8.8 · example.com"
                    value={manualHost}
                />
            )}

            {blockedPrivate && (
                <Alert color="yellow" icon={<TbAlertTriangle size={16} />} p="xs" variant="light">
                    {tr(
                        'The node has a private address — BS Checker checks only public ones.',
                        'У ноды частный адрес — BS Checker проверяет только публичные.'
                    )}
                </Alert>
            )}

            {node && !blockedPrivate && (
                <Stack gap={6}>
                    <Group gap="xs">
                        <Text fw={500} fz="sm">
                            {tr('Node connection', 'Подключение ноды')}
                        </Text>
                        <Text c="dimmed" fz={12}>
                            {tr('from the Remnawave profile', 'из профиля Remnawave')}
                        </Text>
                    </Group>
                    {connections.isLoading ? (
                        <Skeleton h={52} radius="md" />
                    ) : connections.data?.items.length ? (
                        <Radio.Group
                            onChange={(value) => {
                                setTag(value)
                                setPortText(null)
                                setSniName(null)
                            }}
                            value={connection?.tag ?? null}
                        >
                            <Stack gap={6}>
                                {connections.data.items.map((item) => (
                                    <Radio.Card key={item.tag} p="xs" radius="md" value={item.tag}>
                                        <Group gap="sm" wrap="nowrap">
                                            <Radio.Indicator />
                                            <Stack gap={0} miw={0}>
                                                <Text c="white" fz="sm" truncate="end">
                                                    {item.tag} · {tr('port', 'порт')} {item.port}
                                                </Text>
                                                <Text c="dimmed" fz={12} truncate="end">
                                                    {[
                                                        item.protocol.toUpperCase(),
                                                        item.security && item.security !== 'none'
                                                            ? item.security
                                                            : null,
                                                        item.network,
                                                        item.names.length > 1
                                                            ? tr(
                                                                  `${item.names.length} SNI names`,
                                                                  `${item.names.length} ${formOf(item.names.length, ['имя', 'имени', 'имён'])} SNI`
                                                              )
                                                            : item.names[0]
                                                              ? `SNI ${item.names[0]}`
                                                              : tr('no SNI name', 'без имени SNI')
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </Text>
                                            </Stack>
                                        </Group>
                                    </Radio.Card>
                                ))}
                            </Stack>
                        </Radio.Group>
                    ) : (
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                'The node connections could not be read from Remnawave — enter the port and the SNI name yourself.',
                                'Подключения ноды из Remnawave прочитать не удалось — порт и имя SNI впишите сами.'
                            )}
                        </Text>
                    )}
                </Stack>
            )}

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <TextInput
                    inputMode="numeric"
                    label={tr('Port', 'Порт')}
                    maxLength={5}
                    onChange={(event) => {
                        setPortText(event.currentTarget.value.replace(/\D/g, ''))
                        setTag(null)
                    }}
                    value={portText ?? String(connection?.port ?? 443)}
                />
                <Stack gap={4}>
                    <Text fw={500} fz="sm">
                        {tr('Checks', 'Проверки')}
                    </Text>
                    <Group gap="xs">
                        <Chip checked={tcp} onChange={setTcp} size="sm" variant="light">
                            TCP
                        </Chip>
                        <Chip checked={icmp} onChange={setIcmp} size="sm" variant="light">
                            ICMP
                        </Chip>
                        <Chip checked={sni} onChange={setSni} size="sm" variant="light">
                            SNI
                        </Chip>
                    </Group>
                </Stack>
            </SimpleGrid>

            {sni &&
                (names.length ? (
                    <Select
                        allowDeselect={false}
                        data={[...names, ...(sniName && !names.includes(sniName) ? [sniName] : [])]}
                        label={tr('SNI name', 'Имя для SNI')}
                        onChange={setSniName}
                        searchable
                        value={sniName ?? names[0]}
                    />
                ) : (
                    <TextInput
                        label={tr('SNI name', 'Имя для SNI')}
                        onChange={(event) => setSniName(event.currentTarget.value)}
                        placeholder="example.com"
                        value={sniName ?? ''}
                    />
                ))}

            <Group
                gap="sm"
                justify="space-between"
                p="sm"
                style={{
                    borderRadius: 'var(--mantine-radius-md)',
                    background: 'rgb(255 255 255 / 4%)'
                }}
                wrap="nowrap"
            >
                <Stack gap={0} miw={0}>
                    <Text c="dimmed" fz={12}>
                        {tr('Points · operator × district', 'Точки · оператор × округ')}
                    </Text>
                    <Text c="white" fz="sm" truncate="end">
                        {operators.length
                            ? `${pointsCount(operators.length)} · ${names3(chosenOperators)} · ${
                                  chosenModes.size > 1
                                      ? tr(
                                            'with and without the whitelist',
                                            'с белым списком и без'
                                        )
                                      : chosenModes.has('on')
                                        ? tr('only with the whitelist', 'только с белым списком')
                                        : tr(
                                              'only without the whitelist',
                                              'только без белого списка'
                                          )
                              }`
                            : tr('No points chosen', 'Точки не выбраны')}
                    </Text>
                </Stack>
                <Button color="gray" onClick={() => setUnitsOpen(true)} size="xs" variant="light">
                    {tr('Choose', 'Выбрать')}
                </Button>
            </Group>
            {unitsError && (
                <Group gap="xs" justify="space-between" wrap="nowrap">
                    <Text c="yellow.4" fz={12.5} miw={0}>
                        {unitsError}
                    </Text>
                    <Button
                        color="gray"
                        loading={refreshing}
                        onClick={() => {
                            setRefreshing(true)
                            void api.refresh().finally(() => setRefreshing(false))
                        }}
                        size="xs"
                        style={{ flexShrink: 0 }}
                        variant="light"
                    >
                        {tr('Refresh', 'Обновить')}
                    </Button>
                </Group>
            )}

            <Group gap="sm" justify="space-between" wrap={isMobile ? 'wrap' : 'nowrap'}>
                <Text c={price.isError ? 'red.4' : 'dimmed'} fz="sm" miw={0}>
                    {!ready ? (
                        !host ? (
                            tr(
                                'Choose a node or an address — the price appears here.',
                                'Выберите ноду или адрес — цена появится здесь.'
                            )
                        ) : !operators.length ? (
                            tr(
                                'Choose the points — the price appears here.',
                                'Выберите точки — цена появится здесь.'
                            )
                        ) : blockedPrivate ? (
                            tr(
                                'A private address cannot be checked — choose a node with a public address or enter one by hand.',
                                'Частный адрес не проверить — выберите ноду с публичным адресом или впишите адрес вручную.'
                            )
                        ) : !(tcp || icmp) ? (
                            tr(
                                'Turn on TCP or ICMP — SNI is checked in addition.',
                                'Включите TCP или ICMP — SNI проверяется в дополнение.'
                            )
                        ) : !Number.isInteger(port) || port < 1 || port > 65_535 ? (
                            tr('Enter a port from 1 to 65,535.', 'Укажите порт от 1 до 65 535.')
                        ) : (
                            tr('Enter the SNI name.', 'Укажите имя SNI.')
                        )
                    ) : price.isError ? (
                        (price.error as Error).message
                    ) : preview ? (
                        <>
                            <Text c="white" component="span" fw={600}>
                                {credits(preview.costCredits)}
                            </Text>
                            {preview.discountPct
                                ? ` (${tr('discount', 'скидка')} ${preview.levelName ?? ''} −${preview.discountPct} %)`
                                : ''}
                            {balance !== null
                                ? ` · ${tr('on the balance', 'на балансе')} ${credits(balance)}`
                                : ''}
                            {' · '}
                            {tr('the estimate is free', 'расчёт бесплатный')}
                        </>
                    ) : (
                        <Group component="span" gap={6}>
                            <Loader size="xs" />
                            {tr('Counting the price…', 'Считаю стоимость…')}
                        </Group>
                    )}
                </Text>
                <Button
                    color="cyan"
                    disabled={!preview || !affordable || running}
                    fullWidth={isMobile}
                    leftSection={<TbPlayerPlay size={16} />}
                    loading={running}
                    onClick={() => void run()}
                    style={{ flexShrink: 0 }}
                    variant="soft"
                >
                    {preview
                        ? `${tr('Run for', 'Запустить за')} ${credits(preview.costCredits)}`
                        : tr('Run', 'Запустить')}
                </Button>
            </Group>
            {!affordable && (
                <Text c="red.4" fz={12.5}>
                    {tr('Not enough credits on the balance.', 'Не хватает кредитов на балансе.')}
                </Text>
            )}
            {running && (
                <Text c="dimmed" fz={12.5}>
                    {tr(
                        'The check is running — usually a few seconds, up to a couple of minutes.',
                        'Проверка идёт — обычно несколько секунд, бывает до пары минут.'
                    )}
                </Text>
            )}
            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
                    {error}
                </Alert>
            )}

            <BsUnitsModal
                onClose={() => setUnitsOpen(false)}
                onDone={(keys) => {
                    setOperators(keys)
                    saveUnits(keys)
                }}
                opened={unitsOpen}
                units={units}
                value={operators}
            />
        </Stack>
    )
}

/** Форма проверки в окне — для видов страницы, где проверка не на первом экране. */
export function BsCheckModal({
    onClose,
    opened,
    ...props
}: Parameters<typeof BsCheckForm>[0] & { onClose: () => void; opened: boolean }) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={680}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('BS Checker check', 'Проверка BS Checker')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Does the node pass the whitelists of mobile operators. The price is visible before the run.',
                            'Проходит ли нода белые списки мобильных операторов. Цена видна до запуска.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {opened && <BsCheckForm {...props} />}
        </Modal>
    )
}
