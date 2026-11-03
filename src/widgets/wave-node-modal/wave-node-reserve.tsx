import {
    ActionIcon,
    Badge,
    Button,
    Group,
    Stack,
    Table,
    Text,
    TextInput,
    Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { FormEvent, useState } from 'react'
import { TbArrowsExchange, TbPlus, TbRefresh, TbTrash } from 'react-icons/tb'

import {
    TWaveReserveCheck,
    useGetWaveNodeReserve,
    waveNodeReserve
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'

import { checkState, reserveError, whenLabel } from './wave-node-reserve.texts'
import { WaveNodeSwitchModal } from './wave-node-switch.modal'
import { TNode } from './wave-node-window.data'

/**
 * Wave: резервные IP ноды таблицей — рабочий адрес и запасные, проверка из России и других стран,
 * «Переключить» (адрес ноды и хостов меняется сам) и «Убрать». Внизу — добавить и сразу проверить.
 */

function AddForm({ busy, onAdd }: { busy: boolean; onAdd: (ip: string) => Promise<void> }) {
    const [draft, setDraft] = useState('')
    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!draft.trim()) return
        await onAdd(draft.trim())
        setDraft('')
    }
    return (
        <form onSubmit={submit}>
            <Group align="flex-start" gap="sm" wrap="nowrap">
                <TextInput
                    disabled={busy}
                    onChange={(event) => setDraft(event.currentTarget.value)}
                    placeholder={tr('A reserve IP of this server', 'Резервный IP этого сервера')}
                    style={{ flex: 1 }}
                    value={draft}
                />
                <Button
                    color="cyan"
                    disabled={!draft.trim()}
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

const share = (ok: number, total: number) => (total ? `${ok} ${tr('of', 'из')} ${total}` : '—')

export function WaveNodeReserve({
    node,
    onSwitched
}: {
    node: TNode
    /** Нода переведена на новый адрес — окно обновляет поле «Адрес» в настройках. */
    onSwitched?: (address: string) => void
}) {
    const { data } = useGetWaveNodeReserve(node.uuid)
    const [busy, setBusy] = useState<null | string>(null)
    const [switchTo, setSwitchTo] = useState<null | string>(null)

    const run = async (key: string, action: () => Promise<unknown>) => {
        setBusy(key)
        try {
            await action()
        } catch (error) {
            notifications.show({ color: 'red', title: node.name, message: reserveError(error) })
        } finally {
            setBusy(null)
        }
    }

    const rows: { check: null | TWaveReserveCheck; ip: string; primary: boolean }[] = [
        { ip: data?.address ?? node.address, primary: true, check: data?.primaryCheck ?? null },
        ...(data?.items ?? []).map((item) => ({ ip: item.ip, primary: false, check: item.check }))
    ]

    return (
        <Stack gap="sm">
            <Text c="dimmed" fz={13.5}>
                {tr(
                    'If the main address gets blocked — switch the node to a reserve one in one click; hosts follow automatically.',
                    'Если основной адрес заблокируют — переведите ноду на резервный в одно нажатие; хосты поменяются сами.'
                )}
            </Text>
            <Table highlightOnHover verticalSpacing="xs">
                <Table.Thead>
                    <Table.Tr>
                        <Table.Th>{tr('Address', 'Адрес')}</Table.Th>
                        <Table.Th>{tr('Check', 'Проверка')}</Table.Th>
                        <Table.Th>{tr('Checked', 'Проверено')}</Table.Th>
                        <Table.Th />
                    </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                    {rows.map((row) => {
                        const state = checkState(row.check)
                        return (
                            <Table.Tr key={row.ip}>
                                <Table.Td>
                                    <Group gap={6} wrap="nowrap">
                                        <Text c="white" ff="monospace" fw={600} size="sm">
                                            {row.ip}
                                        </Text>
                                        {row.primary && (
                                            <Badge
                                                color="teal"
                                                radius="sm"
                                                size="xs"
                                                style={{ textTransform: 'none' }}
                                                variant="light"
                                            >
                                                {tr('Working', 'Рабочий')}
                                            </Badge>
                                        )}
                                    </Group>
                                </Table.Td>
                                <Table.Td>
                                    <Tooltip
                                        disabled={!state.text}
                                        label={state.text}
                                        multiline
                                        w={260}
                                        withArrow
                                    >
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
                                    {row.check && row.check.ruTotal > 0 && (
                                        <Text c="dimmed" fz={11.5} mt={2}>
                                            {tr('Russia', 'Россия')}{' '}
                                            {share(row.check.ruOk, row.check.ruTotal)} ·{' '}
                                            {tr('abroad', 'мир')}{' '}
                                            {share(row.check.foreignOk, row.check.foreignTotal)}
                                        </Text>
                                    )}
                                </Table.Td>
                                <Table.Td c="dimmed" fz="xs">
                                    {row.check ? whenLabel(row.check.at) : '—'}
                                </Table.Td>
                                <Table.Td>
                                    <Group gap={4} justify="flex-end" wrap="nowrap">
                                        <Tooltip label={tr('Check', 'Проверить')} withArrow>
                                            <ActionIcon
                                                aria-label={tr('Check', 'Проверить')}
                                                color="gray"
                                                loading={
                                                    busy ===
                                                    (row.primary ? 'primary' : `check:${row.ip}`)
                                                }
                                                onClick={() =>
                                                    row.primary
                                                        ? run('primary', () =>
                                                              waveNodeReserve.checkPrimary(
                                                                  node.uuid
                                                              )
                                                          )
                                                        : run(`check:${row.ip}`, () =>
                                                              waveNodeReserve.check(
                                                                  node.uuid,
                                                                  row.ip
                                                              )
                                                          )
                                                }
                                                variant="subtle"
                                            >
                                                <TbRefresh size={16} />
                                            </ActionIcon>
                                        </Tooltip>
                                        {!row.primary && (
                                            <>
                                                <Tooltip
                                                    label={
                                                        !data?.addressIsIp
                                                            ? tr(
                                                                  'The node address is a domain — switch it in DNS',
                                                                  'Адрес ноды — домен, переключают его в DNS'
                                                              )
                                                            : !row.check?.ok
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
                                                            disabled={
                                                                !data?.addressIsIp || !row.check?.ok
                                                            }
                                                            onClick={() => setSwitchTo(row.ip)}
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
                                                        loading={busy === `remove:${row.ip}`}
                                                        onClick={() =>
                                                            run(`remove:${row.ip}`, () =>
                                                                waveNodeReserve.remove(
                                                                    node.uuid,
                                                                    row.ip
                                                                )
                                                            )
                                                        }
                                                        variant="subtle"
                                                    >
                                                        <TbTrash size={16} />
                                                    </ActionIcon>
                                                </Tooltip>
                                            </>
                                        )}
                                    </Group>
                                </Table.Td>
                            </Table.Tr>
                        )
                    })}
                </Table.Tbody>
            </Table>
            <AddForm
                busy={busy === 'add'}
                onAdd={(ip) => run('add', () => waveNodeReserve.add(node.uuid, ip))}
            />
            <WaveNodeSwitchModal
                node={node}
                onClose={() => setSwitchTo(null)}
                onSwitched={onSwitched}
                to={switchTo}
            />
        </Stack>
    )
}
