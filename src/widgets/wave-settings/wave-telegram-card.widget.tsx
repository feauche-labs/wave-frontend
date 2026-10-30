import {
    Badge,
    Button,
    Checkbox,
    Group,
    Modal,
    PasswordInput,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbBrandTelegram, TbChevronRight, TbSend } from 'react-icons/tb'

import {
    TWaveEnvItems,
    useTestWaveTelegram,
    waveEnvBool,
    waveEnvValue
} from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useApplyWaveEnv } from './wave-apply'
import { WaveColumn, WaveColumns, WaveRow } from './wave-settings-parts'
import classes from './wave-settings.module.css'
import {
    joinTelegramTarget,
    splitTelegramTarget,
    TWaveTelegramCategory,
    WAVE_TELEGRAM_CATEGORIES
} from './wave-telegram-events'

interface IForm {
    apiRoot: string
    chat: string
    disabledEvents: string[]
    enabled: boolean
    overrides: Record<TWaveTelegramCategory, { chat: string; topic: string }>
    proxy: string
    send: Record<TWaveTelegramCategory, boolean>
    token: string
    topic: string
}

type TWaveTelegramCategoryItem = (typeof WAVE_TELEGRAM_CATEGORIES)[number]

const isCustomApiRoot = (value: string) =>
    value.trim() !== '' && value.trim().replace(/\/+$/, '') !== 'https://api.telegram.org'

function fromItems(items: TWaveEnvItems): IForm {
    const targets = WAVE_TELEGRAM_CATEGORIES.map((category) => waveEnvValue(items, category.env))
    const main =
        waveEnvValue(items, 'WAVE_TELEGRAM_DEFAULT_CHAT') || targets.find((target) => target) || ''
    let disabledEvents: string[] = []
    try {
        const parsed = JSON.parse(waveEnvValue(items, 'WAVE_NOTIFICATIONS_EVENTS') || '{}')
        disabledEvents = Object.keys(parsed).filter((event) => parsed[event] === false)
    } catch {
        disabledEvents = []
    }

    const send = {} as IForm['send']
    const overrides = {} as IForm['overrides']
    WAVE_TELEGRAM_CATEGORIES.forEach((category, index) => {
        send[category.key] = targets[index] !== ''
        overrides[category.key] =
            targets[index] && targets[index] !== main
                ? splitTelegramTarget(targets[index])
                : { chat: '', topic: '' }
    })

    return {
        enabled: waveEnvBool(items, 'IS_TELEGRAM_NOTIFICATIONS_ENABLED'),
        token: '',
        ...splitTelegramTarget(main),
        send,
        overrides,
        disabledEvents,
        proxy: '',
        apiRoot: waveEnvValue(items, 'TELEGRAM_BOT_API_ROOT')
    }
}

