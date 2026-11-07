import {
    Alert,
    Anchor,
    Group,
    NumberInput,
    SegmentedControl,
    SimpleGrid,
    Stack,
    Switch,
    Text,
    TextInput
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { Link } from 'react-router'

import {
    TWaveScenarioName,
    TWaveScenarioSettings,
    TWaveScenarioStep
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { ROUTES } from '@shared/constants'

import { renamed } from './scenario.texts'

/** Wave: настройки шагов сценария — имя хоста (куда, текст, флаг, пример), проверка по ключу, резервный IP. */

/** Имя хоста: куда текст (в начало, в конец или вместо имени), сам текст и пример на настоящем имени. */
export function RenameSettings({
    onChange,
    sample,
    value
}: {
    onChange: (next: TWaveScenarioName) => void
    sample: string
    value: TWaveScenarioName
}) {
    const setMode = (mode: TWaveScenarioName['mode']) => {
        // Новое имя целиком из одного значка — не имя: подставляем понятный текст.
        const bare = value.text.trim().length <= 2
        onChange({
            ...value,
            mode,
            ...(mode === 'replace' && bare
                ? { text: tr('Temporarily unavailable', 'Временно не работает') }
                : {})
        })
    }
    return (
        <Stack gap="xs">
            <Stack gap={4}>
                <Text fw={500} fz="xs">
                    {tr('Where', 'Куда')}
                </Text>
                <SegmentedControl
                    data={[
                        { value: 'prepend', label: tr('At the start', 'В начало') },
                        { value: 'append', label: tr('At the end', 'В конец') },
                        { value: 'replace', label: tr('Replace', 'Заменить') }
                    ]}
                    fullWidth
                    onChange={(mode) => setMode(mode as TWaveScenarioName['mode'])}
                    size="xs"
                    value={value.mode}
                />
            </Stack>
            <TextInput
                description={
                    value.mode === 'replace'
                        ? tr(
                              'Goes instead of the whole server name.',
                              'Встанет вместо всего названия сервера.'
                          )
                        : tr(
                              'Goes next to the name, the name itself does not change.',
                              'Встанет рядом с названием, само название не меняется.'
                          )
                }
                label={value.mode === 'replace' ? tr('New name', 'Новое имя') : tr('Text', 'Текст')}
                maxLength={60}
                onChange={(event) => onChange({ ...value, text: event.currentTarget.value })}
                size="xs"
                value={value.text}
            />
            {value.mode === 'replace' && (
                <Switch
                    checked={value.keepFlag}
                    description={tr(
                        'Otherwise all nodes get the same name — users will not tell the servers apart.',
                        'Иначе у всех нод будет одно и то же имя — пользователь не поймёт, где какой сервер.'
                    )}
                    label={tr(
                        'Keep the country flag at the start',
                        'Оставить флаг страны в начале'
                    )}
                    onChange={(event) =>
                        onChange({ ...value, keepFlag: event.currentTarget.checked })
                    }
                    size="sm"
                />
            )}
            {/* Пример переносится, а не обрезается: новое имя должно читаться целиком */}
            <Text c="gray.3" fz={12.5} lh={1.45}>
                <Text c="dimmed" component="span" fz={12.5}>
                    {tr('Example', 'Пример')}:{' '}
                </Text>
                {sample} →{' '}
                <Text c="white" component="span" fw={600} fz={12.5}>
                    {renamed(sample, value)}
                </Text>
            </Text>
        </Stack>
    )
}

/** Шаг «По ключу» не сработает без DPI Checker и пользователя для ключей — где это поправить. */
export function DpiReadiness({ dpi }: { dpi: { connected: boolean; keyUser: boolean } }) {
    if (dpi.connected && dpi.keyUser) return null
    return (
        <Alert color="yellow" p="xs" variant="light">
            <Text fz={12.5} lh={1.45}>
                {dpi.connected
                    ? tr(
                          'The user for keys is not set — the key comes from their subscription. ',
                          'Не указан пользователь для ключей — ключ берётся из его подписки. '
                      )
                    : tr(
                          'DPI Checker is not connected — the step will be skipped. ',
                          'DPI Checker не подключён — шаг пропустится. '
                      )}
                <Anchor component={Link} fz={12.5} to={ROUTES.DASHBOARD.INTEGRATIONS.DPI}>
                    {dpi.connected ? tr('Set it', 'Указать') : tr('Connect', 'Подключить')}
                </Anchor>
            </Text>
        </Alert>
    )
}

/** Настройки одного шага — свои у каждого действия; общие для всей таблицы. */
export function StepSettings({
    dpi,
    onChange,
    sample,
    settings,
    step
}: {
    dpi: { connected: boolean; keyUser: boolean }
    onChange: (next: TWaveScenarioSettings) => void
    /** Имя хоста для примера под настройками имени. */
    sample: string
    settings: TWaveScenarioSettings
    step: TWaveScenarioStep
}) {
    if (step === 'dpi')
        return (
            <Stack gap="xs">
                <DpiReadiness dpi={dpi} />
                <SimpleGrid cols={2} spacing="xs">
                    <NumberInput
                        allowDecimal={false}
                        label={tr('Not more often than once in', 'Не чаще, чем раз в')}
                        max={24}
                        min={1}
                        onChange={(value) =>
                            onChange({
                                ...settings,
                                dpi: { ...settings.dpi, everyHours: Number(value) || 1 }
                            })
                        }
                        rightSection={
                            <Text c="dimmed" fz={12.5} pr={8}>
                                {tr('h', 'ч')}
                            </Text>
                        }
                        size="xs"
                        value={settings.dpi.everyHours}
                    />
                    <NumberInput
                        decimalScale={2}
                        label={tr('Not more per day than', 'Не дороже в сутки')}
                        max={100}
                        min={0.05}
                        onChange={(value) =>
                            onChange({
                                ...settings,
                                dpi: { ...settings.dpi, dailyUsd: Number(value) || 0.05 }
                            })
                        }
                        prefix="$"
                        size="xs"
                        step={0.5}
                        value={settings.dpi.dailyUsd}
                    />
                </SimpleGrid>
                <Switch
                    checked={settings.dpi.gate}
                    description={tr(
                        'The other steps wait 2–5 minutes.',
                        'Остальные шаги подождут 2–5 минут.'
                    )}
                    label={tr(
                        'Wait for the result: the VPN works — skip the rest',
                        'Дождаться итога: VPN работает — остальное не делать'
                    )}
                    onChange={(event) =>
                        onChange({
                            ...settings,
                            dpi: { ...settings.dpi, gate: event.currentTarget.checked }
                        })
                    }
                    size="sm"
                />
            </Stack>
        )
    if (step === 'reserve')
        return (
            <Group align="flex-end" gap="sm" grow>
                <NumberInput
                    allowDecimal={false}
                    label={tr('Not more often than once in', 'Не чаще, чем раз в')}
                    max={168}
                    min={1}
                    onChange={(value) =>
                        onChange({
                            ...settings,
                            reserve: { ...settings.reserve, everyHours: Number(value) || 1 }
                        })
                    }
                    rightSection={
                        <Text c="dimmed" fz={12.5} pr={8}>
                            {tr('h', 'ч')}
                        </Text>
                    }
                    size="xs"
                    value={settings.reserve.everyHours}
                />
                <Switch
                    checked={settings.reserve.dns}
                    label={tr('Change DNS and bridges', 'Менять DNS и мосты')}
                    onChange={(event) =>
                        onChange({
                            ...settings,
                            reserve: { ...settings.reserve, dns: event.currentTarget.checked }
                        })
                    }
                    pb={6}
                    size="sm"
                />
            </Group>
        )
    if (step === 'rename')
        return (
            <RenameSettings
                onChange={(name) => onChange({ ...settings, name })}
                sample={sample}
                value={settings.name}
            />
        )
    return (
        <Text c="dimmed" fz={12.5}>
            {tr(
                'Only the hosts of this node are disabled. A host shared with another node is not touched.',
                'Отключаются только хосты этой ноды. Хост, общий с другой нодой, не трогаем.'
            )}
        </Text>
    )
}
