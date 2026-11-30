import {
    Alert,
    Badge,
    Button,
    Card,
    Divider,
    Group,
    Modal,
    MultiSelect,
    NumberInput,
    PasswordInput,
    SegmentedControl,
    Select,
    SimpleGrid,
    Skeleton,
    Stack,
    Switch,
    Tabs,
    Text,
    TextInput,
    Title
} from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { TbArrowLeft, TbSettings } from 'react-icons/tb'
import { Link } from 'react-router'

import { instance } from '@shared/api/axios'
import { useGetInternalSquads, useGetNodes } from '@shared/api/hooks'
import { ROUTES } from '@shared/constants'
import { wt } from '@shared/i18n/wave-translate'
import { Page, PageHeaderShared } from '@shared/ui'

import {
    errorText,
    fill,
    ILimiterCredentials,
    ILimiterRuntimeItem,
    ILimiterSettings,
    LIMITER_API,
    LIMITER_DEFAULTS
} from './wave-limiter.types'

const EMPTY_CREDENTIALS: ILimiterCredentials = {
    broken: false,
    useSharedBot: true,
    sharedBotAvailable: false,
    ownBotSaved: false,
    telegramChatId: '',
    telegramThreadId: '',
    telegramAdminIds: '',
    panelChatId: '',
    panelThreadId: '',
    telegramActive: false,
    maxmindConfigured: false,
    sharedHwidSquadUuids: []
}

type TConfirm = 'auto' | 'defaults' | 'remove' | null

/**
 * Wave: настройки Limiter — правила подсчёта устройств, реакция, аномалии трафика и общий HWID, исключения,
 * Telegram и MaxMind. Каждое поле с подсказкой: что будет при каждом значении.
 */
