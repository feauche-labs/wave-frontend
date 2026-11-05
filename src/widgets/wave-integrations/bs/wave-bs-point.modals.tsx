import {
    ActionIcon,
    Alert,
    Box,
    Button,
    Card,
    Code,
    CopyButton,
    Group,
    Loader,
    Modal,
    ScrollArea,
    Stack,
    Text,
    Tooltip
} from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useEffect, useState } from 'react'
import { PiCheck, PiCopy } from 'react-icons/pi'

import {
    TBsConnect,
    TBsHistoryItem,
    TBsRental,
    TBsRentalCheck
} from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsExitState } from './wave-bs-parts'
import { failText, probeErrorText, until } from './wave-bs.texts'

/**
 * Wave: окна точек BS Checker — настройки подключения точки WebSocket (секреты: путь работает как пароль), история
 * точки и «Проверить с точки» для аренды TCP/UDP.
 */

export interface IBsPointApi {
    connect: (id: string) => Promise<TBsConnect>
    history: (kind: 'rental' | 'ws', id: string) => Promise<TBsHistoryItem[]>
    rentalCheck: (id: string) => Promise<TBsRentalCheck>
    rentalCheckResult: (id: string, checkId: string) => Promise<TBsRentalCheck>
}

function Copy({ value }: { value: string }) {
    return (
        <CopyButton timeout={1500} value={value}>
            {({ copied, copy }) => (
                <Tooltip
                    label={copied ? tr('Copied', 'Скопировано') : tr('Copy', 'Копировать')}
                    withArrow
                >
                    <ActionIcon
                        color={copied ? 'teal' : 'gray'}
                        onClick={copy}
                        size="sm"
                        variant="subtle"
                    >
                        {copied ? <PiCheck size={14} /> : <PiCopy size={14} />}
                    </ActionIcon>
                </Tooltip>
            )}
        </CopyButton>
    )
}

function Field({ label, value }: { label: string; value: null | string | undefined }) {
    if (!value) return null
    return (
        <Group gap="sm" justify="space-between" py={3} wrap="nowrap">
            <Text c="dimmed" fz={12.5} style={{ flexShrink: 0 }} w={96}>
                {label}
            </Text>
            <Group gap={4} miw={0} wrap="nowrap">
                <Text c="white" ff="monospace" fz={12.5} style={{ wordBreak: 'break-all' }}>
                    {value}
                </Text>
                <Copy value={value} />
            </Group>
        </Group>
    )
}

/** Скрипт или команда: строка или по инструментам (ufw, nftables, firewalld, outside). */
function Commands({ title, value }: { title: string; value: unknown }) {
    if (!value) return null
    const items: [string, string][] =
        typeof value === 'string'
            ? [['', value]]
            : Object.entries(value as Record<string, unknown>).flatMap(([tool, text]) =>
                  typeof text === 'string' && text ? [[tool, text] as [string, string]] : []
              )
    if (!items.length) return null
    const toolName = (tool: string) =>
        tool === 'outside'
            ? tr(
                  'From another computer — the port must not answer',
                  'С другого компьютера — порт не должен отвечать'
              )
            : tool
    return (
        <Stack gap={4}>
            <Text c="dimmed" fw={600} fz={12}>
                {title}
            </Text>
            {items.map(([tool, text]) => (
                <Box key={tool || 'command'}>
                    {tool && (
                        <Text c="dimmed" fz={11.5} mb={2}>
                            {toolName(tool)}
                        </Text>
                    )}
                    <Group align="flex-start" gap={4} wrap="nowrap">
                        <Code
                            block
                            style={{
                                flex: 1,
                                minWidth: 0,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-all'
                            }}
                        >
                            {text}
                        </Code>
                        <Copy value={text} />
                    </Group>
                </Box>
            ))}
        </Stack>
    )
}

