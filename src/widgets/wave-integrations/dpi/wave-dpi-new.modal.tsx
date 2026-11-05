import {
    Alert,
    Anchor,
    Button,
    Checkbox,
    Group,
    Loader,
    Modal,
    ScrollArea,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    Text,
    Textarea,
    TextInput
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbInfoCircle, TbPlayerPlay, TbSearch } from 'react-icons/tb'

import {
    DPI_LOCATIONS,
    IDpiRunBody,
    TDpiCheck,
    TDpiLocation,
    TDpiOverview,
    TDpiPop,
    useGetWaveDpiEstimate,
    useGetWaveDpiKeyPreview,
    useGetWaveDpiKeyUser,
    useGetWaveDpiPops,
    waveDpi
} from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import { locationIn, locationName, usd } from './wave-dpi.texts'

/**
 * Wave: окно новой проверки DPI Checker — нода, что проверять (адрес по IP или настоящее подключение по ключу VLESS),
 * страна, точки, цена у самого сервиса до запуска; «Запустить за …». Деньги списываются при запуске; не начатую
 * проверку можно отменить — они вернутся.
 */

type TPoints = 'all' | 'manual' | 'optimal'

export interface IDpiNode {
    address: string
    name: string
    uuid: string
}

const randomId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
              Math.floor(Math.random() * 16).toString(16)
          )

function PointsPicker({
    onChange,
    pops,
    value
}: {
    onChange: (ids: number[]) => void
    pops: TDpiPop[]
    value: number[]
}) {
    const [query, setQuery] = useState('')
    const needle = query.trim().toLowerCase()
    const list = needle
        ? pops.filter((pop) => `${pop.name} ${pop.provider}`.toLowerCase().includes(needle))
        : pops
    const toggle = (id: number) =>
        onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
    return (
        <Stack gap={6}>
            <Group gap="xs" wrap="nowrap">
                <TextInput
                    leftSection={<TbSearch size={15} />}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder={tr('Find a region or operator', 'Найти регион или оператора')}
                    size="xs"
                    style={{ flex: 1 }}
                    value={query}
                />
                <Anchor
                    component="button"
                    fz="xs"
                    onClick={() => onChange(value.length ? [] : pops.map((pop) => pop.id))}
                    type="button"
                >
                    {value.length ? tr('Clear', 'Снять выбор') : tr('Select all', 'Выбрать все')}
                </Anchor>
            </Group>
            <ScrollArea.Autosize mah={180}>
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={4} verticalSpacing={4}>
                    {list.map((pop) => (
                        <Checkbox
                            checked={value.includes(pop.id)}
                            key={pop.id}
                            label={
                                <Text fz="sm">
                                    {pop.name}
                                    {pop.provider ? (
                                        <Text c="dimmed" component="span" fz="xs">
                                            {' '}
                                            · {pop.provider}
                                        </Text>
                                    ) : null}
                                </Text>
                            }
                            onChange={() => toggle(pop.id)}
                            size="xs"
                        />
                    ))}
                </SimpleGrid>
            </ScrollArea.Autosize>
        </Stack>
    )
}

