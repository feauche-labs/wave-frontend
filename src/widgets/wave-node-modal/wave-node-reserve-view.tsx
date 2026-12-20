import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers'
import { move } from '@dnd-kit/helpers'
import { DragDropProvider, DragEndEvent } from '@dnd-kit/react'
import { useSortable } from '@dnd-kit/react/sortable'
import {
    ActionIcon,
    Anchor,
    Badge,
    Button,
    Card,
    Group,
    Paper,
    Stack,
    Table,
    Text,
    TextInput,
    Tooltip
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { FormEvent, ReactNode, useState } from 'react'
import { TbArrowsExchange, TbGripVertical, TbPlus, TbRefresh, TbTrash } from 'react-icons/tb'

import {
    TWaveReserve,
    TWaveReserveCheck,
    TWaveServerCheck
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { useIsMobile } from '@shared/hooks'

import { checkState, serverState, whenLabel } from './wave-node-reserve.texts'

/**
 * Wave: вкладка «Резервные IP» — вид без запросов (данные и действия приходят снаружи): рабочий адрес и резервные,
 * порядок перетаскиванием (в нём же пробует сценарий), проверка из России и других стран со ссылкой на отчёт,
 * «был рабочим до», последнее переключение и строка сценария «Похоже на блокировку → Резервный IP».
 * На компьютере адреса — таблицей, на телефоне — карточками: кнопки всегда на виду, без листания вбок.
 */

/** Переключать можно на адрес, который отвечал при проверке за последние сутки. */
export const switchable = (check: null | TWaveReserveCheck) =>
    !!check && check.ok && Date.now() - Date.parse(check.at) <= 86_400_000

const share = (ok: number, total: number) => (total ? `${ok} ${tr('of', 'из')} ${total}` : '—')

const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    })

export interface IWaveReserveActions {
    busy: null | string
    onAdd: (ip: string) => Promise<void>
    onCheck: (ip: string, primary: boolean) => Promise<void>
    onOrder: (ips: string[]) => Promise<void>
    onRemove: (ip: string) => Promise<void>
    /** Открыть вкладку «Сценарии» окна ноды. */
    onScenarios: () => void
    onSwitch: (ip: string) => void
}

/** Переключение само — шаг сценария: включён ли он у ноды (своя строка или общая) и как часто. */
export interface IWaveReserveScenario {
    everyHours: number
    on: boolean
    own: boolean
}

/** Адрес строкой: рабочий или резервный, с проверкой и тем, можно ли на него переключить. */
interface IRow {
    /** Переключить можно: адрес ноды — IP, проверка свежая и адрес отвечает. */
    can: boolean
    check: null | TWaveReserveCheck
    ip: string
    primary: boolean
    /** Тот же ли сервер на адресе (у рабочего не бывает); undefined — строку не показываем. */
    server?: null | TWaveServerCheck
    /** Отвечал, но проверка старше суток. */
    stale: boolean
    wasPrimaryUntil: null | string
}

function AddForm({ busy, onAdd }: { busy: boolean; onAdd: (ip: string) => Promise<void> }) {
    const isMobile = useIsMobile()
    const [draft, setDraft] = useState('')
    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!draft.trim()) return
        await onAdd(draft.trim())
        setDraft('')
    }
    return (
        <form onSubmit={submit}>
            <Group align="flex-start" gap="sm" wrap="wrap">
                <TextInput
                    disabled={busy}
                    miw={220}
                    onChange={(event) => setDraft(event.currentTarget.value)}
                    placeholder={tr('A reserve IP of this server', 'Резервный IP этого сервера')}
                    style={{ flex: 1 }}
                    value={draft}
                />
                <Button
                    color="cyan"
                    disabled={!draft.trim()}
                    fullWidth={isMobile}
                    leftSection={<TbPlus size={16} />}
                    loading={busy}
                    type="submit"
                    variant="soft"
                >
                    {tr('Add and check', 'Добавить и проверить')}
                </Button>
            </Group>
        </form>
    )
}

