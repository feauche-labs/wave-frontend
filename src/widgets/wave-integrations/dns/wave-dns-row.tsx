import { Box, Group, Stack, Text, UnstyledButton } from '@mantine/core'

import { TWaveDnsRecord } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { AutoSwitch, NodeNames, StateBadge, TypeBadge } from './wave-dns-parts'
import classes from './wave-dns.module.css'
import { ttlText } from './wave-dns.texts'

/**
 * Wave: строка DNS-записи — имя и тип, адрес, нода, состояние, автозамена; нажатие открывает окно записи.
 * На телефоне — карточкой в две строки.
 */
export function DnsRecordRow({
    automatic,
    busy,
    onAuto,
    onOpen,
    record,
    showZone
}: {
    automatic: boolean
    busy: boolean
    onAuto: (enabled: boolean) => void
    onOpen: () => void
    record: TWaveDnsRecord
    /** Показывать зону под именем (плоский список без карточек зон). */
    showZone?: boolean
}) {
    const isMobile = useIsMobile()
    const name = (
        <Stack gap={0} miw={0}>
            <Group gap={6} wrap="nowrap">
                <Text c="white" fw={600} fz="sm" truncate="end">
                    {record.name}
                </Text>
                <TypeBadge type={record.type} />
            </Group>
            <Text c="dimmed" fz={11.5} truncate="end">
                {showZone ? `${record.zone} · ` : ''}
                {ttlText(record)}
            </Text>
        </Stack>
    )
    if (isMobile)
        return (
            <UnstyledButton className={classes.row} onClick={onOpen}>
                <Stack gap={6}>
                    <Group gap="xs" justify="space-between" wrap="nowrap">
                        {name}
                        <AutoSwitch
                            automatic={automatic}
                            busy={busy}
                            onChange={onAuto}
                            record={record}
                        />
                    </Group>
                    <Group gap="xs" wrap="wrap">
                        <StateBadge record={record} />
                        <Text c="gray.4" ff="monospace" fz={12.5}>
                            {record.content}
                        </Text>
                    </Group>
                    {record.nodes.length > 0 && <NodeNames record={record} />}
                </Stack>
            </UnstyledButton>
        )
    return (
        <UnstyledButton className={classes.row} onClick={onOpen}>
            <div className={classes.grid}>
                {name}
                <Text c="gray.3" ff="monospace" fz="sm" truncate="end">
                    {record.content}
                </Text>
                <Box miw={0}>
                    <NodeNames record={record} />
                </Box>
                <Group justify="flex-start" wrap="nowrap">
                    <StateBadge record={record} />
                </Group>
                <Group justify="flex-end" wrap="nowrap">
                    <AutoSwitch
                        automatic={automatic}
                        busy={busy}
                        onChange={onAuto}
                        record={record}
                    />
                </Group>
            </div>
        </UnstyledButton>
    )
}

/** Подписи столбцов над строками (на компьютере). */
export function DnsRowHead({ labels }: { labels: [string, string, string, string, string] }) {
    const isMobile = useIsMobile()
    if (isMobile) return null
    return (
        <div className={`${classes.grid} ${classes.head}`}>
            {labels.map((label, index) => (
                <Text c="dimmed" fw={600} fz={12} key={index} ta={index === 4 ? 'right' : 'left'}>
                    {label}
                </Text>
            ))}
        </div>
    )
}
