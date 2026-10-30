import {
    Accordion,
    Button,
    Checkbox,
    Group,
    PasswordInput,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbBrandTelegram, TbSend } from 'react-icons/tb'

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

    const tokenSaved = items.TELEGRAM_BOT_TOKEN?.hasValue ?? false
    const proxySaved = items.TELEGRAM_BOT_PROXY?.hasValue ?? false
    const off = !form.enabled
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)
    const set = (patch: Partial<IForm>) => setForm((prev) => ({ ...prev, ...patch }))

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
                        {WAVE_TELEGRAM_CATEGORIES.map((category) => (
                            <WaveRow
                                control={
                                    <Switch
                                        checked={form.send[category.key]}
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
                                }
                                description={wt(category.hint)}
                                key={category.key}
                                title={wt(category.label)}
                            />
                        ))}
                    </WaveColumn>
                </WaveColumns>

                <SimpleGrid cols={{ base: 1, md: 3 }} mt="xl" spacing="md">
                    <Accordion variant="contained">
                        <Accordion.Item value="events">
                            <Accordion.Control disabled={off}>
                                <Text size="sm">{wt('Choose individual events')}</Text>
                            </Accordion.Control>
                            <Accordion.Panel>
                                <Stack gap="md">
                                    {WAVE_TELEGRAM_CATEGORIES.map((category) => (
                                        <Stack gap={6} key={category.key}>
                                            <Text c="dimmed" fw={600} size="xs">
                                                {wt(category.label)}
                                            </Text>
                                            {category.events.map(([event, label]) => (
                                                <Checkbox
                                                    checked={!form.disabledEvents.includes(event)}
                                                    disabled={!form.send[category.key]}
                                                    key={event}
                                                    label={wt(label)}
                                                    onChange={(e) => {
                                                        const checked = e.currentTarget.checked
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            disabledEvents: checked
                                                                ? prev.disabledEvents.filter(
                                                                      (x) => x !== event
                                                                  )
                                                                : [...prev.disabledEvents, event]
                                                        }))
                                                    }}
                                                    size="sm"
                                                />
                                            ))}
                                        </Stack>
                                    ))}
                                </Stack>
                            </Accordion.Panel>
                        </Accordion.Item>
                    </Accordion>

                    <Accordion variant="contained">
                        <Accordion.Item value="chats">
                            <Accordion.Control disabled={off}>
                                <Text size="sm">{wt('Different chats for different events')}</Text>
                            </Accordion.Control>
                            <Accordion.Panel>
                                <Stack gap="xs">
                                    <Text c="dimmed" size="xs">
                                        {wt('Leave empty to send to the main chat')}
                                    </Text>
                                    {WAVE_TELEGRAM_CATEGORIES.map((category) => (
                                        <Stack gap={4} key={category.key}>
                                            <Text size="sm">{wt(category.label)}</Text>
                                            <Group gap="xs" wrap="nowrap">
                                                <TextInput
                                                    onChange={(e) => {
                                                        const chat = e.currentTarget.value
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            overrides: {
                                                                ...prev.overrides,
                                                                [category.key]: {
                                                                    ...prev.overrides[category.key],
                                                                    chat
                                                                }
                                                            }
                                                        }))
                                                    }}
                                                    placeholder={wt('Chat ID')}
                                                    size="xs"
                                                    style={{ flex: 1 }}
                                                    value={form.overrides[category.key].chat}
                                                />
                                                <TextInput
                                                    onChange={(e) => {
                                                        const topic = e.currentTarget.value
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            overrides: {
                                                                ...prev.overrides,
                                                                [category.key]: {
                                                                    ...prev.overrides[category.key],
                                                                    topic
                                                                }
                                                            }
                                                        }))
                                                    }}
                                                    placeholder={wt('Topic')}
                                                    size="xs"
                                                    value={form.overrides[category.key].topic}
                                                    w={90}
                                                />
                                            </Group>
                                        </Stack>
                                    ))}
                                </Stack>
                            </Accordion.Panel>
                        </Accordion.Item>
                    </Accordion>

                    <Accordion variant="contained">
                        <Accordion.Item value="advanced">
                            <Accordion.Control disabled={off}>
                                <Text size="sm">{wt('If Telegram is blocked on the server')}</Text>
                            </Accordion.Control>
                            <Accordion.Panel>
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
                            </Accordion.Panel>
                        </Accordion.Item>
                    </Accordion>
                </SimpleGrid>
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
