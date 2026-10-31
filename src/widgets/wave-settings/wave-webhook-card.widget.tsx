import { ActionIcon, Button, PasswordInput, Switch, TextInput, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbRefresh, TbSend, TbWebhook } from 'react-icons/tb'

import {
    TWaveEnvItems,
    useTestWaveWebhook,
    waveEnvBool,
    waveEnvValue
} from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useWaveEnvPart, WaveCheckRow, WaveFill, WaveRows } from './wave-settings-parts'

/** Секрет подписи: только латинские буквы и цифры, 48 символов (нужно не меньше 32). */
const generateSecret = () => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    const bytes = crypto.getRandomValues(new Uint8Array(48))
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/** Wave: вебхук — то, что раньше было в .env (WEBHOOK_*). */
export function WaveWebhookCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => ({
        enabled: waveEnvBool(items, 'WEBHOOK_ENABLED'),
        url: waveEnvValue(items, 'WEBHOOK_URL'),
        secret: ''
    }))
    const [form, setForm] = useState(initial)
    const { mutate: sendTest, isPending: testing } = useTestWaveWebhook()
    const secretSaved = items.WEBHOOK_SECRET_HEADER?.hasValue ?? false
    const off = !form.enabled

    useWaveEnvPart('webhook', {
        dirty: JSON.stringify(form) !== JSON.stringify(initial),
        collect: () => ({
            WEBHOOK_ENABLED: String(form.enabled),
            WEBHOOK_URL: form.url.trim(),
            ...(form.secret ? { WEBHOOK_SECRET_HEADER: form.secret } : {})
        }),
        reset: () => setForm(initial)
    })

    const test = () =>
        sendTest(
            { variables: { url: form.url.trim() || undefined, secret: form.secret || undefined } },
            {
                onSuccess: () =>
                    notifications.show({
                        title: wt('Webhook'),
                        message: wt('The address accepted the test event'),
                        color: 'teal'
                    }),
                onError: (error) =>
                    notifications.show({
                        title: wt('Webhook'),
                        message: error.message,
                        color: 'red'
                    })
            }
        )

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('The panel sends events to your address, for example to a bot')}
                icon={<TbWebhook size={24} />}
                iconColor="grape"
                iconVariant="soft"
                title={wt('Webhook')}
            />
            <SettingsCardShared.Content>
                <WaveRows valueWidth={320}>
                    <WaveCheckRow
                        description={wt(
                            'Needed only if you have a bot or service that waits for events'
                        )}
                        title={wt('Send events to the webhook')}
                        toggle={
                            <Switch
                                aria-label={wt('Send events to the webhook')}
                                checked={form.enabled}
                                color="teal.8"
                                onChange={(e) => {
                                    const enabled = e.currentTarget.checked
                                    setForm((prev) => ({ ...prev, enabled }))
                                }}
                                size="md"
                            />
                        }
                    />
                    <WaveCheckRow
                        description={wt('HTTPS address that will receive events')}
                        title={wt('Address')}
                        value={
                            <WaveFill>
                                <TextInput
                                    aria-label={wt('Address')}
                                    disabled={off}
                                    onChange={(e) => {
                                        const url = e.currentTarget.value
                                        setForm((prev) => ({ ...prev, url }))
                                    }}
                                    placeholder="https://bot.example.com/wave"
                                    value={form.url}
                                />
                            </WaveFill>
                        }
                    />
                    <WaveCheckRow
                        description={wt(
                            'The receiver uses it to check that the event came from your panel'
                        )}
                        title={wt('Signing secret')}
                        value={
                            <WaveFill>
                                <PasswordInput
                                    aria-label={wt('Signing secret')}
                                    disabled={off}
                                    onChange={(e) => {
                                        const secret = e.currentTarget.value
                                        setForm((prev) => ({ ...prev, secret }))
                                    }}
                                    placeholder={
                                        secretSaved
                                            ? wt('Saved — enter a new one to replace')
                                            : undefined
                                    }
                                    rightSection={
                                        <Tooltip label={wt('Generate new')}>
                                            <ActionIcon
                                                color="gray"
                                                disabled={off}
                                                onClick={() =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        secret: generateSecret()
                                                    }))
                                                }
                                                variant="subtle"
                                            >
                                                <TbRefresh size={16} />
                                            </ActionIcon>
                                        </Tooltip>
                                    }
                                    value={form.secret}
                                />
                            </WaveFill>
                        }
                    />
                    <WaveCheckRow
                        description={wt('A test event goes to the address above')}
                        title={wt('Test event')}
                        value={
                            <WaveFill>
                                <Button
                                    color="gray"
                                    disabled={off}
                                    fullWidth
                                    leftSection={<TbSend size={16} />}
                                    loading={testing}
                                    onClick={test}
                                    variant="light"
                                >
                                    {wt('Send')}
                                </Button>
                            </WaveFill>
                        }
                    />
                </WaveRows>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}