function Body({
    data,
    initial,
    nodes,
    onClose,
    onStarted
}: {
    data: TDpiOverview
    initial: { mode?: 'ip' | 'vpn'; nodeUuid?: null | string }
    nodes: IDpiNode[]
    onClose: () => void
    onStarted: (check: TDpiCheck) => void
}) {
    const [requestId] = useState(randomId)
    const [nodeUuid, setNodeUuid] = useState<null | string>(initial.nodeUuid ?? null)
    const [mode, setMode] = useState<'ip' | 'vpn'>(initial.mode ?? 'ip')
    const [location, setLocation] = useState<TDpiLocation>('russia')
    const [points, setPoints] = useState<TPoints>('optimal')
    const [manual, setManual] = useState<number[]>([])
    const [ownKey, setOwnKey] = useState(false)
    const [key, setKey] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const keyUser = useGetWaveDpiKeyUser()
    const username = keyUser.data?.username ?? null
    const fromUser = mode === 'vpn' && !!username && !ownKey
    const preview = useGetWaveDpiKeyPreview(nodeUuid, fromUser)
    const keyPreview = preview.data ?? null
    const others = useGetWaveDpiPops(location, location !== 'russia')
    const pops: TDpiPop[] = location === 'russia' ? data.pops : (others.data?.pops ?? [])
    const optimal = location === 'russia' ? data.optimal : (others.data?.optimal ?? 10)
    const popIds = points === 'manual' ? manual : points === 'all' ? pops.map((pop) => pop.id) : []

    // Вставленный ключ цену не дёргает на каждый символ: считаем, когда ввод остановился.
    const [typedKey] = useDebouncedValue(key.trim(), 600)
    // Пока вставленный ключ не «устоялся», цена и запуск — ещё по прежнему ключу: запуск ждёт.
    const keySettled = mode !== 'vpn' || fromUser || typedKey === key.trim()
    const keyReady = mode === 'ip' || (fromUser ? !!keyPreview : typedKey.startsWith('vless://'))
    // «Все» при пустом списке точек сервер понял бы как «оптимальные» — цена была бы не за то, что выбрано.
    const pointsReady =
        points === 'manual' ? manual.length > 0 : points === 'all' ? pops.length > 0 : true
    const ready = !!nodeUuid && keyReady && pointsReady
    const body: IDpiRunBody | null = ready
        ? {
              nodeUuid: nodeUuid as string,
              mode,
              ...(mode === 'vpn' && !fromUser ? { key: typedKey } : {}),
              popIds,
              location
          }
        : null
    const estimate = useGetWaveDpiEstimate(body)
    const price = estimate.data ?? null

    const start = async () => {
        if (!body || !keySettled) return
        setBusy(true)
        setError('')
        try {
            onStarted(await waveDpi.start({ ...body, requestId }))
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : String(failure))
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            <Select
                data={nodes.map((node) => ({
                    value: node.uuid,
                    label: `${node.name} · ${node.address}`
                }))}
                label={tr('Node', 'Нода')}
                nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                onChange={setNodeUuid}
                placeholder={tr('Choose a node', 'Выберите ноду')}
                searchable
                value={nodeUuid}
            />

            <Stack gap={6}>
                <Text fw={500} fz="sm">
                    {tr('What to check', 'Что проверять')}
                </Text>
                <SegmentedControl
                    data={[
                        { value: 'ip', label: tr('Address and port · IP', 'Адрес и порт · IP') },
                        { value: 'vpn', label: tr('Connection · VLESS', 'Подключение · VLESS') }
                    ]}
                    fullWidth
                    onChange={(value) => setMode(value as 'ip' | 'vpn')}
                    value={mode}
                />
                <Text c="dimmed" fz={12.5}>
                    {mode === 'ip'
                        ? tr(
                              'Whether the address opens, TLS passes and there is no slowdown. Cheaper.',
                              'Открывается ли адрес, проходит ли TLS, нет ли замедления. Дешевле.'
                          )
                        : tr(
                              'Tries a real VPN connection by the key. The key is not stored in the panel.',
                              'Пробует настоящее VPN-подключение по ключу. Ключ в панели не сохраняется.'
                          )}
                </Text>
            </Stack>

            {mode === 'vpn' &&
                (fromUser ? (
                    <Alert color={keyPreview ? 'gray' : 'orange'} p="xs" variant="light">
                        {!nodeUuid ? (
                            tr(
                                `The key is taken from the subscription of «${username}». Choose a node.`,
                                `Ключ возьмётся из подписки «${username}». Выберите ноду.`
                            )
                        ) : keyPreview ? (
                            <Stack gap={2}>
                                <Text fz="sm">
                                    {tr('Key from the subscription of', 'Ключ из подписки')} «
                                    {keyPreview.username}» · {tr('host', 'хост')} «{keyPreview.host}
                                    »
                                    {keyPreview.shared
                                        ? tr(
                                              ' (shared with other nodes)',
                                              ' (общий с другими нодами)'
                                          )
                                        : ''}
                                </Text>
                                <Text c="dimmed" ff="monospace" fz={12} truncate="end">
                                    {keyPreview.preview}
                                </Text>
                            </Stack>
                        ) : preview.isLoading ? (
                            <Group gap="xs">
                                <Loader size="xs" />
                                {tr(
                                    'Taking the key from the subscription…',
                                    'Беру ключ из подписки…'
                                )}
                            </Group>
                        ) : (
                            ((preview.error as Error | null)?.message ??
                            tr('No key for this node.', 'Ключа для этой ноды нет.'))
                        )}
                        <Anchor
                            component="button"
                            display="block"
                            fz="xs"
                            mt={4}
                            onClick={() => setOwnKey(true)}
                            type="button"
                        >
                            {tr('Paste my own key', 'Вставить свой ключ')}
                        </Anchor>
                    </Alert>
                ) : (
                    <Textarea
                        autosize
                        description={tr(
                            'The key is used for this check only and is not stored.',
                            'Ключ нужен только для этой проверки и не сохраняется.'
                        )}
                        label={tr('VLESS key', 'Ключ VLESS')}
                        maxRows={4}
                        minRows={2}
                        onChange={(event) => setKey(event.currentTarget.value)}
                        placeholder="vless://…"
                        value={key}
                    />
                ))}

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <Select
                    allowDeselect={false}
                    data={DPI_LOCATIONS.map((value) => ({ value, label: locationName(value) }))}
                    label={tr('Country of the check', 'Страна проверки')}
                    onChange={(value) => {
                        setLocation((value ?? 'russia') as TDpiLocation)
                        setManual([])
                    }}
                    value={location}
                />
                <Select
                    allowDeselect={false}
                    data={[
                        {
                            value: 'optimal',
                            label: tr(`Optimal · ${optimal}`, `Оптимальные · ${optimal}`)
                        },
                        {
                            value: 'all',
                            label: tr(
                                `All ${locationIn(location)} · ${pops.length}`,
                                `Все ${locationIn(location)} · ${pops.length}`
                            )
                        },
                        { value: 'manual', label: tr('Choose by hand', 'Выбрать вручную') }
                    ]}
                    label={tr('Which points', 'Какие точки')}
                    onChange={(value) => setPoints((value ?? 'optimal') as TPoints)}
                    value={points}
                />
            </SimpleGrid>
            {points === 'manual' && (
                <PointsPicker onChange={setManual} pops={pops} value={manual} />
            )}

            <Group
                gap="sm"
                justify="space-between"
                p="sm"
                style={{
                    borderRadius: 'var(--mantine-radius-md)',
                    background: 'rgb(255 255 255 / 4%)'
                }}
                wrap="wrap"
            >
                <Stack gap={0}>
                    <Text c="dimmed" fz={12}>
                        {tr('Price', 'Стоимость')}
                    </Text>
                    {!ready ? (
                        <Text c="dimmed" fz="sm">
                            {!nodeUuid
                                ? tr(
                                      'Choose a node — the price appears here.',
                                      'Выберите ноду — цена появится здесь.'
                                  )
                                : mode === 'vpn' && !keyReady
                                  ? tr(
                                        'Paste the key — the price appears here.',
                                        'Вставьте ключ — цена появится здесь.'
                                    )
                                  : points === 'all' && !pops.length
                                    ? tr(
                                          'The points of this country are loading.',
                                          'Точки этой страны ещё загружаются.'
                                      )
                                    : tr('Choose the points.', 'Выберите точки.')}
                        </Text>
                    ) : price ? (
                        <Text c="white" fw={600}>
                            {usd(price.cost)}
                            <Text
                                c={price.affordable ? 'dimmed' : 'red.4'}
                                component="span"
                                fw={400}
                                fz="sm"
                            >
                                {' '}
                                · {tr('on the balance', 'на балансе')} {usd(price.balance)} ·{' '}
                                {price.affordable
                                    ? tr('enough', 'хватит')
                                    : tr('not enough', 'не хватит')}
                                {price.minutes
                                    ? ` · ${tr('up to', 'до')} ${price.minutes} ${tr('min', 'мин')}`
                                    : ''}
                            </Text>
                        </Text>
                    ) : estimate.isError ? (
                        <Text c="red.4" fz="sm">
                            {(estimate.error as Error).message}
                        </Text>
                    ) : (
                        <Group gap="xs">
                            <Loader size="xs" />
                            <Text c="dimmed" fz="sm">
                                {tr('Counting the price…', 'Считаю стоимость…')}
                            </Text>
                        </Group>
                    )}
                </Stack>
            </Group>

            {error && (
                <Alert color="red" icon={<TbInfoCircle size={18} />} variant="light">
                    {error}
                </Alert>
            )}

            <Group gap="sm" justify="flex-end">
                <Button color="gray" disabled={busy} onClick={onClose} variant="subtle">
                    {tr('Cancel', 'Отмена')}
                </Button>
                <Button
                    color="cyan"
                    disabled={!price || !price.affordable || !keySettled}
                    leftSection={<TbPlayerPlay size={16} />}
                    loading={busy}
                    onClick={() => void start()}
                    variant="soft"
                >
                    {price
                        ? `${tr('Run for', 'Запустить за')} ${usd(price.cost)}`
                        : tr('Run', 'Запустить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveDpiNewModal({
    data,
    initial,
    nodes,
    onClose,
    onStarted,
    opened
}: {
    data: TDpiOverview
    initial: { mode?: 'ip' | 'vpn'; nodeUuid?: null | string }
    nodes: IDpiNode[]
    onClose: () => void
    onStarted: (check: TDpiCheck) => void
    opened: boolean
}) {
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
                        {tr('New check', 'Новая проверка')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'The money is charged from the DPI Checker balance at launch. A check that has not started can be cancelled — it returns.',
                            'Деньги списываются с баланса DPI Checker при запуске. Не начатую проверку можно отменить — они вернутся.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {opened && (
                <Body
                    data={data}
                    initial={initial}
                    nodes={nodes}
                    onClose={onClose}
                    onStarted={onStarted}
                />
            )}
        </Modal>
    )
}
