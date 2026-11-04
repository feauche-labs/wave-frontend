import { MRT_ColumnDef } from '@kastov/mantine-react-table-open'
import { Badge, Group, Text, ThemeIcon, Tooltip } from '@mantine/core'
import { useMemo } from 'react'
import { TbKey, TbLogin, TbRobot, TbUserShield } from 'react-icons/tb'

import { TWaveAuditEntry } from '@shared/api/hooks/wave/wave-audit.hooks'
import { wt } from '@shared/i18n/wave-translate'

import {
    actionLabel,
    actorKind,
    logTime,
    sectionOf,
    targetLabel,
    WAVE_LOG_SECTIONS
} from './wave-logs.texts'

const selectProps = (data: { label: string; value: string }[]) => ({
    comboboxProps: { transitionProps: { transition: 'fade' as const, duration: 200 } },
    checkIconPosition: 'left' as const,
    data
})

/** Wave: столбцы «Логов». Фильтры столбцов уходят на сервер (листание и фильтры — там). */
export const useWaveLogsColumns = (lists: { actions: string[]; actors: string[] }) =>
    useMemo<MRT_ColumnDef<TWaveAuditEntry>[]>(
        () => [
            {
                accessorKey: 'createdAt',
                header: wt('Time'),
                enableColumnFilter: false,
                size: 170,
                Cell: ({ cell }) => (
                    <Text ff="monospace" size="sm">
                        {logTime(cell.getValue<string>())}
                    </Text>
                )
            },
            {
                accessorKey: 'section',
                header: wt('Section'),
                size: 190,
                filterVariant: 'select',
                mantineFilterSelectProps: selectProps(
                    WAVE_LOG_SECTIONS.map((section) => ({
                        value: section.key,
                        label: wt(section.label)
                    }))
                ),
                Cell: ({ cell }) => {
                    const section = sectionOf(cell.getValue<string>())
                    return (
                        <Group gap="xs" wrap="nowrap">
                            <ThemeIcon color={section.color} size="md" variant="soft">
                                <section.Icon size={16} />
                            </ThemeIcon>
                            <Text size="sm">{wt(section.label)}</Text>
                        </Group>
                    )
                }
            },
            {
                accessorKey: 'actorName',
                header: wt('Who'),
                size: 190,
                filterVariant: 'select',
                mantineFilterSelectProps: selectProps(
                    lists.actors.map((name) => ({ value: name, label: name }))
                ),
                Cell: ({ row }) => {
                    const entry = row.original
                    const kind = actorKind(entry)
                    const Icon =
                        entry.actorType === 'api'
                            ? TbKey
                            : entry.actorType === 'admin'
                              ? TbUserShield
                              : entry.actorType === 'system'
                                ? TbRobot
                                : TbLogin
                    return (
                        <Tooltip label={kind.label} withArrow>
                            <Group gap={6} wrap="nowrap">
                                <Icon color={`var(--mantine-color-${kind.color}-4)`} size={16} />
                                <Text size="sm" truncate="end">
                                    {entry.actorName ??
                                        (entry.actorType === 'system' ? wt('Panel') : '—')}
                                </Text>
                            </Group>
                        </Tooltip>
                    )
                }
            },
            {
                accessorKey: 'action',
                grow: true,
                header: wt('Action'),
                size: 300,
                filterVariant: 'select',
                mantineFilterSelectProps: selectProps(
                    lists.actions
                        .map((action) => ({ value: action, label: actionLabel(action) }))
                        .sort((a, b) => a.label.localeCompare(b.label))
                ),
                Cell: ({ cell }) => (
                    <Text size="sm" truncate="end">
                        {actionLabel(cell.getValue<string>())}
                    </Text>
                )
            },
            {
                accessorKey: 'target',
                grow: true,
                header: wt('Object'),
                size: 280,
                Cell: ({ row }) => {
                    const label = targetLabel(row.original)
                    return (
                        <Text
                            c={label ? undefined : 'dimmed'}
                            size="sm"
                            title={label ?? undefined}
                            truncate="end"
                        >
                            {label ?? '—'}
                        </Text>
                    )
                }
            },
            {
                accessorKey: 'ip',
                header: 'IP',
                size: 150,
                Cell: ({ cell }) => (
                    <Text c="dimmed" ff="monospace" size="sm">
                        {cell.getValue<null | string>()?.replace('::ffff:', '') ?? '—'}
                    </Text>
                )
            },
            {
                accessorKey: 'status',
                header: wt('Result'),
                size: 150,
                filterVariant: 'select',
                mantineFilterSelectProps: selectProps([
                    { value: 'ok', label: wt('Succeeded') },
                    { value: 'error', label: wt('Error') }
                ]),
                Cell: ({ cell }) => {
                    const status = cell.getValue<number>()
                    return status >= 400 ? (
                        <Tooltip label={`${wt('Server answered')} ${status}`} withArrow>
                            <Badge color="red" radius="sm" variant="light">
                                {wt('Error')} · {status}
                            </Badge>
                        </Tooltip>
                    ) : (
                        <Badge color="teal" radius="sm" variant="light">
                            {wt('Succeeded')}
                        </Badge>
                    )
                }
            }
        ],
        [lists.actions, lists.actors]
    )
