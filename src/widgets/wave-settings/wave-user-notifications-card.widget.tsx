import { Switch, TagsInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { TbBellRinging } from 'react-icons/tb'

import {
    TWaveEnvItems,
    waveEnvBool,
    waveEnvNumberList
} from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useWaveEnvPart, WaveCheckRow, WaveFill, WaveRows } from './wave-settings-parts'

const REMINDERS = [
    {
        key: 'traffic',
        enabledEnv: 'BANDWIDTH_USAGE_NOTIFICATIONS_ENABLED',
        listEnv: 'BANDWIDTH_USAGE_NOTIFICATIONS_THRESHOLD',
        title: 'Traffic is running out',
        hint: 'Percent of the limit, from 25 to 95 — up to 5 values'
    },
    {
        key: 'expire',
        enabledEnv: 'EXPIRATION_NOTIFICATIONS_ENABLED',
        listEnv: 'EXPIRATION_NOTIFICATIONS',
        title: 'Subscription ends',
        hint: 'Hours: minus — before the end, plus — after'
    },
    {
        key: 'never',
        enabledEnv: 'NOT_CONNECTED_USERS_NOTIFICATIONS_ENABLED',
        listEnv: 'NOT_CONNECTED_USERS_NOTIFICATIONS_AFTER_HOURS',
        title: 'Never connected',
        hint: 'Hours after creation without a single connection — up to 3 values'
    }
] as const

type TForm = Record<(typeof REMINDERS)[number]['key'], { on: boolean; values: string[] }>

const fromItems = (items: TWaveEnvItems): TForm =>
    Object.fromEntries(
        REMINDERS.map((r) => [
            r.key,
            { on: waveEnvBool(items, r.enabledEnv), values: waveEnvNumberList(items, r.listEnv) }
        ])
    ) as TForm

/** Wave: когда панель сама сообщает о пользователях — бывшие BANDWIDTH_/EXPIRATION_/NOT_CONNECTED_ в .env. */
export function WaveUserNotificationsCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => fromItems(items))
    const [form, setForm] = useState(initial)
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)

    const collect = (): null | Record<string, string> => {
        const values: Record<string, string> = {}
        for (const reminder of REMINDERS) {
            const { on, values: list } = form[reminder.key]
            const numbers = list.map((v) => Number(v.trim()))
            if (numbers.some((n) => !Number.isInteger(n))) {
                notifications.show({
                    title: wt('Not saved'),
                    message: `${wt(reminder.title)}: ${wt('only whole numbers')}`,
                    color: 'red'
                })
                return null
            }
            if (on && numbers.length === 0) {
                notifications.show({
                    title: wt('Not saved'),
                    message: `${wt(reminder.title)}: ${wt('add at least one value')}`,
                    color: 'red'
                })
                return null
            }
            values[reminder.enabledEnv] = String(on)
            values[reminder.listEnv] = numbers.length
                ? JSON.stringify([...new Set(numbers)].sort((a, b) => a - b))
                : ''
        }
        return values
    }

    useWaveEnvPart('reminders', { dirty, collect, reset: () => setForm(initial) })

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('When the panel reports on users by itself')}
                icon={<TbBellRinging size={24} />}
                iconColor="orange"
                iconVariant="soft"
                title={wt('User reminders')}
            />
            <SettingsCardShared.Content>
                <WaveRows valueWidth={320}>
                    {REMINDERS.map((reminder) => (
                        <WaveCheckRow
                            description={wt(reminder.hint)}
                            key={reminder.key}
                            title={wt(reminder.title)}
                            toggle={
                                <Switch
                                    aria-label={wt(reminder.title)}
                                    checked={form[reminder.key].on}
                                    color="teal.8"
                                    onChange={(e) => {
                                        const on = e.currentTarget.checked
                                        setForm((prev) => ({
                                            ...prev,
                                            [reminder.key]: { ...prev[reminder.key], on }
                                        }))
                                    }}
                                    size="md"
                                />
                            }
                            value={
                                <WaveFill>
                                    <TagsInput
                                        aria-label={wt(reminder.title)}
                                        disabled={!form[reminder.key].on}
                                        onChange={(list) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                [reminder.key]: {
                                                    ...prev[reminder.key],
                                                    values: list
                                                }
                                            }))
                                        }
                                        placeholder={wt('Number and Enter')}
                                        splitChars={[',', ' ']}
                                        value={form[reminder.key].values}
                                    />
                                </WaveFill>
                            }
                        />
                    ))}
                </WaveRows>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}
