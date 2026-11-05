import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Group,
    SimpleGrid,
    Skeleton,
    Stack,
    Text
} from '@mantine/core'
import { daysCount, plural, tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { Fragment } from 'react'
import {
    TbAlertTriangle,
    TbHistory,
    TbPlugConnected,
    TbRefresh,
    TbRoute,
    TbStethoscope
} from 'react-icons/tb'

import { TBsPoints, TBsRental, TBsWs } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsExitState, BsRentalStateBadge, BsTraffic, BsWsStateBadge } from './wave-bs-parts'
import { expiryView, formOf, until } from './wave-bs.texts'

/**
 * Wave: мосты BS Checker — карточки точек WebSocket и аренды TCP/UDP: куда ведут выходы (ваши ноды), работают ли
 * серверы, срок и трафик; кнопки — правка выходов, настройки подключения (WS), проверка с точки (TCP/UDP), история.
 */

export interface IBsBridgeActions {
    onCheck: (rental: TBsRental) => void
    onConnect: (point: TBsWs) => void
    onExits: (point: TBsWs) => void
    onHistory: (kind: 'rental' | 'ws', id: string, title: string) => void
    onTargets: (rental: TBsRental) => void
}

/** Кнопки карточки: в ряду одной ширины и высоты; длинная подпись переносится, а не обрезается. */
const ACTION = {
    h: 'auto',
    py: 6,
    styles: { label: { whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.25 } }
} as const

const kindBadge = (label: string) => (
    <Badge
        color="gray"
        radius="sm"
        size="xs"
        style={{ textTransform: 'none', flexShrink: 0 }}
        variant="outline"
    >
        {label}
    </Badge>
)

function ExitLine({
    hint,
    host,
    node,
    port,
    role,
    state
}: {
    hint?: null | string
    host: string
    node: null | { name: string; uuid: string }
    port: number
    role: string
    state: null | string | undefined
}) {
    return (
        <Group gap="sm" justify="space-between" py={4} wrap="nowrap">
            <Stack gap={0} miw={0}>
                <Text c="white" fz="sm" truncate="end">
                    {node?.name ?? `${host}:${port}`}
                </Text>
                <Text c="dimmed" ff={node ? 'monospace' : undefined} fz={12} truncate="end">
                    {node ? `${host}:${port} · ${role}` : role}
                </Text>
            </Stack>
            <BsExitState hint={hint} state={state} />
        </Group>
    )
}

/** Строка фактов точки; срок, который вот-вот кончится, — оранжевым. */
function Facts({ items }: { items: (null | { text: string; warn?: boolean })[] }) {
    const list = items.filter((item): item is { text: string; warn?: boolean } => !!item)
    return (
        <>
            {list.map((item, index) => (
                <Fragment key={item.text}>
                    {index > 0 && ' · '}
                    {item.warn ? (
                        <Text c="orange.4" component="span" inherit>
                            {item.text}
                        </Text>
                    ) : (
                        item.text
                    )}
                </Fragment>
            ))}
        </>
    )
}