/** Резервный адрес с ручкой перетаскивания: строка таблицы или карточка. */
function SortableItem({
    card,
    children,
    id,
    index,
    sortable
}: {
    card: boolean
    children: (handle: ReactNode) => ReactNode
    id: string
    index: number
    sortable: boolean
}) {
    const { ref, handleRef, isDragging } = useSortable({ id, index, transition: { idle: true } })
    const handle = sortable ? (
        <ActionIcon
            aria-label={tr('Drag to reorder', 'Перетащите, чтобы поменять порядок')}
            color="gray"
            ref={handleRef}
            size="sm"
            // На телефоне палец на ручке тянет строку, а не листает окно.
            style={{ cursor: 'grab', touchAction: 'none' }}
            variant="subtle"
        >
            <TbGripVertical size={15} />
        </ActionIcon>
    ) : null
    const style = { opacity: isDragging ? 0.6 : 1 }
    return card ? (
        <Paper p="sm" radius="md" ref={ref} style={style} withBorder>
            {children(handle)}
        </Paper>
    ) : (
        <Table.Tr ref={ref} style={style}>
            {children(handle)}
        </Table.Tr>
    )
}

/** Строка «Тот же сервер» под проверкой адреса — с пояснением при наведении. */
function ServerLine({ server }: { server: null | TWaveServerCheck }) {
    const state = serverState(server)
    return (
        <Tooltip label={state.text} multiline w={280} withArrow>
            <Text c={state.color} fz={11.5} mt={2} style={{ cursor: 'default' }} w="fit-content">
                {state.label}
            </Text>
        </Tooltip>
    )
}

function CheckCell({
    check,
    server
}: {
    check: null | TWaveReserveCheck
    server?: null | TWaveServerCheck
}) {
    const state = checkState(check)
    return (
        <>
            <Tooltip disabled={!state.text} label={state.text} multiline w={260} withArrow>
                <Badge
                    color={state.color}
                    radius="sm"
                    size="sm"
                    style={{ textTransform: 'none' }}
                    variant="light"
                >
                    {state.label}
                </Badge>
            </Tooltip>
            {check && check.ruTotal > 0 && (
                <Text c="dimmed" fz={11.5} mt={2}>
                    {tr('Russia', 'Россия')} {share(check.ruOk, check.ruTotal)} ·{' '}
                    {tr('abroad', 'мир')} {share(check.foreignOk, check.foreignTotal)}
                    {check.link && (
                        <>
                            {' · '}
                            <Anchor fz={11.5} href={check.link} rel="noreferrer" target="_blank">
                                {tr('report', 'отчёт')}
                            </Anchor>
                        </>
                    )}
                </Text>
            )}
            {server !== undefined && <ServerLine server={server} />}
        </>
    )
}

function AddressCell({ row }: { row: IRow }) {
    return (
        <Stack gap={0} miw={0}>
            <Group gap={6} wrap="nowrap">
                <Text c="white" ff="monospace" fw={600} size="sm" truncate="end">
                    {row.ip}
                </Text>
                {row.primary && (
                    <Badge
                        color="teal"
                        radius="sm"
                        size="xs"
                        style={{ textTransform: 'none', flexShrink: 0 }}
                        variant="light"
                    >
                        {tr('Working', 'Рабочий')}
                    </Badge>
                )}
            </Group>
            {row.wasPrimaryUntil && (
                <Text c="dimmed" fz={11.5}>
                    {tr('was working until', 'был рабочим до')} {dateTime(row.wasPrimaryUntil)}
                </Text>
            )}
        </Stack>
    )
}

function WhenCell({ inline, row }: { inline?: boolean; row: IRow }) {
    const when = row.check ? whenLabel(row.check.at) : '—'
    const stale = tr('older than a day', 'старше суток')
    if (inline)
        return row.check ? (
            <Text c={row.stale ? 'yellow.4' : 'dimmed'} fz="xs">
                {tr('checked', 'проверено')} {when}
                {row.stale && ` · ${stale}`}
            </Text>
        ) : null
    return (
        <>
            <Text c={row.stale ? 'yellow.4' : 'dimmed'} fz="xs">
                {when}
            </Text>
            {row.stale && (
                <Text c="yellow.4" fz={11}>
                    {stale}
                </Text>
            )}
        </>
    )
}