export function WaveLimiterSettingsPage() {
    const { data: nodesData } = useGetNodes()
    const { data: squadsData } = useGetInternalSquads()
    const [settings, setSettings] = useState<ILimiterSettings>(LIMITER_DEFAULTS)
    const [saved, setSaved] = useState<ILimiterSettings>(LIMITER_DEFAULTS)
    const [credentials, setCredentials] = useState<ILimiterCredentials>(EMPTY_CREDENTIALS)
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const [credentialsBusy, setCredentialsBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [confirm, setConfirm] = useState<TConfirm>(null)
    const [runtimeItems, setRuntimeItems] = useState<ILimiterRuntimeItem[]>([])
    const [resetKey, setResetKey] = useState<null | string>(null)
    const [resetBusy, setResetBusy] = useState(false)
    const [useSharedBot, setUseSharedBot] = useState(true)
    const [telegramToken, setTelegramToken] = useState('')
    const [telegramChat, setTelegramChat] = useState('')
    const [telegramThread, setTelegramThread] = useState('')
    const [telegramAdmins, setTelegramAdmins] = useState('')
    const [maxmindKey, setMaxmindKey] = useState('')
    const [hwidSquads, setHwidSquads] = useState<string[]>([])
    const [ipText, setIpText] = useState('')

    const nodeOptions = useMemo(
        () => (nodesData ?? []).map((node) => ({ value: node.uuid, label: node.name })),
        [nodesData]
    )
    const squadOptions = useMemo(
        () =>
            (squadsData?.internalSquads ?? []).map((squad) => ({
                value: squad.uuid,
                label: squad.name
            })),
        [squadsData]
    )

    const apply = (config: ILimiterSettings) => {
        setSettings(config)
        setSaved(config)
        setIpText(config.ignoredIps.join(', '))
    }

    const applyCredentials = (value: ILimiterCredentials) => {
        setCredentials(value)
        setUseSharedBot(value.useSharedBot)
        setTelegramChat(value.telegramChatId)
        setTelegramThread(value.telegramThreadId)
        setTelegramAdmins(value.telegramAdminIds)
        setHwidSquads(value.sharedHwidSquadUuids)
        setTelegramToken('')
        setMaxmindKey('')
    }

    useEffect(() => {
        void Promise.all([
            instance.get(`${LIMITER_API}/settings`),
            instance.get(`${LIMITER_API}/credentials`)
        ])
            .then(([a, b]) => {
                apply(a.data.response)
                applyCredentials(b.data.response)
            })
            .catch((e) => setError(errorText(e)))
            .finally(() => setLoading(false))
        void instance
            .get(`${LIMITER_API}/settings/runtime`)
            .then((result) => setRuntimeItems(result.data.response))
            .catch(() => undefined)
    }, [])

    const change = <K extends keyof ILimiterSettings>(key: K, value: ILimiterSettings[K]) =>
        setSettings((config) => ({ ...config, [key]: value }))

    const dirty =
        JSON.stringify(settings) !== JSON.stringify(saved) || ipText !== saved.ignoredIps.join(', ')

    const save = async (confirmed = false) => {
        if (
            !confirmed &&
            settings.enabled &&
            settings.mode === 'auto' &&
            (!saved.enabled || saved.mode !== 'auto')
        ) {
            setConfirm('auto')
            return
        }
        setBusy(true)
        setError('')
        try {
            const { lastScanAt: _a, lastError: _b, engineVersion: _c, ...config } = settings
            const result = await instance.put(`${LIMITER_API}/settings`, {
                ...config,
                ignoredIps: ipText.split(/[,\s]+/).filter(Boolean)
            })
            apply(result.data.response)
            setConfirm(null)
            setNotice(wt('Settings saved. The check picks up the changes by itself.'))
        } catch (e) {
            setError(errorText(e))
            setConfirm(null)
        } finally {
            setBusy(false)
        }
    }

    const saveCredentials = async () => {
        setCredentialsBusy(true)
        setError('')
        try {
            const result = await instance.put(`${LIMITER_API}/credentials`, {
                useSharedBot,
                telegramBotToken: telegramToken,
                telegramChatId: telegramChat,
                telegramThreadId: telegramThread,
                telegramAdminIds: telegramAdmins,
                maxmindLicenseKey: maxmindKey,
                sharedHwidSquadUuids: hwidSquads
            })
            applyCredentials(result.data.response)
            setNotice(wt('Saved. Limiter restarts with the new settings within half a minute.'))
        } catch (e) {
            setError(errorText(e))
        } finally {
            setCredentialsBusy(false)
        }
    }

    const removeCredentials = async () => {
        setCredentialsBusy(true)
        setError('')
        try {
            const result = await instance.delete(`${LIMITER_API}/credentials`)
            applyCredentials(result.data.response)
            setConfirm(null)
            setNotice(wt('Telegram and MaxMind settings removed. The event history is kept.'))
        } catch (e) {
            setError(errorText(e))
        } finally {
            setCredentialsBusy(false)
        }
    }

    const resetSetting = async () => {
        if (!resetKey) return
        setResetBusy(true)
        setError('')
        try {
            const result = await instance.post(`${LIMITER_API}/settings/reset`, { key: resetKey })
            apply(result.data.response.settings)
            setRuntimeItems(result.data.response.items)
            setNotice(wt('The setting is back to its default value in the panel and in Telegram.'))
        } catch (e) {
            setError(errorText(e))
        } finally {
            setResetBusy(false)
        }
    }

    const number = (
        key: keyof ILimiterSettings,
        label: string,
        min: number,
        max: number,
        description?: string,
        decimal = false
    ) => (
        <NumberInput
            allowDecimal={decimal}
            description={description}
            label={label}
            max={max}
            min={min}
            onChange={(value) => change(key, Number(value) as never)}
            value={settings[key] as number}
        />
    )

    const toggle = (key: keyof ILimiterSettings, label: string, description?: string) => (
        <Switch
            checked={settings[key] as boolean}
            description={description}
            label={label}
            onChange={(e) => change(key, e.currentTarget.checked as never)}
        />
    )

    const panelChat = credentials.panelChatId
        ? credentials.panelThreadId
            ? `${credentials.panelChatId}:${credentials.panelThreadId}`
            : credentials.panelChatId
        : ''

    return (
        <Page title={wt('Limiter settings')}>
            <Stack gap="md">
                <PageHeaderShared
                    actions={
                        <Button
                            component={Link}
                            leftSection={<TbArrowLeft size={18} />}
                            to={ROUTES.DASHBOARD.TOOLS.LIMITER}
                            variant="light"
                        >
                            {wt('To events')}
                        </Button>
                    }
                    description={wt('Check rules, exceptions and notifications')}
                    icon={<TbSettings size={24} />}
                    title={wt('Limiter settings')}
                />
                {error && (
                    <Alert
                        color="red"
                        onClose={() => setError('')}
                        title={wt('Could not save')}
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
                {loading ? (
                    <Skeleton h={400} radius="md" />
                ) : (
                    <>
                        <Card p="lg" radius="md" withBorder>
                            <Group align="center" justify="space-between">
                                <div>
                                    <Text fw={600}>{wt('User check')}</Text>
                                    <Text c="dimmed" size="sm" maw={640}>
                                        {wt(
                                            'Once a minute Limiter looks at which IP addresses each user is connected from on all nodes and compares the number of devices with the user’s device limit (HWID limit). Off — nothing is checked, the history stays.'
                                        )}
                                    </Text>
                                </div>
                                <Switch
                                    checked={settings.enabled}
                                    label={settings.enabled ? wt('On') : wt('Off')}
                                    onChange={(e) => change('enabled', e.currentTarget.checked)}
                                />
                            </Group>
                        </Card>

                        <Tabs defaultValue="rules">
                            <Tabs.List mb="md">
                                <Tabs.Tab value="rules">{wt('Limits')}</Tabs.Tab>
                                <Tabs.Tab value="traffic">{wt('Traffic and HWID')}</Tabs.Tab>
                                <Tabs.Tab value="exceptions">{wt('Exceptions')}</Tabs.Tab>
                                <Tabs.Tab value="notifications">{wt('Notifications')}</Tabs.Tab>
                            </Tabs.List>

                            <Tabs.Panel value="rules">
                                <SimpleGrid cols={{ base: 1, lg: 2, xl: 3 }} spacing="md">
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>{wt('Reaction to a violation')}</Title>
                                            <Select
                                                allowDeselect={false}
                                                data={[
                                                    {
                                                        value: 'manual',
                                                        label: wt(
                                                            'Manual — the administrator chooses the action'
                                                        )
                                                    },
                                                    {
                                                        value: 'auto',
                                                        label: wt(
                                                            'Automatic — disable by the rules'
                                                        )
                                                    }
                                                ]}
                                                description={wt(
                                                    'Manual: only a message with buttons, nothing is disabled by itself. Automatic: after the set number of repeats the subscription is disabled.'
                                                )}
                                                label={wt('Mode')}
                                                onChange={(v) =>
                                                    change('mode', v === 'auto' ? 'auto' : 'manual')
                                                }
                                                value={settings.mode}
                                            />
                                            {number(
                                                'defaultDeviceLimit',
                                                wt('Default device limit'),
                                                0,
                                                2_147_483_647,
                                                wt(
                                                    'For users without their own device limit. 0 — such users are not checked.'
                                                )
                                            )}
                                            {number(
                                                'autoRestoreMinutes',
                                                wt('Automatic block period, minutes'),
                                                0,
                                                525_600,
                                                wt(
                                                    'Automatic mode only. After this time the subscription turns on by itself. 0 — stays disabled until you enable it.'
                                                )
                                            )}
                                            {number(
                                                'ignoreDurationMinutes',
                                                wt('Default ignore period, minutes'),
                                                0,
                                                525_600,
                                                wt(
                                                    'For the “Ignore” button in Telegram and the quick choice. 0 — a permanent exception.'
                                                )
                                            )}
                                            {settings.mode === 'auto' && (
                                                <Alert color="orange">
                                                    {wt(
                                                        'After the repeat threshold Limiter disables the subscription. A temporary block ends by itself while the check is on. Automatic mode needs Redis that saves data to disk (AOF or RDB).'
                                                    )}
                                                </Alert>
                                            )}
                                            {toggle(
                                                'softWarnings',
                                                wt('Show soft warnings'),
                                                wt(
                                                    'On — events also for an excess within the tolerance, without blocking. Off — only real violations.'
                                                )
                                            )}
                                        </Stack>
                                    </Card>
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>{wt('Counting devices')}</Title>
                                            <SimpleGrid
                                                cols={{ base: 1, sm: 2 }}
                                                style={{ alignItems: 'end' }}
                                            >
                                                {number(
                                                    'checkIntervalSeconds',
                                                    wt('Check interval, seconds'),
                                                    1,
                                                    31_536_000,
                                                    wt(
                                                        'How often to ask the nodes for addresses. Usually 60.'
                                                    )
                                                )}
                                                {number(
                                                    'activeWindowSeconds',
                                                    wt('IP activity window, seconds'),
                                                    1,
                                                    31_536_000,
                                                    wt(
                                                        'An address counts if it was seen within this time.'
                                                    )
                                                )}
                                                {number(
                                                    'userCacheTtlSeconds',
                                                    wt('Refresh user data, seconds'),
                                                    1,
                                                    31_536_000,
                                                    wt(
                                                        'How long to keep the limit and name of a user before asking again.'
                                                    )
                                                )}
                                                {number(
                                                    'tolerance',
                                                    wt('Allowed excess, devices'),
                                                    0,
                                                    2_147_483_647,
                                                    wt(
                                                        'A violation starts above limit + this number. 1 — one extra device is forgiven.'
                                                    )
                                                )}
                                                {number(
                                                    'toleranceMultiplier',
                                                    wt('Tolerance relative to the limit'),
                                                    0,
                                                    100,
                                                    wt(
                                                        'A share of the limit, e.g. 0.5 with a limit of 4 adds 2. 0 — only the fixed tolerance.'
                                                    ),
                                                    true
                                                )}
                                            </SimpleGrid>
                                            <Divider />
                                            {toggle(
                                                'subnetGrouping',
                                                wt('Join IPs of one subnet'),
                                                wt(
                                                    'Mobile operators change addresses often: addresses of one subnet count as one device. Fewer false alarms.'
                                                )
                                            )}
                                            {settings.subnetGrouping &&
                                                number(
                                                    'subnetPrefixV4',
                                                    wt('IPv4 subnet prefix'),
                                                    8,
                                                    32,
                                                    wt(
                                                        '/24 joins addresses that differ only in the last number.'
                                                    )
                                                )}
                                            {toggle(
                                                'asnGrouping',
                                                wt('Join IPs of one provider'),
                                                wt(
                                                    'All addresses of one provider count as one device. Needs a MaxMind key (Notifications tab). Real sharing within one operator is then missed.'
                                                )
                                            )}
                                        </Stack>
                                    </Card>
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>{wt('Repeated violations')}</Title>
                                            {number(
                                                'violationThreshold',
                                                wt('Repeats before action'),
                                                1,
                                                2_147_483_647,
                                                wt(
                                                    'How many times the excess must repeat before a message (or block). 3 — protects from short spikes.'
                                                )
                                            )}
                                            {number(
                                                'thresholdWindowSeconds',
                                                wt('Counting window, seconds'),
                                                1,
                                                31_536_000,
                                                wt(
                                                    'Repeats are counted within this time. 3600 — an hour.'
                                                )
                                            )}
                                            {number(
                                                'cooldownSeconds',
                                                wt('Pause between violations, seconds'),
                                                1,
                                                31_536_000,
                                                wt(
                                                    'The next repeat counts not earlier than after this pause.'
                                                )
                                            )}
                                            <Text c="dimmed" size="xs">
                                                {wt(
                                                    'The counting window must fit the number of repeats with the pause and the check interval.'
                                                )}
                                            </Text>
                                        </Stack>
                                    </Card>
                                </SimpleGrid>
                            </Tabs.Panel>

                            <Tabs.Panel value="traffic">
                                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>{wt('Abnormal traffic')}</Title>
                                            {toggle(
                                                'trafficMonitor',
                                                wt('Detect spikes and heavy traffic'),
                                                wt(
                                                    'Once a day compares the traffic of each user with their usual amount.'
                                                )
                                            )}
                                            <SimpleGrid
                                                cols={{ base: 1, sm: 2 }}
                                                style={{ alignItems: 'end' }}
                                            >
                                                {number(
                                                    'trafficSpikeFactor',
                                                    wt('Spike relative to the usual amount'),
                                                    1.5,
                                                    100,
                                                    wt(
                                                        'How many times the traffic must exceed the usual.'
                                                    ),
                                                    true
                                                )}
                                                {number(
                                                    'trafficSpikeMinGb',
                                                    wt('Minimum spike, GiB'),
                                                    1,
                                                    1_000_000,
                                                    wt('Smaller spikes are not reported.')
                                                )}
                                                {number(
                                                    'trafficHeavyGb',
                                                    wt('Heavy traffic per day, GiB'),
                                                    0,
                                                    1_000_000,
                                                    wt(
                                                        'A day above this amount counts as heavy. 0 — off.'
                                                    )
                                                )}
                                                {number(
                                                    'trafficHeavyDays',
                                                    wt('Days above the threshold per week'),
                                                    1,
                                                    7,
                                                    wt('How many heavy days a week are reported.')
                                                )}
                                            </SimpleGrid>
                                            <MultiSelect
                                                clearable
                                                data={nodeOptions}
                                                description={wt(
                                                    'Optional. Traffic on these nodes is not analysed.'
                                                )}
                                                label={wt('Exclude nodes from traffic analysis')}
                                                onChange={(v) => change('trafficIgnoredNodes', v)}
                                                searchable
                                                value={settings.trafficIgnoredNodes}
                                            />
                                        </Stack>
                                    </Card>
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>
                                                {wt('Shared devices and repeated trials')}
                                            </Title>
                                            {toggle(
                                                'sharedHwidMonitor',
                                                wt('Detect one HWID on different accounts'),
                                                wt(
                                                    'For example, someone takes a new trial on the same phone.'
                                                )
                                            )}
                                            {number(
                                                'sharedHwidHistoryDays',
                                                wt('Match history, days'),
                                                0,
                                                365,
                                                wt('0 — only current devices.')
                                            )}
                                            <MultiSelect
                                                clearable
                                                data={squadOptions}
                                                description={wt(
                                                    'Optional. Empty — all users are checked.'
                                                )}
                                                label={wt('Check only these squads')}
                                                onChange={setHwidSquads}
                                                searchable
                                                value={hwidSquads}
                                            />
                                            <Group justify="end">
                                                <Button
                                                    loading={credentialsBusy}
                                                    onClick={() => void saveCredentials()}
                                                    variant="light"
                                                >
                                                    {wt('Save squads')}
                                                </Button>
                                            </Group>
                                        </Stack>
                                    </Card>
                                </SimpleGrid>
                            </Tabs.Panel>

                            <Tabs.Panel value="exceptions">
                                <Card p="lg" radius="md" withBorder>
                                    <Stack gap="md">
                                        <Title order={4}>
                                            {wt('Exceptions from the limit check')}
                                        </Title>
                                        <MultiSelect
                                            clearable
                                            data={nodeOptions}
                                            description={wt(
                                                'Optional. Connections to these nodes are not counted.'
                                            )}
                                            label={wt('Nodes')}
                                            onChange={(v) => change('ignoredNodes', v)}
                                            searchable
                                            value={settings.ignoredNodes}
                                        />
                                        <TextInput
                                            description={wt(
                                                'Optional. IPv4, IPv6 or subnets separated by commas, e.g. 192.0.2.10, 2001:db8::/32. These addresses are never counted.'
                                            )}
                                            label={wt('IP addresses and subnets')}
                                            onChange={(e) => setIpText(e.currentTarget.value)}
                                            value={ipText}
                                        />
                                        <Divider />
                                        <Text size="sm">
                                            {wt(
                                                'Users are added to exceptions from an event. The Exceptions tab on the events page shows when the ignore period ends.'
                                            )}
                                        </Text>
                                    </Stack>
                                </Card>
                            </Tabs.Panel>

                            <Tabs.Panel value="notifications">
                                <SimpleGrid cols={{ base: 1, lg: 2, xl: 3 }} spacing="md">
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Title order={4}>{wt('Notifications and log')}</Title>
                                            {toggle(
                                                'telegramNotifications',
                                                wt('Send events to Telegram'),
                                                wt('Off — events are only in the panel.')
                                            )}
                                            {toggle(
                                                'dailyReport',
                                                wt('Daily report'),
                                                wt(
                                                    'Once a day: violations, frequent violators, heavy traffic.'
                                                )
                                            )}
                                            <Select
                                                allowDeselect={false}
                                                data={[
                                                    { value: 'error', label: wt('Errors only') },
                                                    { value: 'warn', label: wt('Warnings') },
                                                    { value: 'info', label: wt('Normal') },
                                                    { value: 'debug', label: wt('Detailed') },
                                                    { value: 'trace', label: wt('Maximum') }
                                                ]}
                                                description={wt(
                                                    'How much the engine writes to the container log.'
                                                )}
                                                label={wt('Log detail')}
                                                onChange={(v) => change('logLevel', v ?? 'info')}
                                                value={settings.logLevel}
                                            />
                                            <Text c="dimmed" size="xs">
                                                {wt(
                                                    'Limiter events also go to the panel webhook if it is on (Settings → Webhook).'
                                                )}
                                            </Text>
                                        </Stack>
                                    </Card>
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Group justify="space-between">
                                                <Title order={4}>Telegram</Title>
                                                <Badge
                                                    color={
                                                        credentials.telegramActive ? 'teal' : 'gray'
                                                    }
                                                    variant="light"
                                                >
                                                    {credentials.telegramActive
                                                        ? wt('Connected')
                                                        : wt('Not connected')}
                                                </Badge>
                                            </Group>
                                            {credentials.broken && (
                                                <Alert color="orange">
                                                    {wt(
                                                        'The saved settings cannot be decrypted (APP_SECRET changed). Enter them again.'
                                                    )}
                                                </Alert>
                                            )}
                                            <SegmentedControl
                                                data={[
                                                    { value: 'shared', label: wt('Panel bot') },
                                                    { value: 'own', label: wt('Own bot') }
                                                ]}
                                                onChange={(v) => setUseSharedBot(v === 'shared')}
                                                value={useSharedBot ? 'shared' : 'own'}
                                            />
                                            {useSharedBot ? (
                                                <Text c="dimmed" size="xs">
                                                    {credentials.sharedBotAvailable
                                                        ? wt(
                                                              'Messages come from the bot of the panel notifications. Do not choose it if the same bot token is used by another program that reads messages (for example, a sales bot): Telegram lets only one program receive button presses.'
                                                          )
                                                        : wt(
                                                              'Panel notifications are off or the bot is not set (Settings → Notifications). Turn them on or use your own bot.'
                                                          )}
                                                </Text>
                                            ) : (
                                                <PasswordInput
                                                    autoComplete="new-password"
                                                    description={wt(
                                                        'From @BotFather. Empty field — keep the saved one.'
                                                    )}
                                                    label={wt('Bot token')}
                                                    onChange={(e) =>
                                                        setTelegramToken(e.currentTarget.value)
                                                    }
                                                    placeholder={
                                                        credentials.ownBotSaved
                                                            ? wt('Saved')
                                                            : '123456:ABC…'
                                                    }
                                                    value={telegramToken}
                                                />
                                            )}
                                            <SimpleGrid
                                                cols={{ base: 1, sm: 2 }}
                                                spacing="sm"
                                                style={{ alignItems: 'end' }}
                                            >
                                                <TextInput
                                                    description={
                                                        useSharedBot
                                                            ? wt(
                                                                  'Optional. Empty — the chat of the “Users” notifications.'
                                                              )
                                                            : wt('Where to send messages.')
                                                    }
                                                    label={wt('Chat ID')}
                                                    onChange={(e) =>
                                                        setTelegramChat(e.currentTarget.value)
                                                    }
                                                    placeholder={
                                                        useSharedBot && panelChat
                                                            ? panelChat
                                                            : '-1001234567890'
                                                    }
                                                    value={telegramChat}
                                                />
                                                <TextInput
                                                    description={wt(
                                                        'Optional. For a group with topics.'
                                                    )}
                                                    inputMode="numeric"
                                                    label={wt('Topic ID')}
                                                    onChange={(e) =>
                                                        setTelegramThread(e.currentTarget.value)
                                                    }
                                                    value={telegramThread}
                                                />
                                            </SimpleGrid>
                                            <TextInput
                                                description={wt(
                                                    'Required for Telegram. Telegram IDs separated by commas: only these people can press the buttons (disable, ignore). Without them Limiter works only in the panel.'
                                                )}
                                                label={wt('Administrator IDs')}
                                                onChange={(e) =>
                                                    setTelegramAdmins(e.currentTarget.value)
                                                }
                                                placeholder="123456789"
                                                value={telegramAdmins}
                                            />
                                            <Group justify="end" mt="auto">
                                                <Button
                                                    loading={credentialsBusy}
                                                    onClick={() => void saveCredentials()}
                                                >
                                                    {wt('Save Telegram')}
                                                </Button>
                                            </Group>
                                        </Stack>
                                    </Card>
                                    <Card p="md" radius="md" withBorder>
                                        <Stack gap="md">
                                            <Group justify="space-between">
                                                <Title order={4}>{wt('Providers')}</Title>
                                                <Badge
                                                    color={
                                                        credentials.maxmindConfigured
                                                            ? 'teal'
                                                            : 'gray'
                                                    }
                                                    variant="light"
                                                >
                                                    {credentials.maxmindConfigured
                                                        ? wt('Set')
                                                        : wt('Not set')}
                                                </Badge>
                                            </Group>
                                            <PasswordInput
                                                autoComplete="new-password"
                                                description={wt(
                                                    'Optional. A free MaxMind GeoLite2 key: provider names in messages and joining IPs of one provider. Empty field — keep the saved one.'
                                                )}
                                                label={wt('MaxMind license key')}
                                                onChange={(e) =>
                                                    setMaxmindKey(e.currentTarget.value)
                                                }
                                                placeholder={
                                                    credentials.maxmindConfigured ? wt('Saved') : ''
                                                }
                                                value={maxmindKey}
                                            />
                                            {(credentials.ownBotSaved ||
                                                credentials.maxmindConfigured) && (
                                                <Button
                                                    color="red"
                                                    onClick={() => setConfirm('remove')}
                                                    variant="subtle"
                                                >
                                                    {wt('Forget the own bot and MaxMind key')}
                                                </Button>
                                            )}
                                            <Group justify="end" mt="auto">
                                                <Button
                                                    loading={credentialsBusy}
                                                    onClick={() => void saveCredentials()}
                                                    variant="light"
                                                >
                                                    {wt('Save key')}
                                                </Button>
                                            </Group>
                                        </Stack>
                                    </Card>
                                </SimpleGrid>
                            </Tabs.Panel>
                        </Tabs>

                        <Card p="lg" radius="md" withBorder>
                            <details>
                                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                                    {wt('Reset one setting')}
                                </summary>
                                <Stack gap="sm" mt="sm">
                                    <Text c="dimmed" size="sm">
                                        {wt(
                                            'Returns the chosen value to its default at once. Other settings stay.'
                                        )}
                                    </Text>
                                    {runtimeItems.length ? (
                                        <>
                                            <Select
                                                data={runtimeItems.map((item) => ({
                                                    value: item.Key,
                                                    label: `${item.Title} · ${item.Display}`
                                                }))}
                                                label={wt('Setting')}
                                                onChange={setResetKey}
                                                searchable
                                                value={resetKey}
                                            />
                                            <Group>
                                                <Button
                                                    disabled={
                                                        !resetKey ||
                                                        dirty ||
                                                        !runtimeItems.find(
                                                            (item) => item.Key === resetKey
                                                        )?.Overridden
                                                    }
                                                    loading={resetBusy}
                                                    onClick={() => void resetSetting()}
                                                    variant="light"
                                                >
                                                    {wt('Reset this value')}
                                                </Button>
                                                {dirty && (
                                                    <Text c="dimmed" size="xs">
                                                        {wt(
                                                            'Save or cancel the form changes first.'
                                                        )}
                                                    </Text>
                                                )}
                                            </Group>
                                        </>
                                    ) : (
                                        <Text c="dimmed" size="sm">
                                            {wt('Turn Limiter on to reset single settings.')}
                                        </Text>
                                    )}
                                </Stack>
                            </details>
                        </Card>

                        <Card p="md" radius="md" withBorder>
                            <Group justify="space-between" wrap="wrap">
                                <Group gap="xs">
                                    <Badge color={dirty ? 'yellow' : 'gray'} variant="light">
                                        {dirty ? wt('Unsaved changes') : wt('Saved')}
                                    </Badge>
                                    <Button
                                        color="gray"
                                        disabled={busy}
                                        onClick={() => setConfirm('defaults')}
                                        variant="subtle"
                                    >
                                        {wt('Default values')}
                                    </Button>
                                </Group>
                                <Group gap="xs">
                                    <Button
                                        disabled={!dirty || busy}
                                        onClick={() => apply(saved)}
                                        variant="default"
                                    >
                                        {wt('Cancel changes')}
                                    </Button>
                                    <Button
                                        disabled={!dirty}
                                        loading={busy}
                                        onClick={() => void save()}
                                    >
                                        {wt('Save settings')}
                                    </Button>
                                </Group>
                            </Group>
                        </Card>
                    </>
                )}

                <Modal
                    centered
                    onClose={() => {
                        if (!busy && !credentialsBusy) setConfirm(null)
                    }}
                    opened={confirm !== null}
                    title={
                        confirm === 'auto'
                            ? wt('Turn on automatic disabling?')
                            : confirm === 'remove'
                              ? wt('Forget the own bot and MaxMind key?')
                              : wt('Restore default values?')
                    }
                >
                    <Stack gap="md">
                        <Text size="sm">
                            {confirm === 'auto'
                                ? fill(
                                      wt(
                                          'Subscriptions are disabled by themselves after {n} repeats of the excess within the counting window. Check the block period and tolerances.'
                                      ),
                                      { n: settings.violationThreshold }
                                  )
                                : confirm === 'remove'
                                  ? wt(
                                        'The own bot token, the MaxMind key and the squad list are removed. Messages go through the panel bot again if it is set. The check settings stay.'
                                    )
                                  : wt(
                                        'The form values are replaced with the standard ones. The check stays as it is. The changes apply after saving.'
                                    )}
                        </Text>
                        <Group justify="end">
                            <Button
                                disabled={busy || credentialsBusy}
                                onClick={() => setConfirm(null)}
                                variant="default"
                            >
                                {wt('Cancel')}
                            </Button>
                            <Button
                                color={confirm === 'auto' || confirm === 'remove' ? 'red' : 'blue'}
                                loading={busy || credentialsBusy}
                                onClick={() => {
                                    if (confirm === 'auto') void save(true)
                                    else if (confirm === 'remove') void removeCredentials()
                                    else {
                                        setSettings({
                                            ...LIMITER_DEFAULTS,
                                            enabled: settings.enabled,
                                            ignoredUsers: settings.ignoredUsers
                                        })
                                        setIpText('')
                                        setConfirm(null)
                                    }
                                }}
                            >
                                {confirm === 'auto'
                                    ? wt('Turn on')
                                    : confirm === 'remove'
                                      ? wt('Forget')
                                      : wt('Restore')}
                            </Button>
                        </Group>
                    </Stack>
                </Modal>
            </Stack>
        </Page>
    )
}
