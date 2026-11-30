import {
    Alert,
    Badge,
    Button,
    Card,
    Divider,
    Group,
    Menu,
    Modal,
    NumberInput,
    Select,
    SimpleGrid,
    Skeleton,
    Stack,
    Table,
    Tabs,
    Text,
    TextInput,
    Title,
    UnstyledButton
} from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import {
    TbChevronDown,
    TbChevronUp,
    TbDots,
    TbRefresh,
    TbSearch,
    TbSettings,
    TbShieldCheck
} from 'react-icons/tb'
import { Link } from 'react-router'

import { instance } from '@shared/api/axios'
import { ROUTES } from '@shared/constants'
import { wt } from '@shared/i18n/wave-translate'
import { Page, PageHeaderShared } from '@shared/ui'

import { LimiterEventDetails, LimiterReportDetails } from './wave-limiter-event-details'
import {
    actionTitle,
    dateText,
    errorText,
    eventTitle,
    fill,
    ILimiterAudit,
    ILimiterEvent,
    ILimiterSettings,
    ILimiterStatus,
    ILimiterSummary,
    LIMITER_API,
    LIMITER_DEFAULTS,
    sourceTitle,
    TLimiterIgnoredUser
} from './wave-limiter.types'

interface IActionDraft {
    action: string
    minutes: number
    requestId: string
    userId: string
    username: string
}

const eventColor = (type: string): string =>
    type === 'soft_violation_detected'
        ? 'blue'
        : type === 'shared_hwid'
          ? 'violet'
          : type.startsWith('traffic_')
            ? 'orange'
            : 'yellow'

const stateOf = (event: ILimiterEvent): string =>
    event.state?.ignored ? 'ignored' : event.userStatus === 'DISABLED' ? 'disabled' : 'active'

function UserStatus({ event }: { event: ILimiterEvent }) {
    if (event.state?.ignored)
        return (
            <Badge color="gray" variant="light">
                {event.state.permanentIgnore
                    ? wt('In exceptions')
                    : fill(wt('Ignored until {date}'), {
                          date: dateText(event.state.ignoredUntil)
                      })}
            </Badge>
        )
    if (event.userStatus === 'DISABLED')
        return (
            <Badge color="red" variant="light">
                {event.state?.restoreAt
                    ? fill(wt('Disabled until {date}'), { date: dateText(event.state.restoreAt) })
                    : wt('Disabled')}
            </Badge>
        )
    if (event.userStatus && event.userStatus !== 'ACTIVE')
        return (
            <Badge color="gray" variant="light">
                {(
                    { EXPIRED: wt('Expired'), LIMITED: wt('Traffic limit') } as Record<
                        string,
                        string
                    >
                )[event.userStatus] ?? event.userStatus}
            </Badge>
        )
    return null
}

const actionHint = (action: string): string =>
    ({
        disable: wt('The subscription stays disabled until you enable it yourself.'),
        disable_temp: wt(
            'The subscription is disabled and turns on by itself after the chosen period.'
        ),
        drop: wt(
            'Active connections of the user are reset on all available nodes. The user can connect again.'
        ),
        ignore_temp: wt('The user is skipped by checks until the period ends.'),
        ignore: wt('The user is skipped by checks until you remove them from exceptions.'),
        unignore: wt('The user is checked by Limiter again.'),
        enable: wt('The subscription is enabled; a temporary block, if any, is cancelled.')
    })[action] ?? ''

const EMPTY_STATUS: ILimiterStatus = {
    installed: true,
    running: false,
    ready: false,
    restoring: false,
    lastCheck: null
}

async function fetchOverview(): Promise<{
    audits: ILimiterAudit[]
    events: ILimiterEvent[]
    settings: ILimiterSettings
    status: ILimiterStatus
    summary: ILimiterSummary
}> {
    const [a, b, c, d, e] = await Promise.all([
        instance.get(`${LIMITER_API}/settings`),
        instance.get(`${LIMITER_API}/events`),
        instance.get(`${LIMITER_API}/status`),
        instance.get(`${LIMITER_API}/summary`),
        instance.get(`${LIMITER_API}/actions`)
    ])
    return {
        settings: a.data.response,
        events: b.data.response,
        status: c.data.response,
        summary: d.data.response,
        audits: e.data.response
    }
}

