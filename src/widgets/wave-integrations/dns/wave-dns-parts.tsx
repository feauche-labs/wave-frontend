import { Badge, Group, SegmentedControl, Select, Switch, Text, Tooltip } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { TbCheck, TbPlugConnectedX } from 'react-icons/tb'

import {
    TWaveDnsRecord,
    TWaveIntegrationStatus
} from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { DnsProviderIcon } from '../integration-icons'
import { filterLabel, isAddressRecord, recordState, stateView, TDnsFilter } from './wave-dns.texts'

/** Wave: мелкие части страницы DNS — состояние записи, нода, автозамена, подключённые аккаунты. */

export function StateBadge({ record }: { record: TWaveDnsRecord }) {
    const view = stateView(recordState(record))
    return (
        <Tooltip label={view.hint} multiline w={240} withArrow>
            <Badge
                color={view.color}
                radius="sm"
                size="sm"
                style={{ textTransform: 'none', flexShrink: 0 }}
                variant="light"
            >
                {view.label}
            </Badge>
        </Tooltip>
    )
}

export function TypeBadge({ type }: { type: string }) {
    return (
        <Badge
            color="gray"
            ff="monospace"
            radius="sm"
            size="xs"
            style={{ textTransform: 'none', flexShrink: 0 }}
            variant="outline"
        >
            {type}
        </Badge>
    )
}

/** Нода записи: имя, а у расхождения — её нынешний адрес. */
export function NodeNames({ record }: { record: TWaveDnsRecord }) {
    if (!record.nodes.length)
        return (
            <Text c="dimmed" fz="sm">
                —
            </Text>
        )
    return (
        <Text c="gray.3" fz="sm" truncate="end">
            {record.nodes.map((node) => node.name).join(', ')}
        </Text>
    )
}

/** Можно ли включить автозамену записи и почему нет. */
export function autoBlocked(record: TWaveDnsRecord): null | string {
    if (!isAddressRecord(record))
        return tr('Only for A/AAAA records.', 'Только для A/AAAA-записей.')
    if (record.nodes.length !== 1)
        return record.nodes.length
            ? tr('The record is linked to several nodes.', 'Запись связана с несколькими нодами.')
            : tr('Link the record to a node first.', 'Сначала свяжите запись с нодой.')
    if (record.custom)
        return tr(
            'The record has its own address — put back the node address first.',
            'У записи свой адрес — сначала верните адрес ноды.'
        )
    return null
}

export function AutoSwitch({
    automatic,
    busy,
    onChange,
    record
}: {
    automatic: boolean
    busy: boolean
    onChange: (enabled: boolean) => void
    record: TWaveDnsRecord
}) {
    const blocked = automatic ? null : autoBlocked(record)
    return (
        <Tooltip
            label={
                blocked ??
                tr(
                    'The node address changes — the record changes by itself',
                    'Адрес ноды сменится — запись поменяется сама'
                )
            }
            multiline
            w={240}
            withArrow
        >
            <span
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
                style={{ display: 'inline-flex' }}
            >
                <Switch
                    aria-label={tr('Automatic replacement', 'Автозамена')}
                    checked={automatic}
                    color="teal.8"
                    disabled={!!blocked || busy}
                    onChange={(event) => onChange(event.currentTarget.checked)}
                    size="sm"
                />
            </span>
        </Tooltip>
    )
}

/** Подключённые DNS-аккаунты строкой: значок, имя, сколько доменов. */
export function AccountsLine({
    accounts,
    onOpen
}: {
    accounts: TWaveIntegrationStatus[]
    onOpen: () => void
}) {
    return (
        <Group gap="xs" wrap="wrap">
            {accounts.map((account) => {
                const provider = account.provider as 'cloudflare' | 'regru'
                return (
                    <Badge
                        color={account.connected ? 'gray' : 'dark'}
                        component="button"
                        key={provider}
                        leftSection={<DnsProviderIcon provider={provider} size={14} />}
                        onClick={onOpen}
                        radius="sm"
                        rightSection={
                            account.connected ? (
                                <TbCheck color="var(--mantine-color-teal-5)" size={13} />
                            ) : (
                                <TbPlugConnectedX size={13} />
                            )
                        }
                        size="lg"
                        style={{ textTransform: 'none', cursor: 'pointer', fontWeight: 500 }}
                        variant="light"
                    >
                        {provider === 'cloudflare' ? 'Cloudflare' : 'REG.RU'}
                        {' · '}
                        {account.connected
                            ? tr(
                                  `${account.domains.length} domains`,
                                  `${account.domains.length} ${plural(account.domains.length, 'домен', 'домена', 'доменов')}`
                              )
                            : tr('not connected', 'не подключён')}
                    </Badge>
                )
            })}
        </Group>
    )
}

/** Какие записи показать: на компьютере — сегменты, на телефоне — список (сегменты не помещаются). */
export function DnsFilterControl({
    counts,
    onChange,
    order,
    size,
    value
}: {
    counts?: Record<TDnsFilter, number>
    onChange: (value: TDnsFilter) => void
    order: TDnsFilter[]
    size?: 'sm' | 'xs'
    value: TDnsFilter
}) {
    const isMobile = useIsMobile()
    const data = order.map((key) => ({
        value: key,
        label: counts ? `${filterLabel(key)} · ${counts[key]}` : filterLabel(key)
    }))
    return isMobile ? (
        <Select
            allowDeselect={false}
            aria-label={tr('Which records to show', 'Какие записи показать')}
            data={data}
            onChange={(next) => next && onChange(next as TDnsFilter)}
            size={size}
            value={value}
            w="100%"
        />
    ) : (
        <SegmentedControl
            data={data}
            onChange={(next) => onChange(next as TDnsFilter)}
            size={size}
            value={value}
        />
    )
}

export function plural(n: number, one: string, few: string, many: string) {
    const mod10 = n % 10
    const mod100 = n % 100
    if (mod10 === 1 && mod100 !== 11) return one
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
    return many
}