export function BsWsCard({ actions, point }: { actions: IBsBridgeActions; point: TBsWs }) {
    const expiry = expiryView(point.expires_at, point.autorenew?.enabled ?? null)
    const renew = !point.autorenew
        ? null
        : !point.autorenew.enabled
          ? tr('no autorenewal', 'без автопродления')
          : point.autorenew.days
            ? tr(
                  `autorenewal for ${daysCount(point.autorenew.days)}`,
                  `автопродление на ${daysCount(point.autorenew.days)}`
              )
            : tr('autorenewal', 'автопродление')
    const facts = [
        point.mbit ? { text: tr(`${point.mbit} Mbit/s`, `${point.mbit} Мбит/с`) } : null,
        expiry.text ? { text: expiry.text, warn: expiry.soon } : null,
        renew ? { text: renew } : null,
        point.cert?.expires_at
            ? { text: `${tr('certificate', 'сертификат')} ${until(point.cert.expires_at)}` }
            : null,
        typeof point.traffic?.used_gb === 'number'
            ? {
                  text: tr(
                      `traffic ${point.traffic.used_gb.toLocaleString('en-US', { maximumFractionDigits: 1 })} GB`,
                      `трафик ${point.traffic.used_gb.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ГБ`
                  )
              }
            : null
    ]
    return (
        <Card p="md">
            <Group gap="sm" justify="space-between" mb={6} wrap="nowrap">
                <Group gap="xs" miw={0} wrap="nowrap">
                    {kindBadge('WebSocket')}
                    <Text c="white" fw={600} truncate="end">
                        {point.name}
                    </Text>
                    {point.label && (
                        <Text c="dimmed" fz="sm" truncate="end">
                            {point.label}
                        </Text>
                    )}
                </Group>
                <BsWsStateBadge point={point} />
            </Group>
            <Text c="dimmed" fz={12.5} mb="sm">
                <Facts items={facts} />
            </Text>
            <Text c="dimmed" fw={600} fz={12} tt="uppercase">
                {tr('Servers — your nodes', 'Серверы — ваши ноды')}
            </Text>
            {point.exits.length ? (
                point.exits.map((exit) => (
                    <ExitLine
                        hint={exit.hint}
                        host={exit.host}
                        key={exit.key}
                        node={exit.node}
                        port={exit.port}
                        role={
                            exit.backup
                                ? tr('backup', 'запасной')
                                : tr(`weight ${exit.weight ?? 1}`, `вес ${exit.weight ?? 1}`)
                        }
                        state={exit.enabled ? exit.state : 'disabled'}
                    />
                ))
            ) : (
                <Text c="dimmed" fz="sm" py={4}>
                    {tr(
                        'No servers yet — add them in «Change servers».',
                        'Серверов пока нет — добавьте их в «Изменить серверы».'
                    )}
                </Text>
            )}
            {point.bridges.length > 0 && (
                <Text c="dimmed" fz={12} mt={6}>
                    {tr(
                        `Open the node port only to the point addresses (${plural(point.bridges.length, ['address', 'addresses'], ['адрес', 'адреса', 'адресов'])}${
                            point.bridges_changed_at
                                ? `, updated ${when(Date.parse(point.bridges_changed_at))}`
                                : ''
                        }). The commands are in «Connection settings».`,
                        `Порт ноды открывайте только адресам точки (${plural(point.bridges.length, ['address', 'addresses'], ['адрес', 'адреса', 'адресов'])}${
                            point.bridges_changed_at
                                ? `, обновлены ${when(Date.parse(point.bridges_changed_at))}`
                                : ''
                        }). Команды — в «Настройках подключения».`
                    )}
                </Text>
            )}
            {point.applied === false && (
                <Text c="cyan.4" fz={12.5} mt={6}>
                    {tr(
                        'The change is being applied — the point checks the servers.',
                        'Изменение применяется — точка проверяет серверы.'
                    )}
                </Text>
            )}
            {point.issue && (
                <Alert
                    color="yellow"
                    icon={<TbAlertTriangle size={16} />}
                    mt="sm"
                    p="xs"
                    variant="light"
                >
                    {point.issue}
                </Alert>
            )}
            <SimpleGrid cols={{ base: 1, xs: 3 }} mt="sm" spacing="xs">
                <Button
                    color="gray"
                    leftSection={<TbRoute size={15} />}
                    onClick={() => actions.onExits(point)}
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('Change servers', 'Изменить серверы')}
                </Button>
                <Button
                    color="gray"
                    leftSection={<TbPlugConnected size={15} />}
                    onClick={() => actions.onConnect(point)}
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('Connection settings', 'Настройки подключения')}
                </Button>
                <Button
                    color="gray"
                    leftSection={<TbHistory size={15} />}
                    onClick={() => actions.onHistory('ws', point.id, point.name)}
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('History', 'История')}
                </Button>
            </SimpleGrid>
        </Card>
    )
}

export function BsRentalCard({
    actions,
    rental
}: {
    actions: IBsBridgeActions
    rental: TBsRental
}) {
    const isMobile = useIsMobile()
    const name = rental.label || tr('Entry point', 'Точка входа')
    const rentalExpiry = expiryView(rental.expires_at)
    // На телефоне адрес входа — строкой ниже, иначе обрезаются тип и имя.
    return (
        <Card p="md">
            <Group gap="sm" justify="space-between" mb={6} wrap="nowrap">
                <Group gap="xs" miw={0} wrap="nowrap">
                    {kindBadge(rental.proto.toUpperCase())}
                    <Text c="white" fw={600} truncate="end">
                        {name}
                    </Text>
                    {!isMobile && (
                        <Text c="dimmed" ff="monospace" fz={12.5} truncate="end">
                            {rental.endpoint}
                        </Text>
                    )}
                </Group>
                <BsRentalStateBadge rental={rental} />
            </Group>
            <Text c="dimmed" fz={12.5} mb={6}>
                <Facts
                    items={[
                        isMobile ? { text: rental.endpoint } : null,
                        rentalExpiry.text
                            ? { text: rentalExpiry.text, warn: rentalExpiry.soon }
                            : null
                    ]}
                />
            </Text>
            <BsTraffic traffic={rental.traffic} />
            <Text c="dimmed" fw={600} fz={12} mt="sm" tt="uppercase">
                {tr('Exits — your nodes', 'Выходы — ваши ноды')}
            </Text>
            {rental.targets.map((target) => {
                const rtt = target.backup
                    ? rental.health.backup_rtt_ms
                    : rental.health.primary_rtt_ms
                // Здоровье у аренды общее (по ролям, не по выходам): какая роль сейчас работает.
                const active =
                    rental.health.up === false
                        ? 'down'
                        : rental.health.active === 'backup'
                          ? target.backup
                              ? 'up'
                              : 'down'
                          : rental.health.active === 'primary'
                            ? target.backup
                                ? 'standby'
                                : 'up'
                            : null
                return (
                    <ExitLine
                        host={target.host}
                        key={`${target.host}:${target.port}`}
                        node={target.node}
                        port={target.port}
                        role={[
                            target.backup
                                ? tr('backup', 'резервный')
                                : tr(
                                      `main · weight ${target.weight}`,
                                      `основной · вес ${target.weight}`
                                  ),
                            typeof rtt === 'number' ? tr(`${rtt} ms`, `${rtt} мс`) : null
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                        state={active}
                    />
                )
            })}
            {!rental.config.in_sync && (
                <Text c="cyan.4" fz={12.5} mt={6}>
                    {tr(
                        `The change is still being applied on the point server (version ${rental.config.applied_version} → ${rental.config.desired_version}).`,
                        `Изменение ещё применяется на сервере точки (версия ${rental.config.applied_version} → ${rental.config.desired_version}).`
                    )}
                </Text>
            )}
            <SimpleGrid cols={{ base: 1, xs: 3 }} mt="sm" spacing="xs">
                <Button
                    color="gray"
                    leftSection={<TbRoute size={15} />}
                    onClick={() => actions.onTargets(rental)}
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('Exit addresses', 'Выходные адреса')}
                </Button>
                <Button
                    color="gray"
                    disabled={!rental.can_check}
                    leftSection={<TbStethoscope size={15} />}
                    onClick={() => actions.onCheck(rental)}
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('Check from the point', 'Проверить с точки')}
                </Button>
                <Button
                    color="gray"
                    leftSection={<TbHistory size={15} />}
                    onClick={() =>
                        actions.onHistory('rental', rental.id, rental.label || rental.endpoint)
                    }
                    {...ACTION}
                    size="xs"
                    variant="light"
                >
                    {tr('History', 'История')}
                </Button>
            </SimpleGrid>
        </Card>
    )
}