function ConnectBody({ data }: { data: TBsConnect }) {
    const host = data.host
    const alpn = Array.isArray(host?.alpn) ? host.alpn.join(', ') : (host?.alpn ?? null)
    const mux =
        host?.mux && typeof host.mux === 'object' ? (host.mux as Record<string, unknown>) : null
    const inbound =
        data.inbound_ready && data.inbound ? JSON.stringify(data.inbound, null, 2) : null
    return (
        <Stack gap="md">
            <Alert color="yellow" p="xs" variant="light">
                {tr(
                    'Point secrets: the path works as a password, the inbound holds the certificate key. Do not send them to anyone.',
                    'Секреты точки: путь работает как пароль, в inbound — ключ сертификата. Никому не пересылайте.'
                )}
            </Alert>
            <Card p="sm">
                <Text c="white" fw={600} fz="sm" mb={4}>
                    {tr('Client connection', 'Подключение клиента')}
                </Text>
                <Field
                    label={tr('Address', 'Адрес')}
                    value={
                        host?.address
                            ? `${host.address}${host.port ? `:${host.port}` : ''}`
                            : data.address
                    }
                />
                <Field label={tr('Security', 'Защита')} value={host?.security} />
                <Field label={tr('Transport', 'Транспорт')} value={host?.network} />
                <Field label="SNI" value={host?.sni} />
                <Field label="Host" value={host?.host} />
                <Field label={tr('Path', 'Путь')} value={host?.path} />
                <Field label="ALPN" value={alpn} />
                <Field label={tr('Fingerprint', 'Отпечаток')} value={host?.fingerprint} />
                {mux && (
                    <Field
                        label={tr('Multiplexing', 'Мультиплекс')}
                        value={
                            mux.enabled
                                ? tr(
                                      `on, ${String(mux.concurrency ?? '')} streams`,
                                      `включено, потоков ${String(mux.concurrency ?? '')}`
                                  )
                                : tr('off', 'выключено')
                        }
                    />
                )}
            </Card>
            <Card p="sm">
                <Text c="white" fw={600} fz="sm" mb={4}>
                    {tr('Inbound for Xray on your server', 'Inbound для Xray на вашем сервере')}
                </Text>
                {inbound ? (
                    <Stack gap={4}>
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                `Port ${data.inbound_port ?? '—'}: paste it into the Xray config`,
                                `Порт ${data.inbound_port ?? '—'}: вставьте в конфиг Xray`
                            )}
                        </Text>
                        <Group align="flex-start" gap={4} wrap="nowrap">
                            <ScrollArea.Autosize mah={240} style={{ flex: 1, minWidth: 0 }}>
                                <Code block>{inbound}</Code>
                            </ScrollArea.Autosize>
                            <Copy value={inbound} />
                        </Group>
                    </Stack>
                ) : (
                    <Text c="dimmed" fz={12.5}>
                        {data.inbound_wait === 'cert'
                            ? tr(
                                  'Not ready yet — waiting for the certificate.',
                                  'Ещё не готов — ждёт выпуска сертификата.'
                              )
                            : data.inbound_wait === 'exit'
                              ? tr(
                                    'Not ready yet — an enabled server in the exits is needed.',
                                    'Ещё не готов — нужен включённый сервер в выходах.'
                                )
                              : tr(
                                    'Not ready yet — wait a few minutes.',
                                    'Ещё не готов — подождите несколько минут.'
                                )}
                    </Text>
                )}
            </Card>
            {(data.firewall?.by_port.length ?? 0) > 0 && (
                <Card p="sm">
                    <Text c="white" fw={600} fz="sm" mb={2}>
                        {tr(
                            'Open the port only to the point addresses',
                            'Открыть порт только адресам точки'
                        )}
                    </Text>
                    <Text c="dimmed" fz={12} mb="xs">
                        {tr(
                            `Bridge addresses: ${data.bridges.join(', ') || '—'}`,
                            `Адреса моста: ${data.bridges.join(', ') || '—'}`
                        )}
                    </Text>
                    <Stack gap="md">
                        {data.firewall?.by_port.map((rule) => (
                            <Stack gap="xs" key={rule.port}>
                                <Text c="cyan.4" fw={600} fz="sm">
                                    {tr('Port', 'Порт')} {rule.port}
                                </Text>
                                <Commands
                                    title={tr(
                                        'Close the port to everyone except the bridge',
                                        'Закрыть порт всем, кроме моста'
                                    )}
                                    value={{ ufw: rule.ufw, nftables: rule.nftables }}
                                />
                                <Commands
                                    title={tr(
                                        'Only allow (if the port is already closed by default)',
                                        'Только разрешить (если порт уже закрыт по умолчанию)'
                                    )}
                                    value={rule.allow}
                                />
                                <Commands title={tr('Check', 'Проверка')} value={rule.check} />
                                <Commands title={tr('Roll back', 'Откат')} value={rule.rollback} />
                            </Stack>
                        ))}
                    </Stack>
                </Card>
            )}
            {data.cert?.expires_at && (
                <Text c="dimmed" fz={12.5}>
                    {tr('Certificate', 'Сертификат')} {until(data.cert.expires_at)}
                    {data.cert.names?.length ? ` · ${data.cert.names.join(', ')}` : ''}
                </Text>
            )}
            <Text c="dimmed" fz={12}>
                {tr(
                    'Viewing the settings is written to the journal.',
                    'Просмотр настроек записан в журнал.'
                )}
            </Text>
        </Stack>
    )
}