/**
 * Wave: «Инструменты» → Limiter. События (превышение лимита устройств, аномалии трафика, общий HWID), действия с
 * подписками, статистика, история действий, исключения. Кнопки те же, что в Telegram, и состояние общее.
 */
export function WaveLimiterPage() {
    const [notice, setNotice] = useState('')
    const [tab, setTab] = useState<null | string>('events')
    const [search, setSearch] = useState('')
    const [kind, setKind] = useState('all')
    const [stateFilter, setStateFilter] = useState('all')
    const [period, setPeriod] = useState('all')
    const [expanded, setExpanded] = useState<Set<string>>(new Set())
    const [draft, setDraft] = useState<IActionDraft | null>(null)
    const [acting, setActing] = useState(false)
    const [actionError, setActionError] = useState('')
    const [duration, setDuration] = useState('1440')
    const [hideError, setHideError] = useState(false)

    // Всё, что показывает страница, — одним запросом раз в 30 секунд.
    const overview = useQuery({
        queryKey: ['wave-limiter', 'overview'],
        queryFn: fetchOverview,
        refetchInterval: 30_000
    })
    const ignoredQuery = useQuery({
        queryKey: ['wave-limiter', 'ignored'],
        queryFn: async () =>
            (await instance.get(`${LIMITER_API}/ignored`)).data.response as TLimiterIgnoredUser[],
        enabled: tab === 'ignored',
        refetchInterval: 30_000
    })

    const settings = overview.data?.settings ?? LIMITER_DEFAULTS
    const events = useMemo(() => overview.data?.events ?? [], [overview.data])
    const audits = overview.data?.audits ?? []
    const status = overview.data?.status ?? EMPTY_STATUS
    const summary = overview.data?.summary ?? null
    const ignored = ignoredQuery.data ?? []
    const ignoredError = ignoredQuery.error ? errorText(ignoredQuery.error) : ''
    const loading = overview.isPending
    const refreshing = overview.isFetching && !overview.isPending
    const error = overview.error && !hideError ? errorText(overview.error) : ''
    // «Сейчас» для фильтра периода — время последнего обновления данных.
    const now = overview.dataUpdatedAt

    const refresh = async () => {
        setHideError(false)
        await overview.refetch()
        if (tab === 'ignored') await ignoredQuery.refetch()
    }

    const listed = useMemo(
        () => events.filter((event) => event.eventType !== 'daily_report'),
        [events]
    )

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase()
        const cutoff = period === 'all' ? 0 : now - Number(period) * 3_600_000
        return listed.filter(
            (event) =>
                (kind === 'all' || event.eventType === kind) &&
                (stateFilter === 'all' || stateOf(event) === stateFilter) &&
                Date.parse(event.createdAt) >= cutoff &&
                (!q ||
                    [
                        event.username,
                        event.userId,
                        ...(Array.isArray(event.ips) ? event.ips : []).flatMap((ip) => [
                            ip.ip,
                            ip.node_name,
                            ...(ip.nodes ?? []).map((n) => n.node_name)
                        ])
                    ].some((value) => value?.toLowerCase().includes(q)))
        )
    }, [listed, kind, stateFilter, period, search, now])

    const openAction = (userId: string, username: string, action: string, minutes = 0) => {
        setActionError('')
        setDuration(String(minutes || 1440))
        setDraft({ userId, username, action, minutes, requestId: crypto.randomUUID() })
    }

    const confirmAction = async () => {
        if (!draft) return
        setActing(true)
        setActionError('')
        try {
            const result = await instance.post(`${LIMITER_API}/users/${draft.userId}/actions`, {
                action: draft.action,
                minutes: draft.minutes,
                requestId: draft.requestId
            })
            setNotice(
                result.data.response.warning ??
                    fill(wt('Done: {action}. User {user}.'), {
                        action: actionTitle(draft.action),
                        user: draft.username
                    })
            )
            setDraft(null)
            await refresh()
        } catch (e) {
            setActionError(errorText(e))
        } finally {
            setActing(false)
        }
    }

    const toggle = (id: string) =>
        setExpanded((current) => {
            const next = new Set(current)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })

    const actionsFor = (event: ILimiterEvent) => {
        if (!event.userId || !event.userExists)
            return (
                <Text c="dimmed" size="xs">
                    {wt('The user has been deleted. The event is kept in the history.')}
                </Text>
            )
        const disabled = !status.ready || !settings.enabled
        const id = event.userId
        const name = event.username
        return (
            <Group gap="xs" wrap="wrap">
                {event.userStatus === 'DISABLED' ? (
                    <Button
                        color="teal"
                        disabled={!status.ready && !(status.restoring && status.running)}
                        onClick={() => openAction(id, name, 'enable')}
                        variant="light"
                    >
                        {wt('Enable subscription')}
                    </Button>
                ) : (
                    settings.mode === 'manual' && (
                        <>
                            <Button
                                color="red"
                                disabled={disabled}
                                onClick={() => openAction(id, name, 'disable_temp', 1440)}
                                variant="light"
                            >
                                {wt('Disable for 1 day')}
                            </Button>
                            <Button
                                color="red"
                                disabled={disabled}
                                onClick={() => openAction(id, name, 'disable')}
                                variant="subtle"
                            >
                                {wt('Disable for good')}
                            </Button>
                        </>
                    )
                )}
                {event.state?.ignored ? (
                    <Button
                        color="gray"
                        disabled={disabled}
                        onClick={() => openAction(id, name, 'unignore')}
                        variant="light"
                    >
                        {wt('Remove from exceptions')}
                    </Button>
                ) : (
                    <Button
                        color="gray"
                        disabled={disabled}
                        onClick={() => openAction(id, name, 'ignore_temp', 360)}
                        variant="light"
                    >
                        {wt('Ignore for 6 hours')}
                    </Button>
                )}
                <Menu position="bottom-end" withinPortal>
                    <Menu.Target>
                        <Button
                            color="gray"
                            disabled={disabled}
                            rightSection={<TbDots size={17} />}
                            variant="subtle"
                        >
                            {wt('More')}
                        </Button>
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Item onClick={() => openAction(id, name, 'drop')}>
                            {wt('Reset connections')}
                        </Menu.Item>
                        <Menu.Item
                            disabled={event.state?.permanentIgnore}
                            onClick={() =>
                                openAction(
                                    id,
                                    name,
                                    'ignore_temp',
                                    settings.ignoreDurationMinutes || 360
                                )
                            }
                        >
                            {event.state?.permanentIgnore
                                ? wt('Remove the permanent exception first')
                                : wt('Ignore for another period')}
                        </Menu.Item>
                        <Menu.Item onClick={() => openAction(id, name, 'ignore')}>
                            {wt('Ignore for good')}
                        </Menu.Item>
                        {settings.mode === 'auto' && event.userStatus !== 'DISABLED' && (
                            <>
                                <Menu.Divider />
                                <Menu.Item
                                    color="red"
                                    onClick={() => openAction(id, name, 'disable_temp', 1440)}
                                >
                                    {wt('Disable for a while')}
                                </Menu.Item>
                                <Menu.Item
                                    color="red"
                                    onClick={() => openAction(id, name, 'disable')}
                                >
                                    {wt('Disable for good')}
                                </Menu.Item>
                            </>
                        )}
                    </Menu.Dropdown>
                </Menu>
            </Group>
        )
    }

    const statusBadge = status.ready
        ? { color: 'teal', text: wt('Working') }
        : settings.enabled
          ? { color: 'yellow', text: wt('Starting') }
          : { color: 'gray', text: wt('Off') }

    const timed = draft !== null && ['disable_temp', 'ignore_temp'].includes(draft.action)

    return (
        <Page title="Limiter">
            <Stack gap="md">
                <PageHeaderShared
                    actions={
                        <Group gap="xs">
                            <Button
                                leftSection={<TbRefresh size={18} />}
                                loading={refreshing}
                                onClick={() => void refresh()}
                                variant="default"
                            >
                                {wt('Refresh')}
                            </Button>
                            <Button
                                component={Link}
                                leftSection={<TbSettings size={18} />}
                                to={ROUTES.DASHBOARD.TOOLS.LIMITER_SETTINGS}
                                variant="light"
                            >
                                {wt('Settings')}
                            </Button>
                        </Group>
                    }
                    description={wt(
                        'Device limit violations, connections and actions with subscriptions'
                    )}
                    icon={<TbShieldCheck size={24} />}
                    title="Limiter"
                />

                {error && (
                    <Alert
                        color="red"
                        onClose={() => setHideError(true)}
                        title={wt('Could not refresh the data')}
                        withCloseButton
                    >
                        {error}
                    </Alert>
                )}
                {notice && (
                    <Alert color="teal" onClose={() => setNotice('')} withCloseButton>
                        {notice}
                    </Alert>
                )}
                {!status.installed && !loading && (
                    <Alert
                        color="orange"
                        title={wt('The Limiter engine is not in this panel image')}
                    >
                        {wt('Update the panel: the engine comes with new panel versions.')}
                    </Alert>
                )}
                {settings.enabled && settings.lastError && (
                    <Alert color="orange" title={wt('Needs attention')}>
                        {settings.lastError}
                    </Alert>
                )}
                {!settings.enabled && !loading && (
                    <Alert color="gray" title={wt('The check is off')}>
                        {wt(
                            'The history is available. To get new events and use actions, turn Limiter on in the settings.'
                        )}
                    </Alert>
                )}
                {status.restoring && (
                    <Alert color="blue" title={wt('Temporary blocks are finishing')}>
                        {wt(
                            'New checks are stopped. Subscriptions disabled for a while turn on at the set time; you can also enable them yourself.'
                        )}
                    </Alert>
                )}
                {settings.enabled && !status.ready && !loading && status.installed && (
                    <Alert color="yellow" title={wt('Limiter is not ready yet')}>
                        {wt('Actions become available after the start.')}{' '}
                        {settings.lastScanAt
                            ? fill(wt('Last check: {date}'), {
                                  date: dateText(settings.lastScanAt)
                              })
                            : wt('Waiting for the first check.')}
                    </Alert>
                )}

                <SimpleGrid cols={{ base: 2, md: 4 }} spacing="sm">
                    <Card p="md" radius="md" withBorder>
                        <Text c="dimmed" size="xs">
                            {wt('Violations in 24 hours')}
                        </Text>
                        {loading ? (
                            <Skeleton h={28} mt={6} />
                        ) : (
                            <Title mt={4} order={3}>
                                {summary?.live?.violations?.Count24h ?? summary?.count24h ?? '—'}
                            </Title>
                        )}
                    </Card>
                    <Card p="md" radius="md" withBorder>
                        <Text c="dimmed" size="xs">
                            {wt('Users in 24 hours')}
                        </Text>
                        {loading ? (
                            <Skeleton h={28} mt={6} />
                        ) : (
                            <Title mt={4} order={3}>
                                {summary?.users24h ?? '—'}
                            </Title>
                        )}
                    </Card>
                    <Card p="md" radius="md" withBorder>
                        <Text c="dimmed" size="xs">
                            {wt('Response mode')}
                        </Text>
                        <Text fw={600} mt={6}>
                            {settings.mode === 'manual' ? wt('Manual') : wt('Automatic')}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {settings.mode === 'manual'
                                ? wt('The administrator chooses the action')
                                : wt('By the set thresholds')}
                        </Text>
                    </Card>
                    <Card p="md" radius="md" withBorder>
                        <Group gap="xs">
                            <Text c="dimmed" size="xs">
                                {wt('Check')}
                            </Text>
                            <Badge color={statusBadge.color} size="xs" variant="light">
                                {statusBadge.text}
                            </Badge>
                        </Group>
                        <Text mt={6} size="sm">
                            {dateText(status.lastCheck ?? settings.lastScanAt)}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {wt('Last successful pass')}
                        </Text>
                    </Card>
                </SimpleGrid>

                <Tabs onChange={setTab} value={tab}>
                    <Tabs.List mb="md">
                        <Tabs.Tab value="events">{wt('Events')}</Tabs.Tab>
                        <Tabs.Tab value="stats">{wt('Statistics')}</Tabs.Tab>
                        <Tabs.Tab value="actions">{wt('Actions')}</Tabs.Tab>
                        <Tabs.Tab value="ignored">{wt('Exceptions')}</Tabs.Tab>
                    </Tabs.List>

                    <Tabs.Panel value="events">
                        <Stack gap="md">
                            <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
                                <TextInput
                                    label={wt('Search')}
                                    leftSection={<TbSearch size={17} />}
                                    onChange={(e) => setSearch(e.currentTarget.value)}
                                    placeholder={wt('User, IP or node')}
                                    value={search}
                                />
                                <Select
                                    allowDeselect={false}
                                    data={[
                                        { value: 'all', label: wt('All events') },
                                        ...[
                                            'violation_detected',
                                            'soft_violation_detected',
                                            'traffic_spike',
                                            'traffic_heavy',
                                            'shared_hwid'
                                        ].map((value) => ({ value, label: eventTitle(value) }))
                                    ]}
                                    label={wt('Event type')}
                                    onChange={(v) => setKind(v ?? 'all')}
                                    value={kind}
                                />
                                <Select
                                    allowDeselect={false}
                                    data={[
                                        { value: 'all', label: wt('All') },
                                        {
                                            value: 'active',
                                            label: wt('Not blocked and not in exceptions')
                                        },
                                        { value: 'disabled', label: wt('Disabled') },
                                        { value: 'ignored', label: wt('In exceptions') }
                                    ]}
                                    label={wt('User state')}
                                    onChange={(v) => setStateFilter(v ?? 'all')}
                                    value={stateFilter}
                                />
                                <Select
                                    allowDeselect={false}
                                    data={[
                                        { value: 'all', label: wt('All available history') },
                                        { value: '1', label: wt('Last hour') },
                                        { value: '24', label: wt('Last 24 hours') },
                                        { value: '168', label: wt('Last week') }
                                    ]}
                                    label={wt('Period')}
                                    onChange={(v) => setPeriod(v ?? 'all')}
                                    value={period}
                                />
                            </SimpleGrid>
                            <Group justify="space-between">
                                <Text fw={600} size="sm">
                                    {wt('Latest events')}
                                </Text>
                                <Text c="dimmed" size="xs">
                                    {fill(wt('Shown {n} of {total} · up to 250 latest'), {
                                        n: filtered.length,
                                        total: listed.length
                                    })}
                                </Text>
                            </Group>
                            {loading ? (
                                <Stack>
                                    {[0, 1, 2].map((i) => (
                                        <Skeleton h={100} key={i} radius="md" />
                                    ))}
                                </Stack>
                            ) : filtered.length ? (
                                filtered.map((event) => {
                                    const open = expanded.has(event.uuid)
                                    const isIp = [
                                        'violation_detected',
                                        'soft_violation_detected'
                                    ].includes(event.eventType)
                                    return (
                                        <Card key={event.uuid} p="md" radius="md" withBorder>
                                            <UnstyledButton
                                                aria-expanded={open}
                                                onClick={() => toggle(event.uuid)}
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    borderRadius: 6
                                                }}
                                            >
                                                <Group
                                                    align="flex-start"
                                                    justify="space-between"
                                                    wrap="nowrap"
                                                >
                                                    <Stack gap={6} style={{ minWidth: 0 }}>
                                                        <Group gap="xs" wrap="wrap">
                                                            <Text
                                                                fw={650}
                                                                style={{ overflowWrap: 'anywhere' }}
                                                            >
                                                                {event.username}
                                                            </Text>
                                                            <Badge
                                                                color={eventColor(event.eventType)}
                                                                variant="light"
                                                            >
                                                                {eventTitle(event.eventType)}
                                                            </Badge>
                                                            <UserStatus event={event} />
                                                        </Group>
                                                        <Text c="dimmed" size="sm">
                                                            {isIp
                                                                ? fill(
                                                                      wt(
                                                                          '{n} devices · limit {limit} · {ips} unique IPs'
                                                                      ),
                                                                      {
                                                                          n: event.observedCount,
                                                                          limit: event.deviceLimit,
                                                                          ips:
                                                                              event.uniqueIpCount ??
                                                                              event.ips?.length ??
                                                                              '—'
                                                                      }
                                                                  )
                                                                : wt('Event details')}{' '}
                                                            ·{' '}
                                                            {dateText(
                                                                event.occurredAt ?? event.createdAt
                                                            )}
                                                        </Text>
                                                    </Stack>
                                                    <Group gap="xs" wrap="nowrap">
                                                        <Text c="dimmed" size="xs" visibleFrom="sm">
                                                            {open ? wt('Collapse') : wt('Details')}
                                                        </Text>
                                                        {open ? (
                                                            <TbChevronUp size={20} />
                                                        ) : (
                                                            <TbChevronDown size={20} />
                                                        )}
                                                    </Group>
                                                </Group>
                                            </UnstyledButton>
                                            {open && <LimiterEventDetails event={event} />}
                                            <Stack gap="xs" mt="md">
                                                {actionsFor(event)}
                                                {event.lastAction && (
                                                    <Text
                                                        c={
                                                            event.lastAction.success
                                                                ? 'dimmed'
                                                                : 'red'
                                                        }
                                                        size="xs"
                                                    >
                                                        {wt('Last action')}:{' '}
                                                        {actionTitle(event.lastAction.action)} ·{' '}
                                                        {sourceTitle(event.lastAction.source)} ·{' '}
                                                        {dateText(event.lastAction.createdAt)}
                                                        {!event.lastAction.success
                                                            ? ` · ${wt('Error')}`
                                                            : ''}
                                                    </Text>
                                                )}
                                                {!event.stateAvailable && (
                                                    <Text c="orange" size="xs">
                                                        {wt(
                                                            'The current state of exceptions and block periods is unavailable. Refresh before acting.'
                                                        )}
                                                    </Text>
                                                )}
                                            </Stack>
                                        </Card>
                                    )
                                })
                            ) : (
                                <Card p="xl" radius="md" withBorder>
                                    <Stack align="center" gap="sm">
                                        <TbShieldCheck size={36} />
                                        <Title order={4}>
                                            {listed.length
                                                ? wt('No events for these filters')
                                                : wt('No violations yet')}
                                        </Title>
                                        <Text c="dimmed" size="sm" ta="center">
                                            {listed.length
                                                ? wt('Change the period, type or search.')
                                                : wt(
                                                      'Device limit violations, traffic anomalies and shared devices will appear here.'
                                                  )}
                                        </Text>
                                        {listed.length > 0 && (
                                            <Button
                                                onClick={() => {
                                                    setSearch('')
                                                    setKind('all')
                                                    setStateFilter('all')
                                                    setPeriod('all')
                                                }}
                                                variant="light"
                                            >
                                                {wt('Reset filters')}
                                            </Button>
                                        )}
                                    </Stack>
                                </Card>
                            )}
                        </Stack>
                    </Tabs.Panel>

                    <Tabs.Panel value="stats">
                        <Stack gap="md">
                            <Card p="lg" radius="md" withBorder>
                                <Title mb="md" order={4}>
                                    {wt('Violations and traffic')}
                                </Title>
                                {summary?.live ? (
                                    <LimiterReportDetails
                                        data={summary.live as Record<string, unknown>}
                                    />
                                ) : (
                                    <>
                                        <SimpleGrid cols={2}>
                                            <div>
                                                <Text c="dimmed" size="xs">
                                                    {wt('Saved events in 24 hours')}
                                                </Text>
                                                <Title order={3}>{summary?.count24h ?? '—'}</Title>
                                            </div>
                                            <div>
                                                <Text c="dimmed" size="xs">
                                                    {wt('In a week')}
                                                </Text>
                                                <Title order={3}>{summary?.countWeek ?? '—'}</Title>
                                            </div>
                                        </SimpleGrid>
                                        <Text c="dimmed" mt="md" size="sm">
                                            {wt('Detailed statistics appear after Limiter starts.')}
                                        </Text>
                                    </>
                                )}
                            </Card>
                            <Title order={4}>{wt('Daily reports')}</Title>
                            {events
                                .filter((e) => e.eventType === 'daily_report')
                                .map((event) => (
                                    <Card key={event.uuid} radius="md" withBorder>
                                        <Text fw={600} mb="md">
                                            {dateText(event.createdAt)}
                                        </Text>
                                        <LimiterReportDetails data={event.payload?.data ?? {}} />
                                    </Card>
                                ))}
                            {!events.some((e) => e.eventType === 'daily_report') && (
                                <Text c="dimmed" size="sm">
                                    {wt(
                                        'No reports yet. The daily report can be turned on in the settings.'
                                    )}
                                </Text>
                            )}
                        </Stack>
                    </Tabs.Panel>

                    <Tabs.Panel value="actions">
                        <Card p="md" radius="md" withBorder>
                            <Title mb="md" order={4}>
                                {wt('Action history')}
                            </Title>
                            <Table.ScrollContainer minWidth={750}>
                                <Table striped verticalSpacing="sm">
                                    <Table.Thead>
                                        <Table.Tr>
                                            <Table.Th>{wt('Time')}</Table.Th>
                                            <Table.Th>{wt('User')}</Table.Th>
                                            <Table.Th>{wt('Action')}</Table.Th>
                                            <Table.Th>{wt('Source')}</Table.Th>
                                            <Table.Th>{wt('Result')}</Table.Th>
                                        </Table.Tr>
                                    </Table.Thead>
                                    <Table.Tbody>
                                        {audits.map((row) => (
                                            <Table.Tr key={row.uuid}>
                                                <Table.Td>{dateText(row.createdAt)}</Table.Td>
                                                <Table.Td>{row.username || row.userId}</Table.Td>
                                                <Table.Td>
                                                    {actionTitle(row.action)}
                                                    {row.minutes > 0 && (
                                                        <Text c="dimmed" size="xs">
                                                            {fill(wt('For {n} min'), {
                                                                n: row.minutes
                                                            })}
                                                        </Text>
                                                    )}
                                                </Table.Td>
                                                <Table.Td>{sourceTitle(row.source)}</Table.Td>
                                                <Table.Td>
                                                    <Badge
                                                        color={row.success ? 'teal' : 'red'}
                                                        variant="light"
                                                    >
                                                        {row.success ? wt('Done') : wt('Error')}
                                                    </Badge>
                                                    {row.message && (
                                                        <Text mt={4} size="xs">
                                                            {row.message}
                                                        </Text>
                                                    )}
                                                </Table.Td>
                                            </Table.Tr>
                                        ))}
                                        {!audits.length && (
                                            <Table.Tr>
                                                <Table.Td colSpan={5}>
                                                    <Text c="dimmed" py="xl" ta="center">
                                                        {wt('No actions yet')}
                                                    </Text>
                                                </Table.Td>
                                            </Table.Tr>
                                        )}
                                    </Table.Tbody>
                                </Table>
                            </Table.ScrollContainer>
                        </Card>
                    </Tabs.Panel>

                    <Tabs.Panel value="ignored">
                        <Stack gap="md">
                            <Group justify="space-between">
                                <div>
                                    <Title order={4}>{wt('User exceptions')}</Title>
                                    <Text c="dimmed" size="sm">
                                        {wt('One list for the panel and Telegram')}
                                    </Text>
                                </div>
                                <Button
                                    onClick={() => void ignoredQuery.refetch()}
                                    variant="default"
                                >
                                    {wt('Refresh the list')}
                                </Button>
                            </Group>
                            {ignoredError && <Alert color="red">{ignoredError}</Alert>}
                            {ignored.map((user) => (
                                <Card key={user.userId} radius="md" withBorder>
                                    <Group justify="space-between">
                                        <div>
                                            <Text fw={600}>{user.username}</Text>
                                            <Text c="dimmed" size="sm">
                                                {user.permanentIgnore
                                                    ? wt('No end date')
                                                    : fill(wt('Until {date}'), {
                                                          date: dateText(user.ignoredUntil)
                                                      })}
                                            </Text>
                                        </div>
                                        <Button
                                            disabled={!status.ready}
                                            onClick={() =>
                                                openAction(user.userId, user.username, 'unignore')
                                            }
                                            variant="light"
                                        >
                                            {wt('Remove from exceptions')}
                                        </Button>
                                    </Group>
                                </Card>
                            ))}
                            {!ignored.length && !ignoredError && (
                                <Card p="xl" withBorder>
                                    <Text c="dimmed" ta="center">
                                        {wt('No users in exceptions')}
                                    </Text>
                                </Card>
                            )}
                        </Stack>
                    </Tabs.Panel>
                </Tabs>

                <Modal
                    centered
                    closeOnClickOutside={!acting}
                    closeOnEscape={!acting}
                    onClose={() => {
                        if (!acting) setDraft(null)
                    }}
                    opened={draft !== null}
                    title={draft ? actionTitle(draft.action) : ''}
                    withCloseButton={!acting}
                >
                    {draft && (
                        <Stack gap="md">
                            <Text>
                                {wt('User')}:{' '}
                                <Text fw={700} span>
                                    {draft.username}
                                </Text>
                            </Text>
                            <Text c="dimmed" size="sm">
                                {actionHint(draft.action)}
                            </Text>
                            {timed && (
                                <>
                                    <Select
                                        allowDeselect={false}
                                        data={[
                                            { value: '15', label: wt('15 minutes') },
                                            { value: '60', label: wt('1 hour') },
                                            { value: '360', label: wt('6 hours') },
                                            { value: '1440', label: wt('1 day') },
                                            { value: '10080', label: wt('7 days') },
                                            { value: 'custom', label: wt('Another period') }
                                        ]}
                                        label={wt('Period')}
                                        onChange={(v) => {
                                            setDuration(v ?? '1440')
                                            if (v !== 'custom')
                                                setDraft({
                                                    ...draft,
                                                    minutes: Number(v),
                                                    requestId: crypto.randomUUID()
                                                })
                                        }}
                                        value={duration}
                                    />
                                    {duration === 'custom' && (
                                        <NumberInput
                                            allowDecimal={false}
                                            label={wt('Number of minutes')}
                                            max={525_600}
                                            min={1}
                                            onChange={(v) =>
                                                setDraft({
                                                    ...draft,
                                                    minutes: Number(v),
                                                    requestId: crypto.randomUUID()
                                                })
                                            }
                                            value={draft.minutes}
                                        />
                                    )}
                                </>
                            )}
                            {actionError && <Alert color="red">{actionError}</Alert>}
                            <Divider />
                            <Group justify="end">
                                <Button
                                    disabled={acting}
                                    onClick={() => setDraft(null)}
                                    variant="default"
                                >
                                    {wt('Cancel')}
                                </Button>
                                <Button
                                    color={draft.action.startsWith('disable') ? 'red' : 'blue'}
                                    disabled={
                                        timed &&
                                        (!Number.isInteger(draft.minutes) || draft.minutes < 1)
                                    }
                                    loading={acting}
                                    onClick={() => void confirmAction()}
                                >
                                    {draft.action === 'disable'
                                        ? wt('Disable for good')
                                        : draft.action === 'disable_temp'
                                          ? wt('Disable')
                                          : draft.action === 'drop'
                                            ? wt('Reset connections')
                                            : wt('Confirm')}
                                </Button>
                            </Group>
                        </Stack>
                    )}
                </Modal>
            </Stack>
        </Page>
    )
}
