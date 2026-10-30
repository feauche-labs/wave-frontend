import { ActionIcon, Button, Group, PasswordInput, Switch, TextInput, Tooltip } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbRefresh, TbWebhook } from 'react-icons/tb'

import {
    TWaveEnvItems,
    useTestWaveWebhook,
    waveEnvBool,
    waveEnvValue
} from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useApplyWaveEnv } from './wave-apply'
import { WaveColumn, WaveColumns, WaveRow } from './wave-settings-parts'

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
    const { apply, busy } = useApplyWaveEnv()
    const { mutate: sendTest, isPending: testing } = useTestWaveWebhook()
    const secretSaved = items.WEBHOOK_SECRET_HEADER?.hasValue ?? false
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)

    const save = () => {
        const values: Record<string, string> = {
            WEBHOOK_ENABLED: String(form.enabled),
            WEBHOOK_URL: form.url.trim()
        }
        if (form.secret) values.WEBHOOK_SECRET_HEADER = form.secret
        void apply(values)
    }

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
                <WaveColumns cols={3}>
                    <WaveColumn>
                        <WaveRow
                            control={
                                <Switch
                                    checked={form.enabled}
                                    color="teal.8"
                                    onChange={(e) => {
                                        const enabled = e.currentTarget.checked
                                        setForm((prev) => ({ ...prev, enabled }))
                                    }}
                                    size="md"
                                />
                            }
                            description={wt(
                                'Needed only if you have a bot or service that waits for events'
                            )}
                            title={wt('Send events to the webhook')}
                        />
                    </WaveColumn>
                    <WaveColumn>
                        <TextInput
                            description={wt('HTTPS address that will receive events')}
                            disabled={!form.enabled}
                            label={wt('Address')}
                            onChange={(e) => {
                                const url = e.currentTarget.value
                                setForm((prev) => ({ ...prev, url }))
                            }}
                            placeholder="https://bot.example.com/wave"
                            value={form.url}
                        />
                    </WaveColumn>
                    <WaveColumn>
                        <PasswordInput
                            description={wt(
                                'The receiver uses it to check that the event came from your panel'
                            )}
                            disabled={!form.enabled}
                            label={wt('Signing secret')}
                            onChange={(e) => {
                                const secret = e.currentTarget.value
                                setForm((prev) => ({ ...prev, secret }))
                            }}
                            placeholder={
                                secretSaved ? wt('Saved — enter a new one to replace') : undefined
                            }
                            rightSection={
                                <Tooltip label={wt('Generate new')}>
                                    <ActionIcon
                                        color="gray"
                                        disabled={!form.enabled}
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
                    </WaveColumn>
                </WaveColumns>
            </SettingsCardShared.Content>
            <SettingsCardShared.Bottom>
                <Group justify="space-between" mt="sm">
                    <Button
                        color="gray"
                        disabled={!form.enabled}
                        loading={testing}
                        onClick={test}
                        variant="light"
                    >
                        {wt('Send test event')}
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