function RowActions({
    actions,
    addressIsIp,
    row
}: {
    actions: IWaveReserveActions
    addressIsIp: boolean
    row: IRow
}) {
    return (
        <Group gap={4} justify="flex-end" style={{ flexShrink: 0 }} wrap="nowrap">
            <Tooltip label={tr('Check', 'Проверить')} withArrow>
                <ActionIcon
                    aria-label={tr('Check', 'Проверить')}
                    color="gray"
                    loading={actions.busy === (row.primary ? 'primary' : `check:${row.ip}`)}
                    onClick={() => void actions.onCheck(row.ip, row.primary)}
                    variant="subtle"
                >
                    <TbRefresh size={16} />
                </ActionIcon>
            </Tooltip>
            {!row.primary && (
                <>
                    <Tooltip
                        label={
                            !addressIsIp
                                ? tr(
                                      'The node address is a domain — switch it in DNS',
                                      'Адрес ноды — домен, переключают его в DNS'
                                  )
                                : row.stale
                                  ? tr(
                                        'The check is older than a day — check the address again',
                                        'Проверка старше суток — проверьте адрес ещё раз'
                                    )
                                  : !row.can
                                    ? tr(
                                          'Check the address first — you can switch only to one that answers',
                                          'Сначала проверьте адрес — переводить можно только на отвечающий'
                                      )
                                    : tr(
                                          'Switch the node to this address',
                                          'Перевести ноду на этот адрес'
                                      )
                        }
                        multiline
                        w={240}
                        withArrow
                    >
                        {/* У выключенной кнопки подсказка не всплывает — держим её на обёртке */}
                        <span style={{ display: 'inline-flex' }}>
                            <ActionIcon
                                aria-label={tr('Switch', 'Переключить')}
                                color="cyan"
                                disabled={!row.can}
                                onClick={() => actions.onSwitch(row.ip)}
                                variant="soft"
                            >
                                <TbArrowsExchange size={16} />
                            </ActionIcon>
                        </span>
                    </Tooltip>
                    <Tooltip label={tr('Remove', 'Убрать')} withArrow>
                        <ActionIcon
                            aria-label={tr('Remove', 'Убрать')}
                            color="red"
                            loading={actions.busy === `remove:${row.ip}`}
                            onClick={() => void actions.onRemove(row.ip)}
                            variant="subtle"
                        >
                            <TbTrash size={16} />
                        </ActionIcon>
                    </Tooltip>
                </>
            )}
        </Group>
    )
}

/** Адрес карточкой (телефон): адрес и кнопки сверху, итог проверки ниже. */
function RowCard({
    actions,
    addressIsIp,
    handle,
    row
}: {
    actions: IWaveReserveActions
    addressIsIp: boolean
    handle: ReactNode
    row: IRow
}) {
    return (
        <Stack gap={6}>
            <Group align="flex-start" gap="xs" justify="space-between" wrap="nowrap">
                <Group align="flex-start" gap={4} miw={0} wrap="nowrap">
                    {handle}
                    <AddressCell row={row} />
                </Group>
                <RowActions actions={actions} addressIsIp={addressIsIp} row={row} />
            </Group>
            <div>
                <CheckCell check={row.check} server={row.server} />
                <WhenCell inline row={row} />
            </div>
        </Stack>
    )
}

