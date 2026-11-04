import { Button, Group, Stack, Switch, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useQueryClient } from '@tanstack/react-query'
import { ComponentType, useState } from 'react'
import {
    TbBrandTelegram,
    TbCpu,
    TbPlugConnected,
    TbRestore,
    TbUsersGroup,
    TbWorldSearch
} from 'react-icons/tb'

import {
    saveWaveMonitorSettings,
    TWaveMonitorSettings,
    WAVE_MONITOR_SETTINGS_KEY
} from '@shared/api/hooks/wave/wave-incidents.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { WaveCheckRow, WaveNumberField, WaveSaveBar, WaveSettingsGrid } from './wave-settings-parts'

type TKey = keyof TWaveMonitorSettings

/** Как на сервере (wave-monitor.settings.ts) — для кнопки «По умолчанию». */
const DEFAULTS: Omit<TWaveMonitorSettings, 'timeZone'> = {
    enabled: true,
    downConfirmChecks: 4,
    downRecoveryChecks: 3,
    cpuEnabled: true,
    cpuLoadPerCore: 1.5,
    memEnabled: true,
    memPercent: 90,
    channelEnabled: true,
    channelPercent: 90,
    resourceMinutes: 2,
    onlineEnabled: true,
    onlineDropPercent: 80,
    onlineMin: 30,
    onlineConfirmChecks: 4,
    onlineRecoveryPercent: 50,
    waveEnabled: true,
    waveMinNodes: 2,
    waveWindowMinutes: 10,
    blockingEnabled: true,
    blockingPeriodHours: 24,
    blockingPort: 0,
    blockingOnDrop: true,
    blockingConfirmPartial: true,
    blockingOnDown: true,
    reminderHours: 8,
    warnSilent: true,
    repeatQuietMinutes: 10
}

interface INumber {
    decimal?: boolean
    key: TKey
    max: number
    min: number
    /** Хранится в проверках (раз в 10 с), показывается в секундах. */
    scale?: number
    step?: number
    unit: string
}

interface IRow {
    description: string
    number?: INumber
    title: string
    toggle?: TKey
}

interface ICard {
    color: string
    description: string
    Icon: ComponentType<{ size?: number }>
    rows: IRow[]
    title: string
}

const CARDS: ICard[] = [
    {
        title: 'Connection with the node',
        description: 'The panel checks every node every 10 seconds',
        Icon: TbPlugConnected,
        color: 'red',
        rows: [
            {
                title: 'Watch the nodes',
                description: 'Turned off — the panel stops reporting node failures',
                toggle: 'enabled'
            },
            {
                title: 'Failure if the node is silent longer than',
                description: 'A short blink of the connection does not count',
                number: {
                    key: 'downConfirmChecks',
                    scale: 10,
                    min: 10,
                    max: 600,
                    step: 10,
                    unit: 's'
                }
            },
            {
                title: 'Back online if it answers for',
                description: 'That long in a row on line — the event is closed',
                number: {
                    key: 'downRecoveryChecks',
                    scale: 10,
                    min: 10,
                    max: 600,
                    step: 10,
                    unit: 's'
                }
            }
        ]
    },
    {
        title: 'Load, memory and channel',
        description: 'A warning if the value stays above the threshold',
        Icon: TbCpu,
        color: 'yellow',
        rows: [
            {
                title: 'High load',
                description:
                    'Load average divided by the number of cores; 1 — the cores are fully busy',
                number: {
                    key: 'cpuLoadPerCore',
                    min: 0.2,
                    max: 20,
                    step: 0.1,
                    decimal: true,
                    unit: 'per core'
                },
                toggle: 'cpuEnabled'
            },
            {
                title: 'Memory is full',
                description: 'How much memory is used',
                number: { key: 'memPercent', min: 50, max: 100, unit: '%' },
                toggle: 'memEnabled'
            },
            {
                title: 'Channel overloaded',
                description: 'Only for nodes with a channel limit in the node card',
                number: { key: 'channelPercent', min: 10, max: 100, unit: '%' },
                toggle: 'channelEnabled'
            },
            {
                title: 'Lasts longer than',
                description: 'Short spikes do not count',
                number: { key: 'resourceMinutes', min: 1, max: 60, unit: 'min' }
            }
        ]
    },
    {
        title: 'Online and waves',
        description: 'Sudden drops of online and several nodes failing together',
        Icon: TbUsersGroup,
        color: 'cyan',
        rows: [
            {
                title: 'Online dropped',
                description: 'By that much below the usual online of the last hour',
                number: { key: 'onlineDropPercent', min: 10, max: 100, unit: '%' },
                toggle: 'onlineEnabled'
            },
            {
                title: 'Only if usually at least',
                description: 'Small nodes are not watched — their online jumps anyway',
                number: { key: 'onlineMin', min: 1, max: 100_000, unit: 'people' }
            },
            {
                title: 'Wave',
                description: 'Nodes of one provider or country failed together — one event',
                number: { key: 'waveMinNodes', min: 2, max: 100, unit: 'nodes' },
                toggle: 'waveEnabled'
            },
            {
                title: 'Failed within',
                description: 'Nodes that failed within this time count as one wave',
                number: { key: 'waveWindowMinutes', min: 1, max: 120, unit: 'min' }
            }
        ]
    },
    {
        title: 'Availability from Russia',
        description: 'Check-Host opens the connection port from Russia and other countries',
        Icon: TbWorldSearch,
        color: 'grape',
        rows: [
            {
                title: 'Check addresses on schedule',
                description: 'Every address that often; while an event is open — every 5 minutes',
                number: { key: 'blockingPeriodHours', min: 1, max: 168, unit: 'h' },
                toggle: 'blockingEnabled'
            },
            {
                title: 'Port to check',
                description: '0 — the connection port of the node (usually 443)',
                number: { key: 'blockingPort', min: 0, max: 65535, unit: '' }
            },
            {
                title: 'Check when the online drops',
                description: 'Tells a block, a dead server and just fewer people apart',
                toggle: 'blockingOnDrop'
            },
            {
                title: 'Repeat a partial block',
                description: 'Opens not everywhere in Russia — check once more in a minute',
                toggle: 'blockingConfirmPartial'
            },
            {
                title: 'Check from outside when the node is silent',
                description:
                    'Shows whether the server is off or only the link with the panel is lost',
                toggle: 'blockingOnDown'
            }
        ]
    },
    {
        title: 'Messages in Telegram',
        description: 'Which events to send — in the Notifications section',
        Icon: TbBrandTelegram,
        color: 'blue',
        rows: [
            {
                title: 'Remind about a failure that is not over',
                description: 'Every that many hours while the failure lasts; 0 — do not remind',
                number: { key: 'reminderHours', min: 0, max: 72, unit: 'h' }
            },
            {
                title: 'Repeat — as a quiet reply',
                description: 'The same failure of the same node — quietly, as a reply',
                number: { key: 'repeatQuietMinutes', min: 0, max: 240, unit: 'min' }
            },
            {
                title: 'Warnings without sound',
                description: 'Load, memory, channel and online',
                toggle: 'warnSilent'
            }
        ]
    }
]

