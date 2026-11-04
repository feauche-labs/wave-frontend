import {
    Alert,
    Badge,
    Button,
    Card,
    Divider,
    Group,
    Modal,
    SegmentedControl,
    Select,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbArrowRight, TbInfoCircle, TbLink } from 'react-icons/tb'

import { TWaveDnsChange, TWaveDnsRecord } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { DnsProviderIcon } from '../integration-icons'
import { AutoSwitch, StateBadge, TypeBadge } from './wave-dns-parts'
import {
    changeView,
    fitsRecord,
    isAddressRecord,
    normalizeIp,
    providerName,
    ttlHint,
    ttlText
} from './wave-dns.texts'

/**
 * Wave: окно DNS-записи — что сейчас, к какой ноде относится, замена адреса (адресом ноды или своим),
 * автозамена и последние замены этой записи.
 */

export interface IDnsNodeOption {
    address: string
    name: string
    uuid: string
}

type TMode = 'node' | 'own'

function Body({
    automatic,
    busy,
    history,
    nodes,
    onApply,
    onAuto,
    onClose,
    record
}: {
    automatic: boolean
    busy: null | string
    history: TWaveDnsChange[]
    nodes: IDnsNodeOption[]
    onApply: (body: { address?: string; nodeUuid?: string }) => Promise<boolean>
    onAuto: (enabled: boolean) => void
    onClose: () => void
    record: TWaveDnsRecord
}) {
    const ip = isAddressRecord(record)
    const [mode, setMode] = useState<TMode>(record.custom ? 'own' : 'node')
    const [nodeUuid, setNodeUuid] = useState<null | string>(record.nodes[0]?.uuid ?? null)
    const [address, setAddress] = useState(record.custom ? record.content : '')

    const node = nodes.find((item) => item.uuid === nodeUuid) ?? null
    const target = mode === 'node' ? (node?.address ?? '') : address.trim()
    const fits = !!target && fitsRecord(record.type, target)
    const same = fits && normalizeIp(target) === normalizeIp(record.content)
    const linkedToChosen = record.nodes.some((item) => item.uuid === nodeUuid)
    // Ничего не поменяется: тот же адрес, та же нода, и он не помечен иначе.
    const nothing =
        mode === 'node' ? same && linkedToChosen && !record.custom : same && record.custom
    const own = history.filter((item) => item.domain === record.name).slice(0, 5)

    const submit = async () => {
        const ok = await onApply(
            mode === 'node' ? { nodeUuid: nodeUuid ?? '' } : { address: target }
        )
        if (ok) onClose()
    }

    return (
        <Stack gap="md">
            <Card p="sm">
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    <Stack gap={2} miw={0}>
                        <Text c="dimmed" fz={12}>
                            {tr('Now leads to', 'Сейчас ведёт на')}
                        </Text>
                        <Text c="white" ff="monospace" fw={600} truncate="end">
                            {record.content}
                        </Text>
                        <Text c="dimmed" fz={12}>
                            {providerName(record.provider)} · {record.zone} · {ttlText(record)}
                        </Text>
                    </Stack>
                    <StateBadge record={record} />
                </Group>
                {record.nodes.length > 0 && (
                    <Text c="dimmed" fz={12.5} mt={6}>
                        {tr('Node', 'Нода')}:{' '}
                        {record.nodes.map((item) => `${item.name} (${item.address})`).join(', ')}
                    </Text>
                )}
            </Card>

            {!ip ? (
                <Alert color="gray" icon={<TbInfoCircle size={18} />} variant="light">
                    {tr(
                        `This is a ${record.type} record: the panel changes only A and AAAA addresses.`,
                        `Это ${record.type}-запись: панель меняет только адреса A и AAAA.`
                    )}
                </Alert>
            ) : (
                <>
                    <Stack gap={6}>
                        <Text c="white" fw={600} fz={14}>
                            {tr(
                                'Whose address to put into the record',
                                'Чей адрес ставить в запись'
                            )}
                        </Text>
                        <SegmentedControl
                            data={[
                                { value: 'node', label: tr('Node address', 'Адрес ноды') },
                                { value: 'own', label: tr('Own address', 'Свой адрес') }
                            ]}
                            fullWidth
                            onChange={(value) => setMode(value as TMode)}
                            value={mode}
                        />
                    </Stack>
                    {mode === 'node' ? (
                        <Select
                            data={nodes.map((item) => ({
                                value: item.uuid,
                                label: `${item.name} · ${item.address}`,
                                disabled: !fitsRecord(record.type, item.address)
                            }))}
                            description={tr(
                                'The record will lead to this node, and automatic replacement can follow its address.',
                                'Запись будет вести на эту ноду, а автозамена сможет следовать за её адресом.'
                            )}
                            label={tr('Node', 'Нода')}
                            nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                            onChange={setNodeUuid}
                            placeholder={tr('Choose a node', 'Выберите ноду')}
                            searchable
                            value={nodeUuid}
                        />
                    ) : (
                        <TextInput
                            description={tr(
                                'Automatic replacement of this record turns off: the panel will not put the node address back by itself.',
                                'Автозамена этой записи выключится: панель сама не вернёт адрес ноды.'
                            )}
                            error={
                                address.trim() && !fits
                                    ? record.type === 'A'
                                        ? tr(
                                              'An IPv4 address is needed, for example 203.0.113.10',
                                              'Нужен IPv4-адрес, например 203.0.113.10'
                                          )
                                        : tr(
                                              'An IPv6 address is needed, for example 2001:db8::1',
                                              'Нужен IPv6-адрес, например 2001:db8::1'
                                          )
                                    : undefined
                            }
                            label={tr('Address', 'Адрес')}
                            onChange={(event) => setAddress(event.currentTarget.value)}
                            placeholder={record.type === 'A' ? '203.0.113.10' : '2001:db8::1'}
                            value={address}
                        />
                    )}

                    {fits && (
                        <Group
                            gap="xs"
                            p="xs"
                            style={{
                                borderRadius: 'var(--mantine-radius-md)',
                                background: 'rgb(255 255 255 / 4%)'
                            }}
                            wrap="wrap"
                        >
                            <Text c="dimmed" ff="monospace" fz="sm">
                                {record.content}
                            </Text>
                            <TbArrowRight color="var(--mantine-color-gray-5)" size={14} />
                            <Text c="white" ff="monospace" fw={600} fz="sm">
                                {target}
                            </Text>
                            <Text c="dimmed" fz={12.5} w="100%">
                                {same
                                    ? nothing
                                        ? tr('No changes.', 'Изменений не будет.')
                                        : mode === 'node'
                                          ? tr(
                                                'The address stays — the record only gets linked to the node.',
                                                'Адрес не изменится — запись только свяжется с нодой.'
                                            )
                                          : tr(
                                                'The address stays — it is only marked as own.',
                                                'Адрес не изменится — он только станет «своим».'
                                            )
                                    : ttlHint(record)}
                            </Text>
                        </Group>
                    )}

                    <Group gap="sm" justify="space-between" wrap="wrap">
                        <Group gap="xs" wrap="nowrap">
                            <AutoSwitch
                                automatic={automatic}
                                busy={busy === `auto:${record.id}`}
                                onChange={onAuto}
                                record={record}
                            />
                            <Text c="gray.3" fz="sm">
                                {tr('Automatic replacement', 'Автозамена')}
                            </Text>
                        </Group>
                        <Group gap="sm">
                            <Button color="gray" onClick={onClose} variant="subtle">
                                {tr('Cancel', 'Отмена')}
                            </Button>
                            <Button
                                color="cyan"
                                disabled={!fits || nothing}
                                leftSection={same ? <TbLink size={16} /> : undefined}
                                loading={busy === `apply:${record.id}`}
                                onClick={() => void submit()}
                                variant="soft"
                            >
                                {same
                                    ? mode === 'node'
                                        ? tr('Link to the node', 'Связать с нодой')
                                        : tr('Keep as own', 'Оставить своим')
                                    : tr('Replace', 'Заменить')}
                            </Button>
                        </Group>
                    </Group>
                </>
            )}

            <Divider
                label={tr('Changes of this record', 'Замены этой записи')}
                labelPosition="left"
            />
            {own.length ? (
                <Stack gap={4}>
                    {own.map((item) => {
                        const view = changeView(item)
                        return (
                            <Group gap="sm" key={item.uuid} wrap="nowrap">
                                <Text c="dimmed" fz={12.5} miw={112}>
                                    {when(Date.parse(item.createdAt))}
                                </Text>
                                <Badge
                                    color={view.color}
                                    radius="sm"
                                    size="sm"
                                    style={{ textTransform: 'none', flexShrink: 0 }}
                                    variant="light"
                                >
                                    {view.label}
                                </Badge>
                                <Text c="gray.4" ff="monospace" fz={12.5} truncate="end">
                                    {item.fromAddress} → {item.toAddress}
                                </Text>
                            </Group>
                        )
                    })}
                </Stack>
            ) : (
                <Text c="dimmed" fz={13}>
                    {tr('This record has not been changed yet.', 'Эту запись ещё не меняли.')}
                </Text>
            )}
        </Stack>
    )
}

export function WaveDnsRecordModal({
    automatic,
    busy,
    history,
    nodes,
    onApply,
    onAuto,
    onClose,
    record
}: {
    automatic: boolean
    busy: null | string
    history: TWaveDnsChange[]
    nodes: IDnsNodeOption[]
    /** Вернёт true, если замена прошла (окно закроется). */
    onApply: (body: { address?: string; nodeUuid?: string }) => Promise<boolean>
    onAuto: (enabled: boolean) => void
    onClose: () => void
    record: null | TWaveDnsRecord
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={!!record}
            size={620}
            title={
                record ? (
                    <Group gap="xs" wrap="nowrap">
                        <DnsProviderIcon provider={record.provider} />
                        <Text c="white" fw={700} truncate="end">
                            {record.name}
                        </Text>
                        <TypeBadge type={record.type} />
                    </Group>
                ) : null
            }
        >
            {record && (
                <Body
                    automatic={automatic}
                    busy={busy}
                    history={history}
                    key={record.id}
                    nodes={nodes}
                    onApply={onApply}
                    onAuto={onAuto}
                    onClose={onClose}
                    record={record}
                />
            )}
        </Modal>
    )
}