export function BsConnectModal({
    api,
    name,
    onClose,
    pointId
}: {
    api: IBsPointApi
    name: string
    onClose: () => void
    pointId: null | string
}) {
    const isMobile = useIsMobile()
    const query = useQuery({
        queryKey: ['wave-bs-connect-modal', pointId],
        enabled: !!pointId,
        queryFn: () => api.connect(pointId!),
        gcTime: 0,
        staleTime: 0,
        retry: false
    })
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={!!pointId}
            size={720}
            title={
                <Text c="white" fw={700}>
                    {tr('Connection settings', 'Настройки подключения')} · {name}
                </Text>
            }
        >
            {query.data ? (
                <ConnectBody data={query.data} />
            ) : query.isError ? (
                <Alert color="red" variant="light">
                    {failText(query.error)}
                </Alert>
            ) : (
                <Group justify="center" py="xl">
                    <Loader color="cyan" size="sm" />
                </Group>
            )}
        </Modal>
    )
}

const TONE: Record<string, string> = {
    ok: 'teal',
    acc: 'cyan',
    warn: 'yellow',
    crit: 'red',
    muted: 'gray'
}

export function BsHistoryModal({
    api,
    onClose,
    point
}: {
    api: IBsPointApi
    onClose: () => void
    point: null | { id: string; kind: 'rental' | 'ws'; title: string }
}) {
    const isMobile = useIsMobile()
    const query = useQuery({
        queryKey: ['wave-bs-point-history-modal', point?.kind, point?.id],
        enabled: !!point,
        queryFn: () => api.history(point!.kind, point!.id),
        staleTime: 0
    })
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={!!point}
            size={640}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Point history', 'История точки')} · {point?.title}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Changes, server checks and views made through the panel — newest first.',
                            'Изменения, проверки серверов и просмотры через панель — новые сверху.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {query.isLoading ? (
                <Group justify="center" py="xl">
                    <Loader color="cyan" size="sm" />
                </Group>
            ) : query.isError ? (
                // Сбой — словами, а не «пока ничего не записано».
                <Alert color="red" variant="light">
                    {failText(query.error)}
                </Alert>
            ) : query.data?.length ? (
                <Stack gap={0}>
                    {query.data.map((item, index) => (
                        <Group
                            align="flex-start"
                            gap="sm"
                            key={`${item.at}-${index}`}
                            py={8}
                            wrap="nowrap"
                        >
                            <Box
                                h={8}
                                mt={6}
                                style={{
                                    borderRadius: 4,
                                    flexShrink: 0,
                                    background: `var(--mantine-color-${TONE[item.tone] ?? 'gray'}-6)`
                                }}
                                w={8}
                            />
                            <Stack gap={0} miw={0} style={{ flex: 1 }}>
                                <Group
                                    gap="sm"
                                    justify="space-between"
                                    wrap={isMobile ? 'wrap' : 'nowrap'}
                                >
                                    <Text c="white" fz="sm">
                                        {item.title}
                                    </Text>
                                    <Text c="dimmed" fz={12} style={{ flexShrink: 0 }}>
                                        {when(Date.parse(item.at))}
                                    </Text>
                                </Group>
                                <Text c="dimmed" fz={12.5}>
                                    {[item.detail, item.by ?? tr('panel', 'панель')]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </Text>
                            </Stack>
                        </Group>
                    ))}
                </Stack>
            ) : (
                <Stack gap={4} py="md">
                    <Text c="white" fw={600} fz="sm">
                        {tr('Nothing recorded yet', 'Пока ничего не записано')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Exit changes, server checks by the point, server failures noticed by the panel and views of the connection settings get here.',
                            'Сюда попадают изменения выходов, итоги проверки серверов точкой, сбои серверов, замеченные панелью, и просмотры настроек подключения.'
                        )}
                    </Text>
                </Stack>
            )}
            <Text c="dimmed" fz={12} mt="sm">
                {tr('Kept for 90 days.', 'Хранится 90 дней.')}
            </Text>
        </Modal>
    )
}

