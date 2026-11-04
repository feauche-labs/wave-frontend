import { Badge, Group, Modal, ScrollArea, Stack, Text, TextInput } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbSearch } from 'react-icons/tb'

import { TWaveDnsChange } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { DnsProviderIcon } from '../integration-icons'
import { changeView } from './wave-dns.texts'

/** Wave: история замен DNS-записей — вручную, автозаменой и при переключении на резервный IP. */

export function DnsChangeRow({ change }: { change: TWaveDnsChange }) {
    const view = changeView(change)
    const provider = change.provider === 'regru' ? 'regru' : 'cloudflare'
    return (
        <Stack
            gap={2}
            px="sm"
            py={8}
            style={{
                borderRadius: 'var(--mantine-radius-md)',
                background: 'rgb(255 255 255 / 3%)'
            }}
        >
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Group gap={8} miw={0} wrap="nowrap">
                    <DnsProviderIcon provider={provider} size={14} />
                    <Text c="white" fw={600} fz="sm" truncate="end">
                        {change.domain}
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
                </Group>
                <Text c="dimmed" fz={12} style={{ flexShrink: 0 }}>
                    {when(Date.parse(change.createdAt))}
                </Text>
            </Group>
            <Text c="gray.4" ff="monospace" fz={12.5}>
                {change.fromAddress} → {change.toAddress}
            </Text>
            {(change.nodeName || change.actor || change.error) && (
                <Text c={change.error ? 'red.4' : 'dimmed'} fz={12}>
                    {[
                        change.nodeName ? `${tr('node', 'нода')} ${change.nodeName}` : null,
                        change.actor,
                        change.error
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
            )}
        </Stack>
    )
}

export function WaveDnsHistoryModal({
    history,
    onClose,
    opened
}: {
    history: TWaveDnsChange[]
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    const [query, setQuery] = useState('')
    const needle = query.trim().toLowerCase()
    const items = needle
        ? history.filter((item) =>
              [item.domain, item.fromAddress, item.toAddress, item.nodeName ?? ''].some((value) =>
                  value.toLowerCase().includes(needle)
              )
          )
        : history
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={640}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Replacement history', 'История замен')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Address changes in DNS records: manual, automatic and on reserve IP switches.',
                            'Замены адресов в DNS-записях: вручную, автозаменой и при переключении на резервный IP.'
                        )}
                    </Text>
                </Stack>
            }
        >
            <Stack gap="sm">
                <TextInput
                    leftSection={<TbSearch size={16} />}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder={tr('Domain, address or node', 'Домен, адрес или нода')}
                    value={query}
                />
                <ScrollArea.Autosize mah={isMobile ? undefined : 520}>
                    <Stack gap={6}>
                        {items.length ? (
                            items.map((item) => <DnsChangeRow change={item} key={item.uuid} />)
                        ) : (
                            <Text c="dimmed" fz={13} py="md" ta="center">
                                {history.length
                                    ? tr('Nothing found.', 'Ничего не найдено.')
                                    : tr('There were no replacements yet.', 'Замен пока не было.')}
                            </Text>
                        )}
                    </Stack>
                </ScrollArea.Autosize>
            </Stack>
        </Modal>
    )
}