/**
 * Wave: раздел «Мониторинг» — все пороги одинаковыми строками (название слева, число и переключатель
 * справа на одной линии), одна полоса «Сохранить» на раздел. Применяется сразу, без перезапуска панели.
 */
export function WaveMonitoringSection({ settings }: { settings: TWaveMonitorSettings }) {
    const client = useQueryClient()
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const [saved, setSaved] = useState(settings)
    const [form, setForm] = useState(settings)
    const [busy, setBusy] = useState(false)
    const dirty = JSON.stringify(form) !== JSON.stringify(saved)
    const isDefault = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).every(
        (key) => form[key] === DEFAULTS[key]
    )

    const set = (key: TKey, value: boolean | number) =>
        setForm((prev) => ({ ...prev, [key]: value }))

    const save = async () => {
        setBusy(true)
        try {
            const next = await saveWaveMonitorSettings({ ...form, timeZone: browserZone })
            client.setQueryData(WAVE_MONITOR_SETTINGS_KEY, next)
            setSaved(next)
            setForm(next)
            notifications.show({
                title: wt('Saved'),
                message: wt('Applies right away, without restarting the panel'),
                color: 'teal'
            })
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    const numberOf = (row: IRow) => {
        const n = row.number
        if (!n) return undefined
        const scale = n.scale ?? 1
        const off = !form.enabled || (row.toggle ? !form[row.toggle] : false)
        return (
            <WaveNumberField
                decimal={n.decimal}
                disabled={off}
                label={wt(row.title)}
                max={n.max}
                min={n.min}
                onChange={(value) => set(n.key, Math.round((value / scale) * 10) / 10)}
                step={n.step}
                unit={wt(n.unit)}
                value={(form[n.key] as number) * scale}
            />
        )
    }

    const toggleOf = (row: IRow) =>
        row.toggle ? (
            <Switch
                aria-label={wt(row.title)}
                checked={form[row.toggle] as boolean}
                color="teal.8"
                disabled={row.toggle !== 'enabled' && !form.enabled}
                onChange={(event) => set(row.toggle as TKey, event.currentTarget.checked)}
                size="md"
            />
        ) : undefined

    return (
        <Stack gap="md">
            <Group justify="space-between" wrap="nowrap">
                <Text c="dimmed" size="sm">
                    {wt('When a node counts as failed — thresholds for events and messages')}
                </Text>
                <Button
                    color="gray"
                    disabled={isDefault}
                    leftSection={<TbRestore size={16} />}
                    onClick={() => setForm((prev) => ({ ...prev, ...DEFAULTS }))}
                    variant="light"
                >
                    {wt('Defaults')}
                </Button>
            </Group>

            {/* Как в настройках подписки Ремны: где хватает места — две колонки, колонки одной высоты. */}
            <WaveSettingsGrid>
                {CARDS.map((card) => (
                    <SettingsCardShared.Container key={card.title}>
                        <SettingsCardShared.Header
                            description={wt(card.description)}
                            icon={<card.Icon size={24} />}
                            iconColor={card.color}
                            iconVariant="soft"
                            title={wt(card.title)}
                        />
                        <SettingsCardShared.Content>
                            {card.rows.map((row) => (
                                <WaveCheckRow
                                    description={wt(row.description)}
                                    key={row.title}
                                    title={wt(row.title)}
                                    toggle={toggleOf(row)}
                                    value={numberOf(row)}
                                />
                            ))}
                        </SettingsCardShared.Content>
                    </SettingsCardShared.Container>
                ))}
            </WaveSettingsGrid>

            <Text c="dimmed" size="xs">
                {wt('Time in messages — in the time zone of this browser')}: {browserZone}
            </Text>

            <WaveSaveBar
                dirty={dirty}
                note={wt('applies right away, without restarting the panel')}
                onReset={() => setForm(saved)}
                onSave={() => void save()}
                pending={busy}
            />
        </Stack>
    )
}
