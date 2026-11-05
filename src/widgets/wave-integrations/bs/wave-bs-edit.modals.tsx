import {
    ActionIcon,
    Alert,
    Button,
    Card,
    Group,
    Loader,
    Modal,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TbAlertTriangle, TbCheck, TbPlus, TbTrash } from 'react-icons/tb'

import {
    IBsExitInput,
    IBsTargetInput,
    TBsChange,
    TBsChangeResult,
    TBsRental,
    TBsVerify,
    TBsWs
} from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { IBsNodeOption } from './wave-bs-check-form'
import { BsExitState } from './wave-bs-parts'
import { failText, privateAddress } from './wave-bs.texts'

/**
 * Wave: правка выходов мостов BS Checker. Список заменяется целиком и только после подтверждения «было → станет»;
 * у точки WebSocket после сохранения она сама проверяет серверы (с панели порт ноды не проверить — он открыт только
 * адресам моста), окно показывает итог и предлагает «Проверить снова» или «Вернуть прежний список».
 */

export interface IBsEditApi {
    executeChange: (id: string) => Promise<TBsChangeResult>
    prepareExits: (
        id: string,
        body: { balancing?: 'sticky' | 'weighted'; exits: IBsExitInput[]; health_check?: string }
    ) => Promise<TBsChange>
    prepareTargets: (id: string, targets: IBsTargetInput[]) => Promise<TBsChange>
    verify: (id: string, changeId: null | string) => Promise<TBsVerify>
}

const MANUAL = '__manual__'

interface IRow {
    backup: boolean
    enabled: boolean
    host: string
    max: string
    port: string
    weight: string
}

const describe = (
    list: { backup?: boolean; enabled?: boolean; host: string; port: number; weight?: number }[],
    nodes: IBsNodeOption[]
) =>
    list
        .map((row) => {
            const node = nodes.find((item) => item.address.toLowerCase() === row.host.toLowerCase())
            const parts = [
                row.backup
                    ? tr('backup', 'запасной')
                    : tr(`weight ${row.weight ?? 1}`, `вес ${row.weight ?? 1}`),
                row.enabled === false ? tr('disabled', 'выключен') : null
            ].filter(Boolean)
            return `${node ? `${node.name} ` : ''}${row.host}:${row.port} (${parts.join(', ')})`
        })
        .join(', ')

type TConfirm = Parameters<typeof modals.openConfirmModal>[0]

/** Что окну правки нужно от стража закрытия: открыть вопрос и сообщить о правках и отправке. */
interface IGuard {
    ask: (props: TConfirm) => void
    onBusy: (value: boolean) => void
    onDirty: (value: boolean) => void
}

/**
 * Закрытие окна правки — кликом мимо, Esc, крестиком или кнопкой «Закрыть». Если в окне есть несохранённые правки,
 * сначала спрашиваем: случайный клик не должен стирать введённое. Пока идёт отправка, окно не закрывается — иначе
 * изменение применится без окна с итогом. Esc ловят все открытые окна разом: пока открыт вопрос из окна правки
 * (ask), само окно на Esc не закрывается — закрывается только вопрос.
 */
function useCloseGuard(onClose: () => void) {
    const dirty = useRef(false)
    const busy = useRef(false)
    const asking = useRef(false)
    const onDirty = useCallback((value: boolean) => {
        dirty.current = value
    }, [])
    const onBusy = useCallback((value: boolean) => {
        busy.current = value
    }, [])
    const ask = useCallback((props: TConfirm) => {
        asking.current = true
        modals.openConfirmModal({
            ...props,
            onClose: () => {
                props.onClose?.()
                // Тот же Esc ещё дойдёт до окна правки — отметку снимаем уже после него.
                window.setTimeout(() => {
                    asking.current = false
                }, 0)
            }
        })
    }, [])
    const close = () => {
        if (asking.current || busy.current) return
        if (!dirty.current) return onClose()
        ask({
            title: tr('Close without saving?', 'Закрыть без сохранения?'),
            children: (
                <Text size="sm">
                    {tr(
                        'The changes in the window will be lost — nothing changes on the point.',
                        'Правки в окне пропадут — на точке всё останется как было.'
                    )}
                </Text>
            ),
            labels: {
                confirm: tr('Close', 'Закрыть'),
                cancel: tr('Back to editing', 'Вернуться к правке')
            },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: onClose
        })
    }
    return { ask, close, onBusy, onDirty }
}

/** Сообщает стражу, есть ли несохранённые правки и идёт ли отправка; при закрытии окна — сбрасывает отметки. */
function useReportGuard(guard: IGuard, dirty: boolean, busy: boolean) {
    const { onBusy, onDirty } = guard
    useEffect(() => onDirty(dirty), [dirty, onDirty])
    useEffect(() => onBusy(busy), [busy, onBusy])
    useEffect(
        () => () => {
            onDirty(false)
            onBusy(false)
        },
        [onBusy, onDirty]
    )
}