function RentalCheckBody({ api, rental }: { api: IBsPointApi; rental: TBsRental }) {
    const [check, setCheck] = useState<null | TBsRentalCheck>(null)
    const [error, setError] = useState('')
    useEffect(() => {
        let stop = false
        let timer: ReturnType<typeof setTimeout> | undefined
        const poll = async (id: string) => {
            try {
                const next = await api.rentalCheckResult(rental.id, id)
                if (stop) return
                setCheck(next)
                if (['pending', 'running'].includes(next.status))
                    timer = setTimeout(() => void poll(id), 3_000)
            } catch (failure) {
                if (!stop) setError(failText(failure))
            }
        }
        void api
            .rentalCheck(rental.id)
            .then((first) => {
                if (stop) return
                setCheck(first)
                if (['pending', 'running'].includes(first.status))
                    timer = setTimeout(() => void poll(first.id), 3_000)
            })
            .catch((failure: unknown) => {
                if (!stop) setError(failText(failure))
            })
        return () => {
            stop = true
            if (timer) clearTimeout(timer)
        }
    }, [api, rental.id])
    const done = check && !['pending', 'running'].includes(check.status)
    // Имя ноды у выхода — как в карточке аренды.
    const nodeOf = (ip: string, port: number) =>
        rental.targets.find((target) => target.host === ip && target.port === port)?.node?.name ??
        null
    return (
        <Stack gap="sm">
            {error ? (
                <Alert color="red" variant="light">
                    {error}
                </Alert>
            ) : !done ? (
                <Group gap="xs">
                    <Loader size="xs" />
                    <Text c="dimmed" fz="sm">
                        {tr(
                            'Checking from the point server — up to half a minute.',
                            'Проверяю с сервера точки — до полуминуты.'
                        )}
                    </Text>
                </Group>
            ) : null}
            {check?.results.map((row) => (
                <Group gap="sm" justify="space-between" key={`${row.ip}:${row.port}`} wrap="nowrap">
                    <Stack gap={0} miw={0}>
                        <Text c="white" fz="sm" truncate="end">
                            {nodeOf(row.ip, row.port) && (
                                <Text component="span" inherit>
                                    {nodeOf(row.ip, row.port)} ·{' '}
                                </Text>
                            )}
                            <Text component="span" ff="monospace" inherit>
                                {row.ip}:{row.port}
                            </Text>
                        </Text>
                        <Text c="dimmed" fz={12}>
                            {[
                                row.backup
                                    ? tr('Backup exit', 'Резервный выход')
                                    : tr('Main exit', 'Основной выход'),
                                typeof row.rtt_ms === 'number'
                                    ? tr(`${row.rtt_ms} ms`, `${row.rtt_ms} мс`)
                                    : null,
                                row.ok === false
                                    ? (row.text ?? (row.err ? probeErrorText(row.err) : null))
                                    : null
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </Text>
                    </Stack>
                    <BsExitState
                        state={row.ok === true ? 'up' : row.ok === false ? 'down' : null}
                    />
                </Group>
            ))}
            <Text c="dimmed" fz={12}>
                {tr('You can check once every 20 seconds.', 'Проверять можно раз в 20 секунд.')}
            </Text>
        </Stack>
    )
}

export function BsRentalCheckModal({
    api,
    onClose,
    rental
}: {
    api: IBsPointApi
    onClose: () => void
    rental: null | TBsRental
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={!!rental}
            size={560}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Check from the point', 'Проверка с точки')} ·{' '}
                        {rental?.label || rental?.endpoint}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Whether the saved exit addresses are reachable from the rented point server.',
                            'Доступны ли сохранённые выходные адреса с сервера арендованной точки.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {rental && <RentalCheckBody api={api} rental={rental} />}
            <Group justify="flex-end" mt="md">
                <Button color="gray" onClick={onClose} variant="light">
                    {tr('Close', 'Закрыть')}
                </Button>
            </Group>
        </Modal>
    )
}
