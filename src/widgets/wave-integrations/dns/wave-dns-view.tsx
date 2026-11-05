import { Alert, Card, Collapse, Group, Stack, Text, TextInput, UnstyledButton } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { Fragment, useState } from 'react'
import { TbAlertTriangle, TbChevronDown, TbChevronRight, TbSearch } from 'react-icons/tb'

import { isStringList, useRemembered } from '@shared/hooks/use-remembered'

import { DnsProviderIcon } from '../integration-icons'
import { AccountsLine, DnsFilterControl, plural } from './wave-dns-parts'
import { DnsRecordRow, DnsRowHead } from './wave-dns-row'
import { IDnsViewProps, isAutomatic } from './wave-dns-view.types'
import classes from './wave-dns.module.css'
import {
    matchesFilter,
    matchesSearch,
    recordState,
    STATE_ORDER,
    TDnsFilter
} from './wave-dns.texts'

/** Свёрнутые домены («провайдер|домен») — помнятся после перезагрузки, как в nodeservice. */
const CLOSED_KEY = 'wave-dns-zones-closed'
const NONE_CLOSED: string[] = []

/**
 * Wave: DNS-записи (вариант А «Зоны», как в nodeservice) — подключённые аккаунты строкой, фильтр и поиск, записи по
 * доменам (домен можно свернуть, свёрнутое остаётся свёрнутым), расхождения — первыми в домене.
 */
export function WaveDnsView(props: IDnsViewProps) {
    const { accounts, busy, data, onAuto, onOpenConnections, onOpenRecord } = props
    const [filter, setFilter] = useState<TDnsFilter>('all')
    const [search, setSearch] = useState('')
    const [closedList, setClosedList] = useRemembered(CLOSED_KEY, NONE_CLOSED, isStringList)
    const closed = new Set(closedList)

    const counts: Record<TDnsFilter, number> = { all: 0, linked: 0, diff: 0, free: 0 }
    for (const record of data.records)
        for (const key of Object.keys(counts) as TDnsFilter[])
            if (matchesFilter(record, key)) counts[key]++

    const narrowing = filter !== 'all' || !!search.trim()
    const zones = data.domains
        .map((domain) => ({
            domain,
            records: data.records
                .filter(
                    (record) =>
                        record.zone === domain.name &&
                        record.provider === domain.provider &&
                        matchesFilter(record, filter) &&
                        matchesSearch(record, search)
                )
                .sort(
                    (a, b) =>
                        STATE_ORDER[recordState(a)] - STATE_ORDER[recordState(b)] ||
                        a.name.localeCompare(b.name)
                ),
            total: data.records.filter(
                (record) => record.zone === domain.name && record.provider === domain.provider
            ).length
        }))
        .filter((zone) => zone.records.length || !narrowing)

    // Заодно забываем домены, которых больше нет, — список в памяти браузера не растёт. Пока какой-то аккаунт не
    // прочитался, его домены просто не пришли: тогда ничего не забываем.
    const zoneKeys = new Set(data.domains.map((domain) => `${domain.provider}|${domain.name}`))
    const toggle = (key: string) =>
        setClosedList((prev) => {
            const kept = prev.filter(
                (item) => item !== key && (data.errors.length > 0 || zoneKeys.has(item))
            )
            return prev.includes(key) ? kept : [...kept, key]
        })

    return (
        <Stack gap="md">
            <AccountsLine accounts={accounts} onOpen={onOpenConnections} />
            {data.errors.map((error) => (
                <Alert color="red" icon={<TbAlertTriangle size={18} />} key={error} variant="light">
                    {error}
                </Alert>
            ))}

            <Group gap="sm" wrap="wrap">
                <DnsFilterControl
                    counts={counts}
                    onChange={setFilter}
                    order={['all', 'linked', 'diff', 'free']}
                    value={filter}
                />
                <TextInput
                    leftSection={<TbSearch size={16} />}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    placeholder={tr('Domain, address or node', 'Домен, адрес или нода')}
                    style={{ flex: 1, maxWidth: 360 }}
                    value={search}
                />
            </Group>

            {filter === 'diff' && !counts.diff && !search.trim() ? (
                <Card p="lg">
                    <Text c="teal.4" fw={600}>
                        {tr(
                            'No differences: the records lead to the node addresses.',
                            'Расхождений нет: адреса записей совпадают с нодами.'
                        )}
                    </Text>
                </Card>
            ) : zones.length === 0 ? (
                <Card p="lg">
                    <Text c="dimmed">
                        {tr('No records match these conditions.', 'Под эти условия записей нет.')}
                    </Text>
                </Card>
            ) : (
                zones.map(({ domain, records, total }) => {
                    const key = `${domain.provider}|${domain.name}`
                    const open = !closed.has(key)
                    const linked = records.filter((record) => record.nodes.length).length
                    return (
                        <Card key={key} p={0}>
                            <UnstyledButton onClick={() => toggle(key)} px="md" py="sm" w="100%">
                                <Group gap="sm" justify="space-between" wrap="nowrap">
                                    <Group gap="sm" miw={0} wrap="nowrap">
                                        {open ? (
                                            <TbChevronDown size={16} />
                                        ) : (
                                            <TbChevronRight size={16} />
                                        )}
                                        <DnsProviderIcon provider={domain.provider} />
                                        <Text c="white" fw={700} truncate="end">
                                            {domain.name}
                                        </Text>
                                    </Group>
                                    <Text c="dimmed" fz={12.5} style={{ flexShrink: 0 }}>
                                        {narrowing
                                            ? `${records.length} ${tr('of', 'из')} ${total}`
                                            : tr(
                                                  `${total} records · ${linked} with nodes`,
                                                  `${total} ${plural(total, 'запись', 'записи', 'записей')} · с нодами ${linked}`
                                              )}
                                    </Text>
                                </Group>
                            </UnstyledButton>
                            <Collapse expanded={open}>
                                <Stack gap={0} pb="xs" px="xs">
                                    <DnsRowHead
                                        labels={[
                                            tr('Record', 'Запись'),
                                            tr('Address', 'Адрес'),
                                            tr('Node', 'Нода'),
                                            tr('State', 'Состояние'),
                                            tr('Auto', 'Автозамена')
                                        ]}
                                    />
                                    {records.length ? (
                                        records.map((record, index) => (
                                            <Fragment key={record.id}>
                                                {index > 0 && <div className={classes.divider} />}
                                                <DnsRecordRow
                                                    automatic={isAutomatic(data, record)}
                                                    busy={busy === `auto:${record.id}`}
                                                    onAuto={(enabled) => onAuto(record, enabled)}
                                                    onOpen={() => onOpenRecord(record)}
                                                    record={record}
                                                />
                                            </Fragment>
                                        ))
                                    ) : (
                                        <Text c="dimmed" fz={13} px="sm" py="xs">
                                            {tr('No records in this zone.', 'В зоне нет записей.')}
                                        </Text>
                                    )}
                                </Stack>
                            </Collapse>
                        </Card>
                    )
                })
            )}

            {data.unmanaged.length > 0 && (
                <Text c="dimmed" fz={12.5}>
                    {tr(
                        'Host domains outside the connected accounts',
                        'Домены хостов вне подключённых аккаунтов'
                    )}
                    : {data.unmanaged.join(', ')}
                </Text>
            )}
        </Stack>
    )
}