/** Вес запасного в окне не правится — отправляем прежний (если он в пределах), иначе 1: лишней правки в истории не будет. */
const backupWeight = (value: string, max: number) => {
    const weight = Number(value)
    return Number.isInteger(weight) && weight >= 1 && weight <= max ? weight : 1
}

/** Выбор ноды для строки: адрес подставляется сам; «Адрес вручную» — вписать. */
function NodePick({
    host,
    nodes,
    onPick
}: {
    host: string
    nodes: IBsNodeOption[]
    onPick: (address: null | string) => void
}) {
    const current = nodes.find((node) => node.address.toLowerCase() === host.trim().toLowerCase())
    return (
        <Select
            allowDeselect={false}
            data={[
                { value: MANUAL, label: tr('Address by hand', 'Адрес вручную') },
                ...nodes.map((node) => ({
                    value: node.uuid,
                    label: `${node.name} · ${node.address}`
                }))
            ]}
            label={tr('Node', 'Нода')}
            onChange={(value) =>
                onPick(
                    value === MANUAL
                        ? null
                        : (nodes.find((node) => node.uuid === value)?.address ?? null)
                )
            }
            searchable
            value={current?.uuid ?? MANUAL}
        />
    )
}

// ── Серверы точки WebSocket ─────────────────────────────────────────────────────────

type TPhase =
    | { kind: 'edit' }
    | { change: TBsChange; kind: 'verify'; result: TBsChangeResult; startedAt: number }

