import { Button, Group, Switch, TagsInput } from '@mantine/core'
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

import { useApplyWaveEnv } from './wave-apply'
import { WaveColumn, WaveColumns, WaveRow } from './wave-settings-parts'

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
    const { apply, busy } = useApplyWaveEnv()
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)

    const save = () => {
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
                return
            }
            if (on && numbers.length === 0) {
                notifications.show({
                    title: wt('Not saved'),
                    message: `${wt(reminder.title)}: ${wt('add at least one value')}`,
                    color: 'red'
                })
                return
            }
            values[reminder.enabledEnv] = String(on)
            values[reminder.listEnv] = numbers.length
                ? JSON.stringify([...new Set(numbers)].sort((a, b) => a - b))
                : ''
        }
        void apply(values)
    }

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
                <WaveColumns cols={3}>
                    {REMINDERS.map((reminder) => (
                        <WaveColumn key={reminder.key}>
                            <WaveRow
                                control={
                                    <Switch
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
                                description={wt(reminder.hint)}
                                title={wt(reminder.title)}
                            />
                            <TagsInput
                                disabled={!form[reminder.key].on}
                                mt="md"
                                onChange={(list) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        [reminder.key]: { ...prev[reminder.key], values: list }
                                    }))
                                }
                                placeholder={wt('Number and Enter')}
                                size="sm"
                                splitChars={[',', ' ']}
                                value={form[reminder.key].values}
                            />
                        </WaveColumn>
                    ))}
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
