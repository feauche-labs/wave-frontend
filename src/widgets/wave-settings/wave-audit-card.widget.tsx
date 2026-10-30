import {
    Badge,
    Button,
    Group,
    Loader,
    SegmentedControl,
    Select,
    Stack,
    Table,
    Text,
    TextInput,
    Tooltip
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { TbKey, TbListDetails, TbLogin, TbSearch, TbUserShield } from 'react-icons/tb'

import {
    TWaveAuditEntry,
    TWaveAuditPeriod,
    useGetWaveAudit
} from '@shared/api/hooks/wave/wave-audit.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

const formatTime = (iso: string, withDate: boolean) =>
    new Date(iso).toLocaleString('ru-RU', {
        ...(withDate ? { day: '2-digit', month: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit',
        second: withDate ? undefined : '2-digit'
    })

/** Названия действий журнала — отдельным набором («audit: …»), чтобы не путать с такими же фразами в интерфейсе. */
const actionLabel = (action: string) => {
    const key = `audit: ${action}`
    const translated = wt(key)
    return translated === key ? wt(action) : translated
}

function ActorCell({ entry }: { entry: TWaveAuditEntry }) {
    const icon =
        entry.actorType === 'api' ? (
            <TbKey color="var(--mantine-color-grape-4)" size={14} />
        ) : entry.actorType === 'admin' ? (
            <TbUserShield color="var(--mantine-color-cyan-4)" size={14} />
        ) : (
            <TbLogin color="var(--mantine-color-gray-5)" size={14} />
        )
    const hint =
        entry.actorType === 'api'
            ? wt('API token')
            : entry.actorType === 'admin'
              ? wt('Administrator')
              : wt('Login attempt')
    return (
        <Tooltip label={hint}>
            <Group gap={6} wrap="nowrap">
                {icon}
                <Text size="sm">{entry.actorName ?? '—'}</Text>
            </Group>
        </Tooltip>
    )
}

/** Wave: журнал действий — кто, что и когда менял (вы или токены API). */
export function WaveAuditCardWidget() {
    const [period, setPeriod] = useState<TWaveAuditPeriod>('today')
    const [actor, setActor] = useState<null | string>(null)
    const [search, setSearch] = useState('')
    const [q] = useDebouncedValue(search.trim(), 400)
    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useGetWaveAudit({
        period,
        actor,
        q
    })

    const items = data?.pages.flatMap((page) => page.items) ?? []
    const actors = data?.pages[0]?.actors ?? []
    const withDate = period !== 'today'

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('Who changed what and when — you or API tokens')}
                icon={<TbListDetails size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={wt('Action log')}
            />
            <SettingsCardShared.Content>
                <Stack gap="sm">
                    <Group gap="sm" wrap="wrap">
                        <SegmentedControl
                            data={[
                                { value: 'today', label: wt('Today') },
                                { value: '7d', label: wt('7 days') },
                                { value: '30d', label: wt('30 days') },
                                { value: '90d', label: wt('90 days') }
                            ]}
                            onChange={(value) => setPeriod(value as TWaveAuditPeriod)}
                            size="xs"
                            value={period}
                        />
                        <Select
                            allowDeselect={false}
                            data={[
                                { value: '', label: wt('Everyone') },
                                ...actors.map((name) => ({ value: name, label: name }))
                            ]}
                            onChange={(value) => setActor(value || null)}
                            size="xs"
                            value={actor ?? ''}
                            w={180}
                        />
                        <TextInput
                            leftSection={<TbSearch size={14} />}
                            onChange={(e) => setSearch(e.currentTarget.value)}
                            placeholder={wt('Search by user, node, IP')}
                            size="xs"
                            style={{ flex: 1, minWidth: 180 }}
                            value={search}
                        />
                    </Group>

                    {isLoading ? (
                        <Group justify="center" py="xl">
                            <Loader color="cyan" type="dots" />
                        </Group>
                    ) : items.length === 0 ? (
                        <Text c="dimmed" py="lg" size="sm" ta="center">
                            {wt('No actions for this period')}
                        </Text>
                    ) : (
                        <Table highlightOnHover verticalSpacing={6}>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th w={withDate ? 130 : 100}>{wt('Time')}</Table.Th>
                                    <Table.Th>{wt('Who')}</Table.Th>
                                    <Table.Th>{wt('Action')}</Table.Th>
                                    <Table.Th>{wt('Object')}</Table.Th>
                                    <Table.Th>IP</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {items.map((entry) => (
                                    <Table.Tr key={entry.id}>
                                        <Table.Td>
                                            <Text ff="monospace" size="sm">
                                                {formatTime(entry.createdAt, withDate)}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <ActorCell entry={entry} />
                                        </Table.Td>
                                        <Table.Td>
                                            <Group gap={6} wrap="nowrap">
                                                <Text size="sm">{actionLabel(entry.action)}</Text>
                                                {entry.status >= 400 && (
                                                    <Tooltip
                                                        label={`${wt('Server answered')} ${entry.status}`}
                                                    >
                                                        <Badge
                                                            color="red"
                                                            size="xs"
                                                            variant="light"
                                                        >
                                                            {wt('error')}
                                                        </Badge>
                                                    </Tooltip>
                                                )}
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text lineClamp={1} maw={260} size="sm">
                                                {entry.target ?? '—'}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text c="dimmed" ff="monospace" size="xs">
                                                {entry.ip?.replace('::ffff:', '') ?? '—'}
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    )}

                    {hasNextPage && (
                        <Group justify="center">
                            <Button
                                color="gray"
                                loading={isFetchingNextPage}
                                onClick={() => void fetchNextPage()}
                                size="xs"
                                variant="light"
                            >
                                {wt('Show more')}
                            </Button>
                        </Group>
                    )}

                    <Text c="dimmed" size="xs">
                        {wt(
                            'Entries are kept for 90 days. Passwords and request contents are never written to the log.'
                        )}
                    </Text>
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}