function ExitsBody({
    api,
    guard,
    nodes,
    onClose,
    point
}: {
    api: IBsEditApi
    guard: IGuard
    nodes: IBsNodeOption[]
    onClose: () => void
    point: TBsWs
}) {
    const defaultPort = String(point.exits[0]?.port ?? 443)
    const [rows, setRows] = useState<IRow[]>(
        point.exits.length
            ? point.exits.map((exit) => ({
                  host: exit.host,
                  port: String(exit.port),
                  weight: String(exit.weight ?? 1),
                  max: exit.max_connections ? String(exit.max_connections) : '',
                  backup: exit.backup,
                  enabled: exit.enabled
              }))
            : [{ host: '', port: defaultPort, weight: '1', max: '', backup: false, enabled: true }]
    )
    const [balancing, setBalancing] = useState<'sticky' | 'weighted'>(
        point.balancing === 'sticky' ? 'sticky' : 'weighted'
    )
    const [health, setHealth] = useState(point.health_check ?? 'standard')
    // Снимок списка при открытии: отличается — значит, есть несохранённые правки.
    const [initial] = useState(() => JSON.stringify({ rows, balancing, health }))
    const [touched, setTouched] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [phase, setPhase] = useState<TPhase>({ kind: 'edit' })
    // Одно изменение — одна отправка: двойной клик по «Заменить» второй раз не отправит.
    const sending = useRef(false)
    useReportGuard(
        guard,
        phase.kind === 'edit' && JSON.stringify({ rows, balancing, health }) !== initial,
        busy
    )
    const [verify, setVerify] = useState<null | TBsVerify>(null)
    const [reverted, setReverted] = useState(false)
    const [now, setNow] = useState(() => Date.now())
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

    const fieldError = (row: IRow) => {
        const port = Number(row.port)
        const weight = Number(row.weight)
        const max = row.max.trim() ? Number(row.max) : null
        return {
            host:
                row.host.trim().length < 3
                    ? tr('Enter the server IP or domain', 'Укажите IP или домен сервера')
                    : privateAddress(row.host)
                      ? tr(
                            'A private address — the point cannot reach it',
                            'Частный адрес — точка до него не дотянется'
                        )
                      : null,
            port:
                !Number.isInteger(port) || port < 1 || port > 65_535 || port === 22
                    ? tr('Port — 1 to 65,535, not 22', 'Порт — от 1 до 65 535, не 22')
                    : null,
            weight:
                !row.backup && (!Number.isInteger(weight) || weight < 1 || weight > 100)
                    ? tr('Weight — 1 to 100', 'Вес — от 1 до 100')
                    : null,
            max:
                max !== null && (!Number.isInteger(max) || max < 1 || max > 100_000)
                    ? tr('Limit — 1 to 100,000 or empty', 'Лимит — от 1 до 100 000 или пусто')
                    : null
        }
    }
    const invalid = rows.some((row) => Object.values(fieldError(row)).some(Boolean))
    const update = (index: number, patch: Partial<IRow>) =>
        setRows((list) => list.map((row, at) => (at === index ? { ...row, ...patch } : row)))
    const input = (list: IRow[]): IBsExitInput[] =>
        list.map((row) => ({
            host: row.host.trim(),
            port: Number(row.port),
            weight: row.backup ? backupWeight(row.weight, 100) : Number(row.weight),
            max_connections: row.max.trim() ? Number(row.max) : null,
            backup: row.backup,
            enabled: row.enabled
        }))

    // Итог проверки точкой: раз в 4 секунды, пока не готов, не дольше 90 секунд.
    const startedAt = phase.kind === 'verify' ? phase.startedAt : 0
    const changeId = phase.kind === 'verify' ? phase.change.id : null
    useEffect(() => {
        if (!changeId) return
        let stop = false
        let misses = 0
        const tick = async () => {
            try {
                const next = await api.verify(point.id, changeId)
                if (stop) return
                misses = 0
                setError('')
                setVerify(next)
                setNow(Date.now())
                if (!next.done && Date.now() - startedAt < 90_000)
                    timer.current = setTimeout(() => void tick(), 4_000)
            } catch (failure) {
                if (stop) return
                // Один сбой связи — не повод бросать: ещё три попытки, потом ошибка и «Проверить снова».
                misses++
                if (misses <= 3 && Date.now() - startedAt < 90_000)
                    timer.current = setTimeout(() => void tick(), 4_000)
                else setError(failText(failure))
            }
        }
        void tick()
        return () => {
            stop = true
            if (timer.current) clearTimeout(timer.current)
        }
    }, [api, changeId, point.id, startedAt])

    const send = async (
        list: IBsExitInput[],
        options: { balancing: string; health: string },
        confirm: boolean,
        onSent?: () => void
    ) => {
        setBusy(true)
        setError('')
        try {
            const change = await api.prepareExits(point.id, {
                exits: list,
                balancing: options.balancing as 'sticky' | 'weighted',
                health_check: options.health
            })
            const go = async () => {
                if (sending.current) return
                sending.current = true
                setBusy(true)
                try {
                    const result = await api.executeChange(change.id)
                    onSent?.()
                    setVerify(null)
                    setPhase({ kind: 'verify', change, result, startedAt: Date.now() })
                } catch (failure) {
                    setError(failText(failure))
                } finally {
                    sending.current = false
                    setBusy(false)
                }
            }
            if (!confirm) return void (await go())
            setBusy(false)
            guard.ask({
                title: tr('Replace the point servers?', 'Заменить серверы точки?'),
                children: (
                    <Stack gap={6}>
                        <Text fz="sm">
                            <b>{tr('Now', 'Сейчас')}:</b> {describe(change.before, nodes) || '—'}
                        </Text>
                        <Text fz="sm">
                            <b>{tr('Will be', 'Станет')}:</b> {describe(change.after, nodes)}
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                'New connections go to the new list. After saving, the point checks the servers itself.',
                                'Новые подключения пойдут на новый список. После сохранения точка сама проверит серверы.'
                            )}
                        </Text>
                    </Stack>
                ),
                labels: {
                    confirm: tr('Replace the servers', 'Заменить серверы'),
                    cancel: tr('No', 'Нет')
                },
                centered: true,
                cancelProps: { variant: 'subtle' },
                confirmProps: { color: 'cyan', variant: 'soft' },
                onConfirm: () => void go()
            })
        } catch (failure) {
            setError(failText(failure))
            setBusy(false)
        }
    }

    if (phase.kind === 'verify') {
        const result = phase.result
        const failing = verify?.failing ?? []
        const timedOut = !verify?.done && now - phase.startedAt >= 90_000
        const label = (host: string, port: number) => {
            const node = nodes.find((item) => item.address.toLowerCase() === host.toLowerCase())
            return node ? `${node.name} · ${host}:${port}` : `${host}:${port}`
        }
        return (
            <Stack gap="md">
                {result.status === 'uncertain' ? (
                    <Alert color="yellow" icon={<TbAlertTriangle size={16} />} variant="light">
                        {result.warnings[0] ??
                            tr(
                                'The result of the change is unknown yet.',
                                'Итог изменения пока неизвестен.'
                            )}
                    </Alert>
                ) : (
                    <Text c="dimmed" fz="sm">
                        {tr(
                            'The change is sent to the point — below is the result of its server check.',
                            'Изменение отправлено точке — ниже итог проверки серверов.'
                        )}
                    </Text>
                )}
                <Card p="sm">
                    <Stack gap={4}>
                        {(verify?.exits ?? []).map((exit, index) => (
                            <Group
                                gap="sm"
                                justify="space-between"
                                key={`${exit.host}:${exit.port}`}
                                wrap="nowrap"
                            >
                                <Stack gap={0} miw={0}>
                                    <Text c="white" fz="sm" truncate="end">
                                        {tr(`Server ${index + 1}`, `Сервер ${index + 1}`)} ·{' '}
                                        {label(exit.host, exit.port)}
                                    </Text>
                                    {exit.state === 'down' && exit.hint && (
                                        <Text c="dimmed" fz={12}>
                                            {exit.hint}
                                        </Text>
                                    )}
                                </Stack>
                                {exit.state === 'unknown' && !timedOut ? (
                                    <Group gap={6}>
                                        <Loader size={12} />
                                        <Text c="dimmed" fz={12.5}>
                                            {tr('checking', 'проверяет')}
                                        </Text>
                                    </Group>
                                ) : (
                                    <BsExitState
                                        state={exit.state === 'unknown' ? null : exit.state}
                                    />
                                )}
                            </Group>
                        ))}
                        {!verify && (
                            <Group gap="xs">
                                <Loader size="xs" />
                                <Text c="dimmed" fz="sm">
                                    {tr('Reading the point state…', 'Читаю состояние точки…')}
                                </Text>
                            </Group>
                        )}
                    </Stack>
                </Card>
                <Text c={verify?.done ? (failing.length ? 'red.4' : 'teal.4') : 'dimmed'} fz="sm">
                    {!verify?.done
                        ? timedOut
                            ? tr(
                                  'The point has not given a result for all servers yet — it can take a couple of minutes. The result appears on the point card; you can check again.',
                                  'Точка пока не дала итог по всем серверам — это бывает до пары минут. Итог появится в карточке точки; можно проверить снова.'
                              )
                            : tr(
                                  'Saved. The point checks the servers — usually up to a minute: it connects to each one itself.',
                                  'Сохранено. Точка проверяет серверы — обычно до минуты: она сама подключается к каждому.'
                              )
                        : failing.length
                          ? `${
                                failing.length === verify.total
                                    ? tr(
                                          'No server answers the point.',
                                          'Ни один сервер не отвечает точке.'
                                      )
                                    : failing.length === 1
                                      ? tr(
                                            `The server does not answer the point: ${failing[0]}.`,
                                            `Не отвечает точке: ${failing[0]}.`
                                        )
                                      : tr(
                                            `Servers do not answer the point: ${failing.join(', ')}.`,
                                            `Не отвечают точке: ${failing.join(', ')}.`
                                        )
                            } ${
                                failing.length === verify.total
                                    ? tr(
                                          'Clients cannot connect through the point until at least one server works.',
                                          'Клиенты не смогут подключиться через точку, пока хотя бы один сервер не заработает.'
                                      )
                                    : tr(
                                          'Clients will not get there: the point sends them to the other servers.',
                                          failing.length === 1
                                              ? 'Клиенты на него не попадут: точка отправит их на остальные серверы.'
                                              : 'Клиенты на них не попадут: точка отправит их на остальные серверы.'
                                      )
                            } ${tr(
                                'Usually the node port is closed to the point addresses — the commands are in «Connection settings».',
                                'Обычно порт на ноде закрыт для адресов точки — команды в «Настройках подключения».'
                            )}`
                          : verify.working < verify.total
                            ? tr(
                                  `The point checked the servers — ${verify.working} of ${verify.total} work, the rest are in reserve.`,
                                  `Точка проверила серверы — работают ${verify.working} из ${verify.total}, остальные в резерве.`
                              )
                            : verify.total === 1
                              ? tr(
                                    'The point checked the server — it works.',
                                    'Точка проверила сервер — он работает.'
                                )
                              : tr(
                                    `The point checked the servers — all ${verify.total} work.`,
                                    `Точка проверила серверы — все ${verify.total} работают.`
                                )}
                </Text>
                {error && (
                    <Alert color="red" variant="light">
                        {error}
                    </Alert>
                )}
                <Group gap="sm" justify="flex-end">
                    {result.status === 'uncertain' && (
                        <Button
                            color="gray"
                            loading={busy}
                            onClick={async () => {
                                if (sending.current) return
                                sending.current = true
                                setBusy(true)
                                setError('')
                                try {
                                    const next = await api.executeChange(phase.change.id)
                                    setPhase({ ...phase, result: next, startedAt: Date.now() })
                                } catch (failure) {
                                    setError(failText(failure))
                                } finally {
                                    sending.current = false
                                    setBusy(false)
                                }
                            }}
                            variant="light"
                        >
                            {tr('Get the result of the change', 'Получить итог изменения')}
                        </Button>
                    )}
                    {(failing.length > 0 || timedOut || !!error) && (
                        <Button
                            color="gray"
                            onClick={() => {
                                setError('')
                                setPhase({ ...phase, startedAt: Date.now() })
                            }}
                            variant="light"
                        >
                            {tr('Check again', 'Проверить снова')}
                        </Button>
                    )}
                    {failing.length > 0 && !reverted && (
                        <Button
                            color="orange"
                            loading={busy}
                            onClick={() =>
                                // Откат — один раз; кнопка прячется, только когда откат действительно ушёл.
                                void send(
                                    phase.change.before.map((row) => ({
                                        host: row.host,
                                        port: row.port,
                                        weight: row.weight ?? 1,
                                        max_connections: row.max_connections ?? null,
                                        backup: !!row.backup,
                                        enabled: row.enabled ?? true
                                    })),
                                    {
                                        balancing: point.balancing ?? 'weighted',
                                        health: point.health_check ?? 'standard'
                                    },
                                    true,
                                    () => setReverted(true)
                                )
                            }
                            variant="light"
                        >
                            {tr('Return the previous list', 'Вернуть прежний список')}
                        </Button>
                    )}
                    <Button
                        color="cyan"
                        leftSection={<TbCheck size={16} />}
                        onClick={onClose}
                        variant="soft"
                    >
                        {verify?.done && !failing.length
                            ? tr('Done', 'Готово')
                            : tr('Close', 'Закрыть')}
                    </Button>
                </Group>
                <Text c="dimmed" fz={12}>
                    {failing.length
                        ? reverted
                            ? tr(
                                  'Open the port and check again — it is free.',
                                  'Откройте порт и проверьте снова — это бесплатно.'
                              )
                            : tr(
                                  'Open the port and check again — it is free. Returning the previous list is one more change of 48 a day.',
                                  'Откройте порт и проверьте снова — это бесплатно. Возврат прежнего списка — ещё одно изменение из 48 в сутки.'
                              )
                        : tr(
                              'The window can be closed — the result appears on the point card too.',
                              'Окно можно закрыть — итог появится и в карточке точки.'
                          )}
                </Text>
            </Stack>
        )
    }

    return (
        <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <Stack gap={4}>
                    <Text fw={500} fz="sm">
                        {tr('Distribution', 'Распределение')}
                    </Text>
                    <SegmentedControl
                        data={[
                            { value: 'weighted', label: tr('By weight', 'По весу') },
                            { value: 'sticky', label: tr('Stick the client', 'Закреплять клиента') }
                        ]}
                        fullWidth
                        onChange={(value) => setBalancing(value as 'sticky' | 'weighted')}
                        value={balancing}
                    />
                </Stack>
                <Stack gap={4}>
                    <Text fw={500} fz="sm">
                        {tr('Server check', 'Проверка серверов')}
                    </Text>
                    <SegmentedControl
                        data={[
                            { value: 'fast', label: tr('Fast', 'Быстрая') },
                            { value: 'standard', label: tr('Normal', 'Обычная') },
                            { value: 'tolerant', label: tr('Patient', 'Терпеливая') }
                        ]}
                        fullWidth
                        onChange={setHealth}
                        value={health}
                    />
                </Stack>
            </SimpleGrid>
            <Text c="dimmed" fz={12}>
                {tr(
                    '«Stick the client» — a client keeps one server, backups are not used then. A «Fast» check removes a fallen server sooner, a «Patient» one errs less on short interruptions. Weight — what share of new clients a server gets «By weight»: with weight 2 — twice as many as with 1; 1 to 100. The connection limit — how many clients a server holds at once; empty — no limit. A backup gets clients only when the main ones are unavailable.',
                    '«Закреплять клиента» — клиент держится одного сервера, запасные тогда не используются. «Быстрая» проверка быстрее снимает упавший сервер, «Терпеливая» реже ошибается на коротких перебоях. Вес — какую долю новых клиентов получает сервер при «По весу»: с весом 2 — вдвое больше, чем с весом 1; от 1 до 100. Лимит подключений — сколько клиентов сервер держит одновременно; пусто — без лимита. Запасной получает клиентов, только когда основные недоступны.'
                )}
            </Text>
            {rows.map((row, index) => {
                // Частный адрес подсвечиваем сразу, остальное — после первой попытки сохранить.
                const errors = touched
                    ? fieldError(row)
                    : {
                          host: privateAddress(row.host) ? fieldError(row).host : null,
                          port: null,
                          weight: null,
                          max: null
                      }
                return (
                    <Card key={index} p="sm">
                        <Group justify="space-between" mb={6}>
                            <Text c="white" fw={600} fz="sm">
                                {tr(`Server ${index + 1}`, `Сервер ${index + 1}`)}
                            </Text>
                            <ActionIcon
                                aria-label={tr('Remove', 'Убрать')}
                                color="red"
                                disabled={rows.length === 1}
                                onClick={() =>
                                    setRows((list) => list.filter((_, at) => at !== index))
                                }
                                variant="subtle"
                            >
                                <TbTrash size={16} />
                            </ActionIcon>
                        </Group>
                        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                            <NodePick
                                host={row.host}
                                nodes={nodes}
                                onPick={(address) => update(index, { host: address ?? '' })}
                            />
                            <TextInput
                                error={errors.host}
                                label={tr('Address', 'Адрес')}
                                onChange={(event) =>
                                    update(index, { host: event.currentTarget.value })
                                }
                                value={row.host}
                            />
                            <TextInput
                                error={errors.port}
                                inputMode="numeric"
                                label={tr('Port', 'Порт')}
                                onChange={(event) =>
                                    update(index, {
                                        port: event.currentTarget.value.replace(/\D/g, '')
                                    })
                                }
                                value={row.port}
                            />
                            <TextInput
                                description={
                                    row.backup
                                        ? tr('not needed for a backup', 'запасному не нужен')
                                        : undefined
                                }
                                disabled={row.backup}
                                error={errors.weight}
                                inputMode="numeric"
                                label={tr('Weight', 'Вес')}
                                onChange={(event) =>
                                    update(index, {
                                        weight: event.currentTarget.value.replace(/\D/g, '')
                                    })
                                }
                                value={row.weight}
                            />
                            <TextInput
                                error={errors.max}
                                inputMode="numeric"
                                label={tr('Connection limit', 'Лимит подключений')}
                                onChange={(event) =>
                                    update(index, {
                                        max: event.currentTarget.value.replace(/\D/g, '')
                                    })
                                }
                                placeholder={tr('no limit', 'без лимита')}
                                value={row.max}
                            />
                            <Group gap="lg" mt={{ base: 0, sm: 24 }}>
                                <Switch
                                    checked={row.backup}
                                    disabled={balancing === 'sticky' && !row.backup}
                                    label={tr('Backup', 'Запасной')}
                                    onChange={(event) =>
                                        update(index, { backup: event.currentTarget.checked })
                                    }
                                />
                                <Switch
                                    checked={row.enabled}
                                    label={tr('Enabled', 'Включён')}
                                    onChange={(event) =>
                                        update(index, { enabled: event.currentTarget.checked })
                                    }
                                />
                            </Group>
                        </SimpleGrid>
                    </Card>
                )
            })}
            <Button
                color="gray"
                disabled={rows.length >= 16}
                leftSection={<TbPlus size={16} />}
                onClick={() =>
                    setRows((list) => [
                        ...list,
                        {
                            host: '',
                            port: defaultPort,
                            weight: '1',
                            max: '',
                            backup: false,
                            enabled: true
                        }
                    ])
                }
                variant="light"
            >
                {tr('Add a server', 'Добавить сервер')}
            </Button>
            {touched && invalid && (
                <Text c="red.4" fz="sm">
                    {tr('Fix the fields marked red.', 'Исправьте поля, отмеченные красным.')}
                </Text>
            )}
            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
                    {error}
                </Alert>
            )}
            {/* Подпись — строкой выше, кнопки — справа, как во всех окнах панели. */}
            <Text c="dimmed" fz={12}>
                {tr(
                    'The change is written to the journal. At most 48 changes a day per point.',
                    'Изменение записывается в журнал. Не больше 48 изменений в сутки на точку.'
                )}
            </Text>
            <Group gap="sm" justify="flex-end">
                <Button color="gray" disabled={busy} onClick={onClose} variant="subtle">
                    {tr('Close', 'Закрыть')}
                </Button>
                <Button
                    color="cyan"
                    loading={busy}
                    onClick={() => {
                        setTouched(true)
                        if (!invalid) void send(input(rows), { balancing, health }, true)
                    }}
                    variant="soft"
                >
                    {tr('Save and check', 'Сохранить и проверить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function BsExitsModal({
    api,
    nodes,
    onClose,
    point
}: {
    api: IBsEditApi
    nodes: IBsNodeOption[]
    onClose: () => void
    point: null | TBsWs
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={!!point}
            size={760}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Point servers', 'Серверы точки')} · {point?.name}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'The list is replaced as a whole: up to 16 servers, the port is not 22 and not your VPN port, an enabled main one is needed.',
                            'Список заменяется целиком: до 16 серверов, порт не 22 и не порт вашего VPN, нужен включённый основной.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {point && (
                <ExitsBody
                    api={api}
                    guard={guard}
                    nodes={nodes}
                    onClose={guard.close}
                    point={point}
                />
            )}
        </Modal>
    )
}

