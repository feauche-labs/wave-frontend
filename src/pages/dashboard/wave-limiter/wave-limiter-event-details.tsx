import {
    Anchor,
    Badge,
    Card,
    Divider,
    Group,
    SimpleGrid,
    Stack,
    Table,
    Text,
    Title
} from '@mantine/core'
import { ReactNode } from 'react'
import { TbExternalLink } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

import { asRecord, asRows, bytesText, dateText, fill, ILimiterEvent } from './wave-limiter.types'

function Metric({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div>
            <Text c="dimmed" size="xs">
                {label}
            </Text>
            <Text fw={600} mt={3} size="sm">
                {value}
            </Text>
        </div>
    )
}

/** Сводка движка: нарушения за сутки и неделю, частые нарушители, высокий трафик. */
export function LimiterReportDetails({ data }: { data: Record<string, unknown> }) {
    const stats = asRecord(data.violations)
    const traffic = asRecord(data.heavyTraffic)
    const top = asRows(stats.Top)
    const heavy = asRows(traffic.Rows ?? traffic.Top)
    return (
        <Stack gap="md">
            <SimpleGrid cols={{ base: 2, sm: 3 }}>
                <Metric
                    label={wt('Violations in 24 hours')}
                    value={String(stats.Count24h ?? '—')}
                />
                <Metric label={wt('In 7 days')} value={String(stats.CountWeek ?? '—')} />
                <Metric
                    label={wt('Users with heavy traffic')}
                    value={String(traffic.Total ?? heavy.length)}
                />
            </SimpleGrid>
            {top.length > 0 && (
                <>
                    <Title order={5}>{wt('Frequent violations this week')}</Title>
                    <Table>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{wt('User')}</Table.Th>
                                <Table.Th>{wt('Violations')}</Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {top.map((row, i) => (
                                <Table.Tr key={i}>
                                    <Table.Td>{String(row.Username || row.UserID || '—')}</Table.Td>
                                    <Table.Td>{String(row.Count ?? '—')}</Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </>
            )}
            {heavy.length > 0 && (
                <>
                    <Title order={5}>{wt('Heavy traffic')}</Title>
                    <Table.ScrollContainer minWidth={480}>
                        <Table>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{wt('User')}</Table.Th>
                                    <Table.Th>{wt('This week')}</Table.Th>
                                    <Table.Th>{wt('Days above the threshold')}</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {heavy.map((row, i) => (
                                    <Table.Tr key={i}>
                                        <Table.Td>
                                            {String(
                                                row.Name ??
                                                    row.Username ??
                                                    asRecord(row.User).username ??
                                                    row.UserID ??
                                                    '—'
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            {bytesText(row.Week ?? row.WeekTotal ?? row.Bytes)}
                                        </Table.Td>
                                        <Table.Td>
                                            {String(row.Days ?? row.HeavyDays ?? '—')}
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                </>
            )}
        </Stack>
    )
}

/** Подробности события: адреса и ноды, трафик, общий HWID, обращения к подписке, устройства. */
export function LimiterEventDetails({ event }: { event: ILimiterEvent }) {
    const payload = event.payload ?? {}
    const data = payload.data ?? {}
    const evidence = payload.evidence
    const isIp = ['violation_detected', 'soft_violation_detected'].includes(event.eventType)
    const isTraffic = event.eventType.startsWith('traffic_')
    const accounts = asRows(data.Accounts)
    const ips = Array.isArray(event.ips) ? event.ips : []
    return (
        <Stack gap="md" pt="md">
            <Divider />
            <Group gap="sm" justify="space-between">
                <Text c="dimmed" size="sm">
                    {wt('User ID')} {event.userId ?? '—'} ·{' '}
                    {dateText(event.occurredAt ?? event.createdAt)}
                </Text>
                {event.subscriptionUrl && (
                    <Anchor
                        href={event.subscriptionUrl}
                        rel="noopener noreferrer"
                        size="sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        target="_blank"
                    >
                        {wt('Open subscription')} <TbExternalLink size={16} />
                    </Anchor>
                )}
            </Group>
            {isIp && (
                <>
                    <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
                        <Metric label={wt('Device limit')} value={event.deviceLimit} />
                        <Metric label={wt('Unique IPs')} value={event.uniqueIpCount ?? '—'} />
                        <Metric label={wt('IPs on nodes')} value={event.connectionCount ?? '—'} />
                        <Metric label={wt('After grouping')} value={event.observedCount} />
                        <Metric
                            label={wt('Excess')}
                            value={`+${Math.max(0, event.observedCount - event.deviceLimit)}`}
                        />
                        <Metric
                            label={wt('Violations in 24 hours')}
                            value={event.violations24h ?? '—'}
                        />
                    </SimpleGrid>
                    {payload.violation?.effective_limit !== undefined && (
                        <Text c="dimmed" size="xs">
                            {fill(
                                wt(
                                    'Threshold with tolerance: {limit} · Subnets: {subnets} · Provider groups: {asn}'
                                ),
                                {
                                    limit: payload.violation.effective_limit,
                                    subnets: payload.violation.subnet_count ?? '—',
                                    asn: payload.violation.asn_group_count ?? '—'
                                }
                            )}
                        </Text>
                    )}
                    <Title order={5}>{wt('IP addresses and nodes')}</Title>
                    {ips.length ? (
                        <Table.ScrollContainer minWidth={580}>
                            <Table striped verticalSpacing="sm">
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th>IP</Table.Th>
                                        <Table.Th>{wt('Provider')}</Table.Th>
                                        <Table.Th>{wt('Node')}</Table.Th>
                                        <Table.Th>{wt('Last seen')}</Table.Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {ips.map((ip, i) => {
                                        const nodes = ip.nodes?.length ? ip.nodes : [ip]
                                        return (
                                            <Table.Tr key={`${ip.ip}-${i}`}>
                                                <Table.Td>
                                                    <Text ff="monospace" size="sm">
                                                        {ip.ip}
                                                    </Text>
                                                </Table.Td>
                                                <Table.Td>
                                                    <Text size="sm">{ip.asn_org || '—'}</Text>
                                                    {Boolean(ip.asn) && (
                                                        <Text c="dimmed" size="xs">
                                                            AS{ip.asn}
                                                        </Text>
                                                    )}
                                                </Table.Td>
                                                <Table.Td>
                                                    <Stack gap={4}>
                                                        {nodes.map((node, j) => (
                                                            <Text key={j} size="sm">
                                                                {node.node_name ||
                                                                    node.node_uuid ||
                                                                    '—'}
                                                            </Text>
                                                        ))}
                                                    </Stack>
                                                </Table.Td>
                                                <Table.Td>
                                                    <Stack gap={4}>
                                                        {nodes.map((node, j) => (
                                                            <Text c="dimmed" key={j} size="xs">
                                                                {dateText(node.last_seen)}
                                                            </Text>
                                                        ))}
                                                    </Stack>
                                                </Table.Td>
                                            </Table.Tr>
                                        )
                                    })}
                                </Table.Tbody>
                            </Table>
                        </Table.ScrollContainer>
                    ) : (
                        <Text c="dimmed" size="sm">
                            {wt('No IP addresses were saved for this event.')}
                        </Text>
                    )}
                </>
            )}
            {isTraffic && (
                <>
                    <SimpleGrid cols={{ base: 2, sm: 4 }}>
                        <Metric label={wt('Traffic per day')} value={bytesText(data.Bytes)} />
                        <Metric label={wt('Usual traffic')} value={bytesText(data.Norm)} />
                        <Metric
                            label={wt('Above the usual')}
                            value={
                                data.Ratio !== undefined ? `${Number(data.Ratio).toFixed(1)}×` : '—'
                            }
                        />
                        <Metric label={wt('Traffic per week')} value={bytesText(data.WeekTotal)} />
                    </SimpleGrid>
                    <Text c="dimmed" size="sm">
                        {event.eventType === 'traffic_heavy'
                            ? fill(wt('{days} days above {bytes} in {window} days'), {
                                  days: String(data.HeavyDays ?? '—'),
                                  bytes: bytesText(data.HeavyBytes),
                                  window: String(data.HeavyWindow ?? 7)
                              })
                            : fill(wt('The usual traffic is counted over {days} days'), {
                                  days: String(data.NormDays ?? '—')
                              })}{' '}
                        · {wt('Violations in 24 hours')}: {String(data.Violations ?? '—')}
                    </Text>
                    <Table.ScrollContainer minWidth={360}>
                        <Table>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{wt('Node')}</Table.Th>
                                    <Table.Th>{wt('Traffic')}</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {asRows(data.Nodes).map((node, i) => (
                                    <Table.Tr key={i}>
                                        <Table.Td>{String(node.Name ?? '—')}</Table.Td>
                                        <Table.Td>{bytesText(node.Bytes)}</Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                    {Array.isArray(data.History) && data.History.length > 0 && (
                        <>
                            <Title order={5}>{wt('Daily traffic history')}</Title>
                            <Group>
                                {data.History.map((value, i) => (
                                    <Card key={i} p="xs" withBorder>
                                        <Text c="dimmed" size="xs">
                                            {fill(wt('Day {n}'), { n: i + 1 })}
                                        </Text>
                                        <Text size="sm">{bytesText(value)}</Text>
                                    </Card>
                                ))}
                            </Group>
                        </>
                    )}
                </>
            )}
            {event.eventType === 'shared_hwid' && (
                <>
                    <SimpleGrid cols={{ base: 1, sm: 3 }}>
                        <Metric label={wt('Device')} value={String(data.Device ?? '—')} />
                        <Metric label={wt('App')} value={String(data.App ?? '—')} />
                        <Metric
                            label={wt('Account created')}
                            value={dateText(String(data.Created ?? ''))}
                        />
                    </SimpleGrid>
                    <Text ff="monospace" size="xs" style={{ overflowWrap: 'anywhere' }}>
                        HWID: {String(data.HWID ?? '—')}
                    </Text>
                    <Title order={5}>{wt('Accounts with this device')}</Title>
                    <Table.ScrollContainer minWidth={650}>
                        <Table striped>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>{wt('User')}</Table.Th>
                                    <Table.Th>{wt('Status')}</Table.Th>
                                    <Table.Th>{wt('Squads')}</Table.Th>
                                    <Table.Th>{wt('First / last seen')}</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {accounts.map((account, i) => (
                                    <Table.Tr key={i}>
                                        <Table.Td>
                                            {String(account.Username ?? account.UserID ?? '—')}
                                        </Table.Td>
                                        <Table.Td>
                                            {account.Deleted
                                                ? wt('Account deleted')
                                                : String(account.Status ?? '—')}
                                            {Boolean(account.DeviceRemoved) && (
                                                <Text c="dimmed" size="xs">
                                                    {wt('Device removed')}
                                                </Text>
                                            )}
                                        </Table.Td>
                                        <Table.Td>
                                            {Array.isArray(account.Squads)
                                                ? account.Squads.join(', ')
                                                : '—'}
                                        </Table.Td>
                                        <Table.Td>
                                            <Text size="xs">
                                                {dateText(String(account.Created ?? ''))}
                                            </Text>
                                            <Text size="xs">
                                                {dateText(String(account.Seen ?? ''))}
                                            </Text>
                                        </Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                    {Number(data.Hidden) > 0 && (
                        <Text c="dimmed" size="xs">
                            {fill(wt('More matches: {n}'), { n: String(data.Hidden) })}
                        </Text>
                    )}
                </>
            )}
            {evidence?.Fetches && (
                <>
                    <Title order={5}>{wt('Subscription requests')}</Title>
                    <Text c="dimmed" size="xs">
                        {fill(
                            wt(
                                'Requests: {total} · Unique IPs: {ips} · Providers: {asn} · Apps: {apps}'
                            ),
                            {
                                total: evidence.Fetches.Total,
                                ips: evidence.Fetches.IPs,
                                asn: evidence.Fetches.ASNs,
                                apps: evidence.Fetches.Apps
                            }
                        )}
                    </Text>
                    <Table.ScrollContainer minWidth={540}>
                        <Table striped>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th>IP</Table.Th>
                                    <Table.Th>{wt('Provider')}</Table.Th>
                                    <Table.Th>{wt('App')}</Table.Th>
                                    <Table.Th>{wt('Requests')}</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {evidence.Fetches.Rows.map((row, i) => (
                                    <Table.Tr key={i}>
                                        <Table.Td>
                                            <Group gap="xs">
                                                <Text ff="monospace" size="sm">
                                                    {row.IP}
                                                </Text>
                                                {row.Online && (
                                                    <Badge color="teal" size="xs">
                                                        {wt('Online')}
                                                    </Badge>
                                                )}
                                            </Group>
                                        </Table.Td>
                                        <Table.Td>{row.Org || '—'}</Table.Td>
                                        <Table.Td>{row.Apps?.join(', ') || '—'}</Table.Td>
                                        <Table.Td>{row.Count}</Table.Td>
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </Table.ScrollContainer>
                </>
            )}
            {!!evidence?.Devices?.Items.length && (
                <>
                    <Title order={5}>{wt('HWID devices')}</Title>
                    <Table>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>{wt('Device')}</Table.Th>
                                <Table.Th>{wt('App')}</Table.Th>
                                <Table.Th>{wt('Last seen')}</Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {evidence.Devices.Items.map((device, i) => (
                                <Table.Tr key={i}>
                                    <Table.Td>{device.Name || '—'}</Table.Td>
                                    <Table.Td>{device.App || '—'}</Table.Td>
                                    <Table.Td>{dateText(device.Seen)}</Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </>
            )}
            {event.eventType === 'daily_report' && <LimiterReportDetails data={data} />}
        </Stack>
    )
}