/** Wave: уведомления в Telegram — то, что раньше было в .env (TELEGRAM_*). */
export function WaveTelegramCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => fromItems(items))
    const [form, setForm] = useState(initial)
    const { apply, busy } = useApplyWaveEnv()
    const { mutate: sendTest, isPending: testing } = useTestWaveTelegram()

    const [opened, setOpened] = useState<'proxy' | null | TWaveTelegramCategory>(null)
    const openedCategory = WAVE_TELEGRAM_CATEGORIES.find((category) => category.key === opened)

    const tokenSaved = items.TELEGRAM_BOT_TOKEN?.hasValue ?? false
    const proxySaved = items.TELEGRAM_BOT_PROXY?.hasValue ?? false
    const off = !form.enabled
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)
    const set = (patch: Partial<IForm>) => setForm((prev) => ({ ...prev, ...patch }))
    const setOverride = (key: TWaveTelegramCategory, patch: Partial<{ chat: string; topic: string }>) =>
        setForm((prev) => ({
            ...prev,
            overrides: { ...prev.overrides, [key]: { ...prev.overrides[key], ...patch } }
        }))
    const toggleEvent = (event: string, checked: boolean) =>
        setForm((prev) => ({
            ...prev,
            disabledEvents: checked
                ? prev.disabledEvents.filter((x) => x !== event)
                : [...prev.disabledEvents, event]
        }))
    const setAllEvents = (category: TWaveTelegramCategoryItem, checked: boolean) => {
        const events: string[] = category.events.map(([event]) => event)
        setForm((prev) => ({
            ...prev,
            disabledEvents: checked
                ? prev.disabledEvents.filter((x) => !events.includes(x))
                : [...new Set([...prev.disabledEvents, ...events])]
        }))
    }

    const save = () => {
        const main = joinTelegramTarget(form.chat, form.topic)
        if (form.enabled && !form.token && !tokenSaved) {
            notifications.show({
                title: wt('Not saved'),
                message: wt('Enter the bot token'),
                color: 'red'
            })
            return
        }
        const missingChat = WAVE_TELEGRAM_CATEGORIES.some(
            (category) => form.send[category.key] && !main && !form.overrides[category.key].chat
        )
        if (form.enabled && missingChat) {
            notifications.show({
                title: wt('Not saved'),
                message: wt('Enter the chat ID'),
                color: 'red'
            })
            return
        }

        const values: Record<string, string> = {
            IS_TELEGRAM_NOTIFICATIONS_ENABLED: String(form.enabled),
            WAVE_TELEGRAM_DEFAULT_CHAT: main,
            TELEGRAM_BOT_API_ROOT: form.apiRoot.trim() || 'https://api.telegram.org',
            WAVE_NOTIFICATIONS_EVENTS: JSON.stringify(
                Object.fromEntries(form.disabledEvents.map((event) => [event, false]))
            )
        }
        for (const category of WAVE_TELEGRAM_CATEGORIES) {
            const override = form.overrides[category.key]
            const target = override.chat ? joinTelegramTarget(override.chat, override.topic) : main
            values[category.env] = form.send[category.key] ? target : ''
        }
        if (form.token) values.TELEGRAM_BOT_TOKEN = form.token
        if (form.proxy) values.TELEGRAM_BOT_PROXY = form.proxy

        void apply(values)
    }

    const test = () => {
        const firstOverride = WAVE_TELEGRAM_CATEGORIES.map((c) => form.overrides[c.key]).find(
            (o) => o.chat
        )
        const target = form.chat ? { chat: form.chat, topic: form.topic } : firstOverride
        sendTest(
            {
                variables: {
                    chat: target?.chat ?? '',
                    topic: target?.topic || undefined,
                    token: form.token || undefined,
                    proxy: form.proxy || undefined
                }
            },
            {
                onSuccess: () =>
                    notifications.show({
                        title: 'Telegram',
                        message: wt('Sent — check the chat'),
                        color: 'teal'
                    }),
                onError: (error) =>
                    notifications.show({ title: 'Telegram', message: error.message, color: 'red' })
            }
        )
    }

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('Bot, chat and which events to send')}
                icon={<TbBrandTelegram size={24} />}
                iconColor="blue"
                iconVariant="soft"
                title={wt('Telegram notifications')}
            />
            <SettingsCardShared.Content>
                <WaveColumns cols={2}>
                    <WaveColumn title={wt('Connection')}>
                        <WaveRow
                            control={
                                <Switch
                                    checked={form.enabled}
                                    color="teal.8"
                                    onChange={(e) => set({ enabled: e.currentTarget.checked })}
                                    size="md"
                                />
                            }
                            description={wt('Messages come from your bot to the chat you choose')}
                            title={wt('Send notifications to Telegram')}
                        />
                        <Stack gap="sm" mt="md">
                            <PasswordInput
                                description={wt('Get it from @BotFather. Stored encrypted.')}
                                disabled={off}
                                label={wt('Bot token')}
                                onChange={(e) => set({ token: e.currentTarget.value })}
                                placeholder={
                                    tokenSaved
                                        ? wt('Saved — enter a new one to replace')
                                        : '7123456789:AAH…'
                                }
                                value={form.token}
                            />
                            <SimpleGrid cols={2}>
                                <TextInput
                                    description={wt('Group, channel or your personal chat')}
                                    disabled={off}
                                    label={wt('Chat ID')}
                                    onChange={(e) => set({ chat: e.currentTarget.value })}
                                    placeholder="-1001234567890"
                                    value={form.chat}
                                />
                                <TextInput
                                    description={wt('Only for groups with topics')}
                                    disabled={off}
                                    label={wt('Topic')}
                                    onChange={(e) => set({ topic: e.currentTarget.value })}
                                    placeholder={wt('optional')}
                                    value={form.topic}
                                />
                            </SimpleGrid>
                        </Stack>
                    </WaveColumn>

                    <WaveColumn title={wt('What to send')}>
                        {WAVE_TELEGRAM_CATEGORIES.map((category) => {
                            const on = form.send[category.key]
                            const enabledCount = category.events.filter(
                                ([event]) => !form.disabledEvents.includes(event)
                            ).length
                            const ownChat = form.overrides[category.key].chat !== ''
                            return (
                                <WaveRow
                                    control={
                                        <Group gap="sm" wrap="nowrap">
                                            {on && !off && (
                                                <Button
                                                    color="gray"
                                                    onClick={() => setOpened(category.key)}
                                                    rightSection={<TbChevronRight size={14} />}
                                                    size="compact-sm"
                                                    variant="default"
                                                >
                                                    {`${enabledCount} ${wt('of')} ${category.events.length} · ${wt(ownChat ? 'own chat' : 'main chat')}`}
                                                </Button>
                                            )}
                                            <Switch
                                                checked={on}
                                                color="teal.8"
                                                disabled={off}
                                                onChange={(e) => {
                                                    const checked = e.currentTarget.checked
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        send: { ...prev.send, [category.key]: checked }
                                                    }))
                                                }}
                                                size="md"
                                            />
                                        </Group>
                                    }
                                    description={wt(category.hint)}
                                    key={category.key}
                                    title={wt(category.label)}
                                />
                            )
                        })}
                    </WaveColumn>
                </WaveColumns>

                <UnstyledButton
                    className={classes.linkRow}
                    disabled={off}
                    mt="xl"
                    onClick={() => setOpened('proxy')}
                >
                    <div>
                        <Text c="white" size="sm">
                            {wt('If Telegram is blocked on the server')}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {wt('Proxy or your own Bot API server — usually not needed')}
                        </Text>
                    </div>
                    <Group gap="sm" wrap="nowrap">
                        {(proxySaved || form.proxy || isCustomApiRoot(form.apiRoot)) && (
                            <Badge color="teal" variant="light">
                                {wt('Configured')}
                            </Badge>
                        )}
                        <TbChevronRight color="var(--mantine-color-dimmed)" size={16} />
                    </Group>
                </UnstyledButton>

                <Modal
                    centered
                    onClose={() => setOpened(null)}
                    opened={opened !== null}
                    size={opened === 'proxy' ? 'md' : 'xl'}
                    title={
                        opened === 'proxy' ? (
                            <Text fw={600}>{wt('If Telegram is blocked on the server')}</Text>
                        ) : openedCategory ? (
                            <Stack gap={0}>
                                <Text fw={600}>{wt(openedCategory.label)}</Text>
                                <Text c="dimmed" size="xs">
                                    {wt(openedCategory.hint)}
                                </Text>
                            </Stack>
                        ) : null
                    }
                >
                    {opened === 'proxy' && (
                        <Stack gap="sm">
                            <PasswordInput
                                description={wt('Messages go to Telegram through it')}
                                label={wt('Proxy (optional)')}
                                onChange={(e) => set({ proxy: e.currentTarget.value })}
                                placeholder={
                                    proxySaved
                                        ? wt('Saved — enter a new one to replace')
                                        : 'socks5://user:pass@host:1080'
                                }
                                value={form.proxy}
                            />
                            <TextInput
                                description={wt(
                                    'Your own Bot API server instead of api.telegram.org'
                                )}
                                label={wt('Bot API address (optional)')}
                                onChange={(e) => set({ apiRoot: e.currentTarget.value })}
                                placeholder="https://api.telegram.org"
                                value={form.apiRoot}
                            />
                        </Stack>
                    )}

                    {openedCategory && (
                        <Stack gap="md">
                            <SimpleGrid cols={{ base: 1, sm: 2 }}>
                                <TextInput
                                    description={wt('Leave empty to send to the main chat')}
                                    label={wt('Chat for this section')}
                                    onChange={(e) =>
                                        setOverride(openedCategory.key, {
                                            chat: e.currentTarget.value
                                        })
                                    }
                                    placeholder={form.chat || wt('Main chat')}
                                    value={form.overrides[openedCategory.key].chat}
                                />
                                <TextInput
                                    description={wt('Only for groups with topics')}
                                    label={wt('Topic')}
                                    onChange={(e) =>
                                        setOverride(openedCategory.key, {
                                            topic: e.currentTarget.value
                                        })
                                    }
                                    placeholder={wt('optional')}
                                    value={form.overrides[openedCategory.key].topic}
                                />
                            </SimpleGrid>

                            <Group justify="space-between">
                                <Text c="dimmed" size="sm">
                                    {wt('Events')}
                                </Text>
                                {openedCategory.events.length > 1 && (
                                    <Group gap="xs">
                                        <Button
                                            onClick={() => setAllEvents(openedCategory, true)}
                                            size="compact-xs"
                                            variant="subtle"
                                        >
                                            {wt('All')}
                                        </Button>
                                        <Button
                                            color="gray"
                                            onClick={() => setAllEvents(openedCategory, false)}
                                            size="compact-xs"
                                            variant="subtle"
                                        >
                                            {wt('None')}
                                        </Button>
                                    </Group>
                                )}
                            </Group>
                            <SimpleGrid
                                cols={{ base: 1, sm: openedCategory.events.length > 1 ? 3 : 1 }}
                                spacing="xs"
                                verticalSpacing="xs"
                            >
                                {openedCategory.events.map(([event, label]) => (
                                    <Checkbox
                                        checked={!form.disabledEvents.includes(event)}
                                        key={event}
                                        label={wt(label)}
                                        onChange={(e) => toggleEvent(event, e.currentTarget.checked)}
                                        size="sm"
                                    />
                                ))}
                            </SimpleGrid>
                        </Stack>
                    )}

                    <Group justify="space-between" mt="xl">
                        <Text c="dimmed" size="xs">
                            {wt('To apply, press «Save» on the card')}
                        </Text>
                        <Button color="teal" onClick={() => setOpened(null)} variant="soft">
                            {wt('Done')}
                        </Button>
                    </Group>
                </Modal>
            </SettingsCardShared.Content>
            <SettingsCardShared.Bottom>
                <Group justify="space-between" mt="sm">
                    <Button
                        color="gray"
                        disabled={off}
                        leftSection={<TbSend size={16} />}
                        loading={testing}
                        onClick={test}
                        variant="light"
                    >
                        {wt('Send test message')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!dirty}
                        loading={busy}
                        onClick={save}
                        variant="soft"
                    >
                        {wt('Save')}
                    </Button>
                </Group>
            </SettingsCardShared.Bottom>
        </SettingsCardShared.Container>
    )
}