// ── Выходные адреса аренды TCP/UDP ──────────────────────────────────────────────────

function TargetsBody({
    api,
    guard,
    nodes,
    onClose,
    rental
}: {
    api: IBsEditApi
    guard: IGuard
    nodes: IBsNodeOption[]
    onClose: () => void
    rental: TBsRental
}) {
    const tcp = rental.proto === 'tcp'
    const max = tcp ? 5 : 2
    const [rows, setRows] = useState(
        rental.targets.map((target) => ({
            host: target.host,
            port: String(target.port),
            weight: String(target.weight),
            backup: target.backup
        }))
    )
    const [touched, setTouched] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [result, setResult] = useState<null | TBsChangeResult>(null)
    const [initial] = useState(() => JSON.stringify(rows))
    // Одно изменение — одна отправка: двойной клик по «Заменить адреса» второй раз не отправит.
    const sending = useRef(false)
    const [changeId, setChangeId] = useState<null | string>(null)

    const fieldError = (row: (typeof rows)[number]) => {
        const port = Number(row.port)
        const weight = Number(row.weight)
        return {
            host:
                row.host.trim().length < 3
                    ? tr('Enter the exit IP or domain', 'Укажите IP или домен выхода')
                    : privateAddress(row.host)
                      ? tr(
                            'A private address — the point cannot reach it',
                            'Частный адрес — точка до него не дотянется'
                        )
                      : null,
            port:
                !Number.isInteger(port) || port < 1 || port > 65_535
                    ? tr('Port — 1 to 65,535', 'Порт — от 1 до 65 535')
                    : null,
            weight:
                !row.backup && (!Number.isInteger(weight) || weight < 1 || weight > 256)
                    ? tr('Weight — 1 to 256', 'Вес — от 1 до 256')
                    : null
        }
    }
    const invalid = rows.some((row) => Object.values(fieldError(row)).some(Boolean))
    const update = (index: number, patch: Partial<(typeof rows)[number]>) =>
        setRows((list) => list.map((row, at) => (at === index ? { ...row, ...patch } : row)))

    useReportGuard(guard, !result && JSON.stringify(rows) !== initial, busy)

    const execute = async (id: string) => {
        if (sending.current) return
        sending.current = true
        setBusy(true)
        try {
            setResult(await api.executeChange(id))
        } catch (failure) {
            setError(failText(failure))
        } finally {
            sending.current = false
            setBusy(false)
        }
    }

    const save = async () => {
        setTouched(true)
        if (invalid) return
        setBusy(true)
        setError('')
        try {
            const change = await api.prepareTargets(
                rental.id,
                rows.map((row) => ({
                    host: row.host.trim(),
                    port: Number(row.port),
                    weight: row.backup ? backupWeight(row.weight, 256) : Number(row.weight),
                    backup: row.backup
                }))
            )
            setBusy(false)
            guard.ask({
                title: tr(
                    'Replace the exit addresses of the point?',
                    'Заменить выходные адреса точки?'
                ),
                children: (
                    <Stack gap={6}>
                        <Text fz="sm">
                            <b>{tr('Now', 'Сейчас')}:</b> {describe(change.before, nodes) || '—'}
                        </Text>
                        <Text fz="sm">
                            <b>{tr('Will be', 'Станет')}:</b> {describe(change.after, nodes)}
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                'Incoming connections go to the new list.',
                                'Входящие подключения пойдут на новый список.'
                            )}
                        </Text>
                    </Stack>
                ),
                labels: {
                    confirm: tr('Replace the addresses', 'Заменить адреса'),
                    cancel: tr('No', 'Нет')
                },
                centered: true,
                cancelProps: { variant: 'subtle' },
                confirmProps: { color: 'cyan', variant: 'soft' },
                onConfirm: () => {
                    setChangeId(change.id)
                    void execute(change.id)
                }
            })
        } catch (failure) {
            setError(failText(failure))
            setBusy(false)
        }
    }

    if (result?.status === 'submitted')
        return (
            <Stack gap="md">
                <Alert color="teal" icon={<TbCheck size={16} />} variant="light">
                    <Text fw={600} fz="sm">
                        {tr('The addresses are saved', 'Адреса сохранены')}
                    </Text>
                    <Text fz="sm">
                        {tr(
                            'The point server applies them in 10–20 seconds — the state is visible on the card.',
                            'Сервер точки применит их за 10–20 секунд — состояние видно в карточке.'
                        )}
                    </Text>
                </Alert>
                {result.warnings.map((warning) => (
                    <Text c="yellow.4" fz="sm" key={warning}>
                        {warning}
                    </Text>
                ))}
                <Group justify="flex-end">
                    <Button color="cyan" onClick={onClose} variant="soft">
                        {tr('Done', 'Готово')}
                    </Button>
                </Group>
            </Stack>
        )

    return (
        <Stack gap="md">
            <Text c="dimmed" fz={12}>
                {tr(
                    'Weight — what share of connections an exit gets: with weight 2 — twice as many as with 1; 1 to 256. A backup gets connections only when the main ones are unavailable.',
                    'Вес — какую долю подключений получает выход: с весом 2 — вдвое больше, чем с весом 1; от 1 до 256. Резервный получает подключения, только когда основные недоступны.'
                )}
            </Text>
            {rows.map((row, index) => {
                const errors = touched
                    ? fieldError(row)
                    : {
                          host: privateAddress(row.host) ? fieldError(row).host : null,
                          port: null,
                          weight: null
                      }
                return (
                    <Card key={index} p="sm">
                        <Group justify="space-between" mb={6}>
                            <Text c="white" fw={600} fz="sm">
                                {tr(`Exit ${index + 1}`, `Выход ${index + 1}`)}
                            </Text>
                            <ActionIcon
                                aria-label={tr('Remove', 'Убрать')}
                                color="red"
                                disabled={rows.length === 1}
                                onClick={() =>
                                    setRows((list) => list.filter((_, at) => at !== index))
                                }
                                variant="subtle"
                            >
                                <TbTrash size={16} />
                            </ActionIcon>
                        </Group>
                        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                            <NodePick
                                host={row.host}
                                nodes={nodes}
                                onPick={(address) => update(index, { host: address ?? '' })}
                            />
                            <TextInput
                                error={errors.host}
                                label={tr('Address', 'Адрес')}
                                onChange={(event) =>
                                    update(index, { host: event.currentTarget.value })
                                }
                                value={row.host}
                            />
                            <TextInput
                                error={errors.port}
                                inputMode="numeric"
                                label={tr('Port', 'Порт')}
                                onChange={(event) =>
                                    update(index, {
                                        port: event.currentTarget.value.replace(/\D/g, '')
                                    })
                                }
                                value={row.port}
                            />
                            <TextInput
                                description={
                                    row.backup
                                        ? tr('not needed for a backup', 'резервному не нужен')
                                        : undefined
                                }
                                disabled={row.backup}
                                error={errors.weight}
                                inputMode="numeric"
                                label={tr('Weight', 'Вес')}
                                onChange={(event) =>
                                    update(index, {
                                        weight: event.currentTarget.value.replace(/\D/g, '')
                                    })
                                }
                                value={row.weight}
                            />
                        </SimpleGrid>
                        <Switch
                            checked={row.backup}
                            label={tr('Backup exit', 'Резервный выход')}
                            mt="xs"
                            onChange={(event) =>
                                update(index, { backup: event.currentTarget.checked })
                            }
                        />
                    </Card>
                )
            })}
            <Button
                color="gray"
                disabled={rows.length >= max}
                leftSection={<TbPlus size={16} />}
                onClick={() =>
                    setRows((list) => [
                        ...list,
                        { host: '', port: list[0]?.port ?? '443', weight: '1', backup: true }
                    ])
                }
                variant="light"
            >
                {tr('Add an exit', 'Добавить выход')}
            </Button>
            {result?.status === 'uncertain' && (
                <Alert color="yellow" icon={<TbAlertTriangle size={16} />} variant="light">
                    {result.warnings[0]}
                </Alert>
            )}
            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
                    {error}
                </Alert>
            )}
            <Text c="dimmed" fz={12}>
                {tr('The change is written to the journal.', 'Изменение записывается в журнал.')}
            </Text>
            <Group gap="sm" justify="flex-end">
                <Group gap="sm">
                    <Button color="gray" disabled={busy} onClick={onClose} variant="subtle">
                        {tr('Close', 'Закрыть')}
                    </Button>
                    {result?.status === 'uncertain' && changeId ? (
                        <Button
                            color="cyan"
                            loading={busy}
                            onClick={() => void execute(changeId)}
                            variant="soft"
                        >
                            {tr('Get the result of the change', 'Получить итог изменения')}
                        </Button>
                    ) : (
                        <Button
                            color="cyan"
                            loading={busy}
                            onClick={() => void save()}
                            variant="soft"
                        >
                            {tr('Save the addresses', 'Сохранить адреса')}
                        </Button>
                    )}
                </Group>
            </Group>
        </Stack>
    )
}

export function BsTargetsModal({
    api,
    nodes,
    onClose,
    rental
}: {
    api: IBsEditApi
    nodes: IBsNodeOption[]
    onClose: () => void
    rental: null | TBsRental
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={!!rental}
            size={680}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Exit addresses', 'Выходные адреса')} ·{' '}
                        {rental?.label || rental?.endpoint}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {rental?.proto === 'udp'
                            ? tr(
                                  `Entry ${rental.endpoint} → your nodes. The list is replaced as a whole: 1 main and 1 backup.`,
                                  `Вход ${rental.endpoint} → ваши ноды. Список заменяется целиком: 1 основной и 1 резервный.`
                              )
                            : tr(
                                  `Entry ${rental?.endpoint ?? ''} → your nodes. The list is replaced as a whole: up to 3 main and 2 backup.`,
                                  `Вход ${rental?.endpoint ?? ''} → ваши ноды. Список заменяется целиком: до 3 основных и 2 резервных.`
                              )}
                    </Text>
                </Stack>
            }
        >
            {rental && (
                <TargetsBody
                    api={api}
                    guard={guard}
                    nodes={nodes}
                    onClose={guard.close}
                    rental={rental}
                />
            )}
        </Modal>
    )
}