/** Все мосты: сначала точки WebSocket, потом аренда; ошибки разделов — по отдельности. */
export function BsBridges({
    actions,
    columns = 1,
    data,
    hideHeader,
    loading,
    onRefresh,
    refreshing
}: {
    actions: IBsBridgeActions
    columns?: 1 | 2
    data: null | TBsPoints
    /** Заголовок «Мосты» рисует панель вокруг. */
    hideHeader?: boolean
    loading?: boolean
    onRefresh?: () => void
    refreshing?: boolean
}) {
    const count = (data?.ws.length ?? 0) + (data?.rentals.length ?? 0)
    return (
        <Stack gap="sm">
            <Group display={hideHeader ? 'none' : undefined} justify="space-between" wrap="nowrap">
                <Group gap="xs">
                    <Text c="white" fw={700}>
                        {tr('Bridges', 'Мосты')}
                    </Text>
                    {count > 0 && (
                        <Text c="dimmed" fz="sm">
                            {count}
                        </Text>
                    )}
                </Group>
                {onRefresh && (
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={15} />}
                        loading={refreshing}
                        onClick={onRefresh}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('Refresh', 'Обновить')}
                    </Button>
                )}
            </Group>
            {loading && !data ? (
                <Stack gap="sm">
                    <Skeleton h={190} radius="md" />
                    <Skeleton h={190} radius="md" />
                </Stack>
            ) : (
                <>
                    {data?.errors.ws && (
                        <Alert color="red" p="xs" variant="light">
                            {tr('WebSocket points', 'Точки WebSocket')}: {data.errors.ws}
                        </Alert>
                    )}
                    {data?.errors.rentals && (
                        <Alert color="red" p="xs" variant="light">
                            {tr('TCP/UDP points', 'Точки TCP/UDP')}: {data.errors.rentals}
                        </Alert>
                    )}
                    {data && data.unreadable > 0 && (
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                `BS Checker sent ${data.unreadable} more points in an unclear form — they are not shown.`,
                                `Ещё ${data.unreadable} ${formOf(data.unreadable, ['точку', 'точки', 'точек'])} BS Checker прислал в непонятном виде — ${formOf(data.unreadable, ['она не показана', 'они не показаны', 'они не показаны'])}.`
                            )}
                        </Text>
                    )}
                    {data && !count && !data.errors.ws && !data.errors.rentals ? (
                        <Box
                            p="md"
                            style={{ border: '1px dashed rgb(255 255 255 / 10%)', borderRadius: 8 }}
                        >
                            <Text c="white" fw={600} fz="sm">
                                {tr(
                                    'No rented points in the account',
                                    'В аккаунте нет арендованных точек'
                                )}
                            </Text>
                            <Text c="dimmed" fz={12.5}>
                                {tr(
                                    'Neither WebSocket points nor TCP/UDP. After renting in BS Checker, the entry, term, traffic and exits to your nodes appear here.',
                                    'Ни точек WebSocket, ни TCP/UDP. После аренды в BS Checker здесь появятся вход, срок, трафик и выходы на ваши ноды.'
                                )}
                            </Text>
                        </Box>
                    ) : (
                        <SimpleGrid cols={{ base: 1, lg: columns }} spacing="sm">
                            {data?.ws.map((point) => (
                                <BsWsCard actions={actions} key={`ws-${point.id}`} point={point} />
                            ))}
                            {data?.rentals.map((rental) => (
                                <BsRentalCard
                                    actions={actions}
                                    key={`r-${rental.id}`}
                                    rental={rental}
                                />
                            ))}
                        </SimpleGrid>
                    )}
                </>
            )}
        </Stack>
    )
}