/** Адрес строкой таблицы (компьютер). */
function RowCells({
    actions,
    addressIsIp,
    handle,
    row,
    sortable
}: {
    actions: IWaveReserveActions
    addressIsIp: boolean
    handle: ReactNode
    row: IRow
    sortable: boolean
}) {
    return (
        <>
            <Table.Td p={sortable ? undefined : 0}>{handle}</Table.Td>
            <Table.Td>
                <AddressCell row={row} />
            </Table.Td>
            <Table.Td>
                <CheckCell check={row.check} server={row.server} />
            </Table.Td>
            <Table.Td fz="xs">
                <WhenCell row={row} />
            </Table.Td>
            <Table.Td>
                <RowActions actions={actions} addressIsIp={addressIsIp} row={row} />
            </Table.Td>
        </>
    )
}

export function WaveNodeReserveView({
    actions,
    data,
    scenario
}: {
    actions: IWaveReserveActions
    data: TWaveReserve
    /** null — правила сценариев ещё не загрузились. */
    scenario: IWaveReserveScenario | null
}) {
    const isMobile = useIsMobile()
    const reserves = data.items
    const sortable = reserves.length > 1
    const [order, setOrder] = useState<null | string[]>(null)
    // Пока сервер не ответил на новый порядок — показываем его сразу.
    const ordered = order
        ? order
              .map((ip) => reserves.find((item) => item.ip === ip))
              .filter((item): item is (typeof reserves)[number] => !!item)
        : reserves
    const items = ordered.map((item) => ({ ...item, id: item.ip }))

    const onDragEnd = (event: DragEndEvent) => {
        if (event.canceled) return
        const next = move(items, event).map((item) => item.ip)
        if (next.join() === reserves.map((item) => item.ip).join()) return
        setOrder(next)
        void actions.onOrder(next).finally(() => setOrder(null))
    }

    const last = data.lastSwitch
    const primary: IRow = {
        can: false,
        check: data.primaryCheck,
        ip: data.address,
        primary: true,
        stale: false,
        wasPrimaryUntil: null
    }
    const rowOf = (item: (typeof items)[number]): IRow => ({
        can: data.addressIsIp && switchable(item.check),
        check: item.check,
        ip: item.ip,
        primary: false,
        server: item.server,
        stale: !!item.check?.ok && !switchable(item.check),
        wasPrimaryUntil: item.wasPrimaryUntil
    })

    return (
        <Stack gap="sm">
            <Text c="dimmed" fz={13.5}>
                {tr(
                    'If the main address gets blocked — switch the node to a reserve one in one click; hosts follow automatically.',
                    'Если основной адрес заблокируют — переведите ноду на резервный в одно нажатие; хосты поменяются сами.'
                )}
            </Text>

            <Card p="sm" withBorder>
                <Group align="flex-start" gap="md" justify="space-between" wrap="nowrap">
                    <Stack gap={4} miw={0}>
                        <Group gap={8} style={{ rowGap: 4 }}>
                            <Text c="white" fw={600} fz={14}>
                                {tr('Switch automatically', 'Переключать само')}
                            </Text>
                            {scenario && (
                                <Badge
                                    color={scenario.on ? 'teal' : 'gray'}
                                    radius="sm"
                                    size="sm"
                                    style={{ textTransform: 'none' }}
                                    variant="light"
                                >
                                    {scenario.on
                                        ? scenario.own
                                            ? tr('on for this node', 'включено у этой ноды')
                                            : tr('on for all nodes', 'включено для всех нод')
                                        : tr('off', 'выключено')}
                                </Badge>
                            )}
                        </Group>
                        <Text c="dimmed" fz={12.5} lh={1.45}>
                            {tr(
                                `It is a scenario step «Looks like a block → Reserve IP»: the address does not open from Russia but opens from other countries — the panel moves the node to the first responding reserve address, in the order of the list. An address that leads to a different server is skipped. At most once in ${scenario?.everyHours ?? 24} h. None responds — nothing is changed, and the node event says so.`,
                                `Это шаг сценария «Похоже на блокировку → Резервный IP»: из России адрес не открывается, а из других стран открывается — панель переведёт ноду на первый отвечающий резервный адрес по порядку списка. Адрес, ведущий на другой сервер, пропускается. Не чаще раза в ${scenario?.everyHours ?? 24} ч. Ни один не отвечает — ничего не трогает и пишет об этом в событие ноды.`
                            )}
                        </Text>
                        {scenario?.on && !data.addressIsIp && (
                            <Text c="yellow.4" fz={12.5}>
                                {tr(
                                    'The node address is a domain — the step is skipped: its IP is changed in DNS.',
                                    'Адрес ноды — домен: шаг пропустится, его IP меняют в DNS.'
                                )}
                            </Text>
                        )}
                        {scenario?.on && data.addressIsIp && !reserves.length && (
                            <Text c="yellow.4" fz={12.5}>
                                {tr(
                                    'No reserve addresses yet — add one below, otherwise the step is skipped.',
                                    'Резервных адресов пока нет — добавьте ниже, иначе шаг пропустится.'
                                )}
                            </Text>
                        )}
                    </Stack>
                    <Button
                        color="gray"
                        onClick={actions.onScenarios}
                        size="xs"
                        style={{ flexShrink: 0 }}
                        variant="light"
                    >
                        {tr('Set up', 'Настроить')}
                    </Button>
                </Group>
            </Card>

            {last && (
                <Text c="dimmed" fz={12.5}>
                    {tr('Last switch', 'Последнее переключение')}: {dateTime(last.at)} ·{' '}
                    <Text c="gray.3" component="span" ff="monospace" fz={12.5}>
                        {last.from} → {last.to}
                    </Text>{' '}
                    ·{' '}
                    {last.by === 'auto'
                        ? tr('by a scenario, because of a block', 'сценарием, по блокировке')
                        : `${tr('manually', 'вручную')}${last.user ? ` · ${last.user}` : ''}`}
                </Text>
            )}

            <DragDropProvider modifiers={[RestrictToVerticalAxis]} onDragEnd={onDragEnd}>
                {isMobile ? (
                    <Stack gap="xs">
                        <Paper p="sm" radius="md" withBorder>
                            <RowCard
                                actions={actions}
                                addressIsIp={data.addressIsIp}
                                handle={null}
                                row={primary}
                            />
                        </Paper>
                        {items.map((item, index) => (
                            <SortableItem
                                card
                                id={item.id}
                                index={index}
                                key={item.id}
                                sortable={sortable}
                            >
                                {(handle) => (
                                    <RowCard
                                        actions={actions}
                                        addressIsIp={data.addressIsIp}
                                        handle={handle}
                                        row={rowOf(item)}
                                    />
                                )}
                            </SortableItem>
                        ))}
                    </Stack>
                ) : (
                    <Table highlightOnHover verticalSpacing="xs">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th w={sortable ? 34 : 0} p={sortable ? undefined : 0} />
                                <Table.Th>{tr('Address', 'Адрес')}</Table.Th>
                                <Table.Th>{tr('Check', 'Проверка')}</Table.Th>
                                <Table.Th>{tr('Checked', 'Проверено')}</Table.Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            <Table.Tr>
                                <RowCells
                                    actions={actions}
                                    addressIsIp={data.addressIsIp}
                                    handle={null}
                                    row={primary}
                                    sortable={sortable}
                                />
                            </Table.Tr>
                            {items.map((item, index) => (
                                <SortableItem
                                    card={false}
                                    id={item.id}
                                    index={index}
                                    key={item.id}
                                    sortable={sortable}
                                >
                                    {(handle) => (
                                        <RowCells
                                            actions={actions}
                                            addressIsIp={data.addressIsIp}
                                            handle={handle}
                                            row={rowOf(item)}
                                            sortable={sortable}
                                        />
                                    )}
                                </SortableItem>
                            ))}
                        </Table.Tbody>
                    </Table>
                )}
            </DragDropProvider>
            {sortable && (
                <Text c="dimmed" fz={12}>
                    {tr(
                        'Order matters: the scenario tries the addresses from top to bottom.',
                        'Порядок важен: сценарий пробует адреса сверху вниз.'
                    )}
                </Text>
            )}
            <AddForm busy={actions.busy === 'add'} onAdd={actions.onAdd} />
        </Stack>
    )
}
