import {
    Button,
    Group,
    NumberInput,
    PasswordInput,
    Select,
    SimpleGrid,
    Switch,
    TextInput
} from '@mantine/core'
import { useState } from 'react'
import { TbDatabaseCog } from 'react-icons/tb'

import { TWaveEnvItems, waveEnvBool, waveEnvValue } from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useApplyWaveEnv } from './wave-apply'
import { WaveColumn, WaveColumns, WaveRow } from './wave-settings-parts'

/** Wave: хранение данных, формат ссылок и доступ к метрикам — бывшие SERVICE_*, SHORT_UUID_*, METRICS_* в .env. */
export function WaveDataCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => ({
        cleanHistory: waveEnvBool(items, 'SERVICE_CLEAN_USAGE_HISTORY'),
        noUserUsage: waveEnvBool(items, 'SERVICE_DISABLE_USER_USAGE_RECORDS'),
        method: waveEnvValue(items, 'SHORT_UUID_METHOD') || 'nanoid',
        length: Number(waveEnvValue(items, 'SHORT_UUID_LENGTH')) || 16,
        pattern: waveEnvValue(items, 'SHORT_UUID_CUSTOM_PATTERN'),
        metricsUser: waveEnvValue(items, 'METRICS_USER'),
        metricsPass: ''
    }))
    const [form, setForm] = useState(initial)
    const { apply, busy } = useApplyWaveEnv()
    const passSaved = items.METRICS_PASS?.hasValue ?? false
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)
    const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }))

    const save = () => {
        const values: Record<string, string> = {
            SERVICE_CLEAN_USAGE_HISTORY: String(form.cleanHistory),
            SERVICE_DISABLE_USER_USAGE_RECORDS: String(form.noUserUsage),
            SHORT_UUID_METHOD: form.method,
            SHORT_UUID_LENGTH: String(form.length),
            SHORT_UUID_CUSTOM_PATTERN: form.pattern.trim(),
            METRICS_USER: form.metricsUser.trim()
        }
        if (form.metricsPass) values.METRICS_PASS = form.metricsPass
        void apply(values)
    }

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('What the panel stores and how it forms links')}
                icon={<TbDatabaseCog size={24} />}
                iconColor="indigo"
                iconVariant="soft"
                title={wt('Data and links')}
            />
            <SettingsCardShared.Content>
                <WaveColumns cols={3}>
                    <WaveColumn title={wt('Traffic history')}>
                        <WaveRow
                            control={
                                <Switch
                                    checked={form.cleanHistory}
                                    color="teal.8"
                                    onChange={(e) => set({ cleanHistory: e.currentTarget.checked })}
                                    size="md"
                                />
                            }
                            description={wt(
                                'Old per-hour traffic records are removed automatically'
                            )}
                            title={wt('Clean old traffic history')}
                        />
                        <WaveRow
                            control={
                                <Switch
                                    checked={form.noUserUsage}
                                    color="teal.8"
                                    onChange={(e) => set({ noUserUsage: e.currentTarget.checked })}
                                    size="md"
                                />
                            }
                            description={wt(
                                'Less load on the database, but no per-user traffic charts'
                            )}
                            title={wt('Do not record per-user traffic')}
                        />
                    </WaveColumn>

                    <WaveColumn title={wt('Subscription links')}>
                        <WaveRow
                            description={wt('Applies to new users and re-issued subscriptions')}
                            title={wt('Link format')}
                        />
                        <SimpleGrid cols={2} mt="md">
                            <Select
                                allowDeselect={false}
                                data={[
                                    { value: 'nanoid', label: wt('Random characters') },
                                    { value: 'uuid', label: 'UUID' },
                                    { value: 'custom', label: wt('Own template') }
                                ]}
                                label={wt('Type')}
                                onChange={(method) => method && set({ method })}
                                value={form.method}
                            />
                            <NumberInput
                                disabled={form.method !== 'nanoid'}
                                label={wt('Length')}
                                max={64}
                                min={16}
                                onChange={(v) => set({ length: Number(v) || 16 })}
                                value={form.length}
                            />
                        </SimpleGrid>
                        {form.method === 'custom' && (
                            <TextInput
                                description={wt(
                                    'Template of the link part, as in Remnawave documentation'
                                )}
                                label={wt('Template')}
                                mt="sm"
                                onChange={(e) => set({ pattern: e.currentTarget.value })}
                                value={form.pattern}
                            />
                        )}
                    </WaveColumn>

                    <WaveColumn title={wt('Metrics')}>
                        <WaveRow
                            description={wt('Login and password for Prometheus or Grafana')}
                            title={wt('Access to metrics')}
                        />
                        <SimpleGrid cols={2} mt="md">
                            <TextInput
                                label={wt('Username')}
                                onChange={(e) => set({ metricsUser: e.currentTarget.value })}
                                value={form.metricsUser}
                            />
                            <PasswordInput
                                label={wt('Password')}
                                onChange={(e) => set({ metricsPass: e.currentTarget.value })}
                                placeholder={passSaved ? wt('Saved') : undefined}
                                value={form.metricsPass}
                            />
                        </SimpleGrid>
                    </WaveColumn>
                </WaveColumns>
            </SettingsCardShared.Content>
            <SettingsCardShared.Bottom>
                <Group justify="flex-end" mt="sm">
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
