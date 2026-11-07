import { Button, Card, Group, Select, Skeleton, Stack, Switch, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { ScenarioMatrix } from '@widgets/wave-scenarios/scenario-matrix'
import { ScenarioNodeModal } from '@widgets/wave-scenarios/scenario-node-editor'
import { NodeFlagName, RunList, RunsDrawer } from '@widgets/wave-scenarios/scenario-runs'
import {
    flagEmoji,
    lowerFirst,
    modeText,
    renamed,
    stepMeta,
    triggerTitle
} from '@widgets/wave-scenarios/scenario.texts'
import { useState } from 'react'
import { TbPlus, TbRoute2 } from 'react-icons/tb'

import {
    TWaveScenarioOverview,
    TWaveScenarioRow,
    TWaveScenarioSettings,
    WAVE_SCENARIO_TRIGGERS,
    waveScenarios
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { useGetWaveScenarios } from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { useIsMobile } from '@shared/hooks'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Сценарии» (вариант В «Таблица реакций»): что панель делает сама, когда с нодой беда. Одна таблица
 * «событие → что сделать» для всех нод, свои правила отдельных нод, последние срабатывания.
 */

/** Что делает строка — словами, для списка своих правил. */
const rowText = (row: TWaveScenarioRow) => {
    const on = stepMeta()
        .filter((step) => row.steps[step.value])
        .map((step) => lowerFirst(step.short))
    const hold = row.hold ? ` · ${tr('wait', 'ждать')} ${row.hold} ${tr('min', 'мин')}` : ''
    return on.length ? `${on.join(', ')}${hold}` : tr('do nothing', 'ничего не делать')
}

const SAMPLE = () => tr('🇩🇪 Germany', '🇩🇪 Германия')

function CommonTable({ data }: { data: TWaveScenarioOverview }) {
    const [form, setForm] = useState<TWaveScenarioSettings>(data.settings)
    const [busy, setBusy] = useState(false)
    const dirty = JSON.stringify(form) !== JSON.stringify(data.settings)

    const save = async () => {
        setBusy(true)
        try {
            await waveScenarios.save(form)
            notifications.show({
                color: 'teal',
                title: tr('Scenarios', 'Сценарии'),
                message: tr('Saved — works right away', 'Сохранено — работает сразу')
            })
        } catch (error) {
            notifications.show({
                color: 'red',
                title: tr('Scenarios', 'Сценарии'),
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setBusy(false)
        }
    }

    return (
        <Card p="md">
            <Stack gap="md">
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('For all nodes', 'Для всех нод')}
                    </Text>
                    <Text c="dimmed" fz="sm">
                        {tr(
                            'Mark what to do for each event. From left to right: first checks, then actions.',
                            'Отметьте, что делать при каждом событии. Слева направо: сначала проверки, потом действия.'
                        )}
                    </Text>
                </Stack>
                <ScenarioMatrix
                    context={{
                        dpi: data.dpi,
                        onSettings: setForm,
                        sample: SAMPLE(),
                        settings: form
                    }}
                    matrix={form.rows}
                    onChange={(trigger, next) =>
                        next &&
                        setForm((value) => ({ ...value, rows: { ...value.rows, [trigger]: next } }))
                    }
                />
                <Group align="flex-start" gap="xl">
                    <Switch
                        checked={form.restore}
                        description={tr(
                            'Hosts are enabled, names come back. The reserve IP stays.',
                            'Хосты включатся, имена вернутся прежние. Резервный IP остаётся.'
                        )}
                        label={tr(
                            'When the event is over — restore everything',
                            'Когда событие закончится — вернуть как было'
                        )}
                        maw={360}
                        onChange={(event) => {
                            const restore = event.currentTarget.checked
                            setForm((value) => ({ ...value, restore }))
                        }}
                    />
                    <Switch
                        checked={form.skipWave}
                        description={tr(
                            'Nodes of one provider or country fell together — most likely the provider fails.',
                            'Разом упали ноды одного провайдера или страны — скорее всего, сбой у провайдера.'
                        )}
                        label={tr('Do not touch hosts in a wave', 'Не трогать хосты при волне')}
                        maw={360}
                        onChange={(event) => {
                            const skipWave = event.currentTarget.checked
                            setForm((value) => ({ ...value, skipWave }))
                        }}
                    />
                    <Switch
                        checked={form.brake}
                        description={tr(
                            'The other nodes get only a message: maybe the trouble is with the panel itself.',
                            'Остальным нодам — только сообщение: вдруг беда у самой панели.'
                        )}
                        label={tr(
                            'Disable hosts at no more than 2 nodes at once',
                            'Отключать хосты не больше чем у 2 нод разом'
                        )}
                        maw={360}
                        onChange={(event) => {
                            const brake = event.currentTarget.checked
                            setForm((value) => ({ ...value, brake }))
                        }}
                    />
                </Group>
                {dirty && (
                    <Group gap="sm" justify="flex-end">
                        <Text c="dimmed" fz={12.5} mr="auto">
                            {tr('There are unsaved changes', 'Есть несохранённые изменения')}
                        </Text>
                        <Button
                            color="gray"
                            disabled={busy}
                            onClick={() => setForm(data.settings)}
                            variant="subtle"
                        >
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="cyan"
                            loading={busy}
                            onClick={() => void save()}
                            variant="soft"
                        >
                            {tr('Save', 'Сохранить')}
                        </Button>
                    </Group>
                )}
            </Stack>
        </Card>
    )
}

function OwnRules({ data }: { data: TWaveScenarioOverview }) {
    const isMobile = useIsMobile()
    const [editing, setEditing] = useState<null | TWaveScenarioOverview['nodes'][number]>(null)
    const withRules = data.nodes.filter((node) => node.rules)
    const free = data.nodes.filter((node) => !node.rules)
    return (
        <Card p="md">
            <Stack gap="sm">
                <Group gap="sm" justify="space-between">
                    <Stack gap={0}>
                        <Text c="white" fw={700}>
                            {tr('Own rules for nodes', 'Свои правила для нод')} · {withRules.length}
                        </Text>
                        <Text c="dimmed" fz="sm">
                            {tr(
                                'Where it must differ from all. The other rows of the node — like all.',
                                'Где нужно иначе, чем у всех. Остальные строки у ноды — как у всех.'
                            )}
                        </Text>
                    </Stack>
                    <Select
                        data={free.map((node) => ({ value: node.uuid, label: node.name }))}
                        leftSection={<TbPlus size={15} />}
                        nothingFoundMessage={tr(
                            'All nodes have own rules',
                            'У всех нод свои правила'
                        )}
                        onChange={(value) =>
                            setEditing(free.find((node) => node.uuid === value) ?? null)
                        }
                        placeholder={tr('Add a node', 'Добавить ноду')}
                        searchable
                        value={null}
                        w={isMobile ? '100%' : 220}
                    />
                </Group>
                {!withRules.length && (
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'No node has its own rules — the common table works everywhere.',
                            'Своих правил нет ни у одной ноды — везде работает общая таблица.'
                        )}
                    </Text>
                )}
                {withRules.map((node) => (
                    <Card key={node.uuid} p="sm" withBorder>
                        <Group gap="md" justify="space-between" wrap="nowrap">
                            <Stack gap={4} miw={0}>
                                <NodeFlagName countryCode={node.countryCode} name={node.name} />
                                {WAVE_SCENARIO_TRIGGERS.filter(
                                    (trigger) => node.rules?.rows[trigger]
                                ).map((trigger) => (
                                    <Text c="dimmed" fz={12.5} key={trigger}>
                                        {triggerTitle(trigger)}:{' '}
                                        <Text c="gray.3" component="span" fz={12.5}>
                                            {rowText(node.rules?.rows[trigger] as TWaveScenarioRow)}
                                        </Text>
                                        {` · ${tr('for all', 'у всех')} — ${rowText(data.settings.rows[trigger])}`}
                                    </Text>
                                ))}
                                {node.rules?.name && (
                                    <Text c="dimmed" fz={12.5}>
                                        {tr('Host name', 'Имя хоста')}:{' '}
                                        <Text c="gray.3" component="span" fz={12.5}>
                                            «
                                            {renamed(
                                                `${flagEmoji(node.countryCode)} ${node.name}`.trim(),
                                                node.rules.name
                                            )}
                                            »
                                        </Text>
                                        {` · ${tr('for all', 'у всех')} — ${modeText(data.settings.name.mode)}`}
                                    </Text>
                                )}
                            </Stack>
                            <Button
                                color="gray"
                                onClick={() => setEditing(node)}
                                size="xs"
                                style={{ flexShrink: 0 }}
                                variant="light"
                            >
                                {tr('Change', 'Изменить')}
                            </Button>
                        </Group>
                    </Card>
                ))}
            </Stack>
            <ScenarioNodeModal node={editing} onClose={() => setEditing(null)} overview={data} />
        </Card>
    )
}

function Recent({ data }: { data: TWaveScenarioOverview }) {
    const [journal, setJournal] = useState(false)
    return (
        <Card p="md">
            <Group gap="sm" justify="space-between" mb="xs">
                <Text c="white" fw={700}>
                    {tr('Recent runs', 'Последние срабатывания')}
                </Text>
                {data.runs.total > 0 && (
                    <Button
                        color="gray"
                        onClick={() => setJournal(true)}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('Whole log', 'Весь журнал')} · {data.runs.total}
                    </Button>
                )}
            </Group>
            <RunList
                empty={tr(
                    'Has not worked yet. When a marked event happens, what the panel did will be here.',
                    'Пока не срабатывал. Когда случится отмеченное событие, здесь будет, что сделала панель.'
                )}
                runs={data.runs.items}
            />
            <RunsDrawer onClose={() => setJournal(false)} opened={journal} />
        </Card>
    )
}

export function WaveScenariosPage() {
    const { data } = useGetWaveScenarios()
    return (
        <Page title={tr('Scenarios', 'Сценарии')}>
            <Stack gap="md">
                <PageHeaderShared
                    description={tr(
                        'What the panel does by itself when a node is in trouble',
                        'Что панель делает сама, когда с нодой беда'
                    )}
                    icon={<TbRoute2 size={24} />}
                    title={tr('Scenarios', 'Сценарии')}
                />
                {!data ? (
                    <Stack gap="md">
                        <Skeleton h={420} radius="md" />
                        <Skeleton h={120} radius="md" />
                    </Stack>
                ) : (
                    <>
                        {/* Ключ — сохранённые настройки: после сохранения форма начинается с них */}
                        <CommonTable data={data} key={JSON.stringify(data.settings)} />
                        <OwnRules data={data} />
                        <Recent data={data} />
                    </>
                )}
            </Stack>
        </Page>
    )
}
