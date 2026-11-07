import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Group,
    Modal,
    SegmentedControl,
    Skeleton,
    Stack,
    Text
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'

import {
    TWaveScenarioName,
    TWaveScenarioNode,
    TWaveScenarioOverview,
    TWaveScenarioRules,
    TWaveScenarioTrigger,
    useGetWaveScenarioNode,
    useGetWaveScenarios,
    WAVE_SCENARIO_TRIGGERS,
    waveScenarios
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { ScenarioMatrix, TScenarioMatrix } from './scenario-matrix'
import { RunList, RunsDrawer, NodeFlagName } from './scenario-runs'
import { RenameSettings } from './scenario-steps'
import { flagEmoji, renamed, triggerTitle } from './scenario.texts'

/**
 * Wave: свои правила ноды — строки «Как у всех | Своё», своё имя хоста, её хосты и новые имена (общий с другой
 * нодой не трогаем). Одно и то же в окне «Свои правила» страницы «Сценарии» и во вкладке «Сценарии» окна ноды.
 */

type TOwnRows = TWaveScenarioRules['rows']

/** Во вкладке окна ноды закрывать нечего — страж ничего не делает. */
const NO_GUARD: IGuard = { ask: () => undefined, onBusy: () => undefined, onDirty: () => undefined }

const DEFAULT_OWN_NAME = (): TWaveScenarioName => ({
    mode: 'replace',
    text: tr('Temporarily unavailable', 'Временно не работает'),
    keepFlag: true
})

/** Хосты ноды и их новые имена; общий с другой нодой — «не трогаем». */
function NodeHosts({
    hosts,
    name
}: {
    hosts: TWaveScenarioNode['hosts']
    name: TWaveScenarioName
}) {
    if (!hosts.own.length && !hosts.shared.length)
        return (
            <Text c="dimmed" fz={12.5}>
                {tr(
                    'No host leads to this node — the steps with hosts are skipped.',
                    'Ни один хост не ведёт на эту ноду — шаги с хостами пропустятся.'
                )}
            </Text>
        )
    return (
        <Stack gap={4}>
            {hosts.own.map((host) => {
                // Имя сейчас держит сценарий — пример от прежнего имени.
                const base = host.original ?? host.name
                const now = [
                    host.original
                        ? `${tr('now', 'сейчас')} «${host.name}» — ${tr('by a scenario', 'сценарием')}`
                        : null,
                    host.disabled
                        ? host.heldDisabled
                            ? tr('disabled by a scenario now', 'сейчас отключён сценарием')
                            : tr('disabled now', 'сейчас отключён')
                        : null
                ].filter(Boolean)
                return (
                    <Text c="gray.3" fz={12.5} key={host.uuid} lh={1.45}>
                        {base} →{' '}
                        <Text c="white" component="span" fz={12.5}>
                            {renamed(base, name)}
                        </Text>
                        {now.length > 0 && (
                            <Text c="dimmed" component="span" fz={12}>
                                {' '}
                                · {now.join(' · ')}
                            </Text>
                        )}
                    </Text>
                )
            })}
            {hosts.shared.map((host) => (
                <Group gap="xs" justify="space-between" key={host.uuid} wrap="nowrap">
                    <Text c="dimmed" fz={12.5} lh={1.45}>
                        {host.name} — {tr('shared with', 'общий с')} {host.nodes.join(', ')}
                    </Text>
                    <Badge
                        color="gray"
                        radius="sm"
                        size="xs"
                        style={{ flexShrink: 0 }}
                        variant="light"
                    >
                        {tr('not touched', 'не трогаем')}
                    </Badge>
                </Group>
            ))}
        </Stack>
    )
}

/** Чего не хватает ноде для отмеченных шагов — сразу, а не в журнале потом. */
function NodeNotes({ matrix, node }: { matrix: TScenarioMatrix; node: TWaveScenarioNode }) {
    const rows = WAVE_SCENARIO_TRIGGERS.map((trigger) => matrix[trigger])
    const reserve = rows.some((row) => row.steps.reserve)
    const hostsStep = rows.some((row) => row.steps.disable || row.steps.rename)
    const notes = [
        reserve && !node.addressIsIp
            ? tr(
                  'The node address is a domain — the «Reserve IP» step is skipped: its IP is changed in DNS.',
                  'Адрес ноды — домен: шаг «Резервный IP» пропустится, его IP меняют в DNS.'
              )
            : null,
        reserve && node.addressIsIp && !node.reserves
            ? tr(
                  'The node has no reserve IPs — the «Reserve IP» step is skipped. Add them in the «Reserve IPs» tab.',
                  'У ноды нет резервных IP — шаг «Резервный IP» пропустится. Добавьте их во вкладке «Резервные IP».'
              )
            : null,
        hostsStep && !node.hosts.own.length
            ? tr(
                  'The node has no hosts of its own — the steps with hosts are skipped.',
                  'Своих хостов у ноды нет — шаги с хостами пропустятся.'
              )
            : null
    ].filter(Boolean)
    if (!notes.length) return null
    return (
        <Alert color="yellow" p="xs" variant="light">
            <Stack gap={4}>
                {notes.map((note) => (
                    <Text fz={12.5} key={note} lh={1.45}>
                        {note}
                    </Text>
                ))}
            </Stack>
        </Alert>
    )
}

function Editor({
    guard,
    node,
    onCancel,
    onDone,
    overview,
    tab
}: {
    guard?: IGuard
    node: TWaveScenarioNode
    onCancel?: () => void
    onDone?: () => void
    overview: TWaveScenarioOverview
    /** Вкладка окна ноды: кнопки внизу — только когда есть правки. */
    tab?: boolean
}) {
    const [own, setOwn] = useState<TOwnRows>(node.rules?.rows ?? {})
    const [name, setName] = useState<null | TWaveScenarioName>(node.rules?.name ?? null)
    const [busy, setBusy] = useState(false)
    const [journal, setJournal] = useState(false)
    const initial = JSON.stringify({ rows: node.rules?.rows ?? {}, name: node.rules?.name ?? null })
    const dirty = JSON.stringify({ rows: own, name }) !== initial
    useReportGuard(guard ?? NO_GUARD, dirty, busy)

    const base = overview.settings.rows
    const matrix = { ...base, ...own } as TScenarioMatrix
    const inherit = Object.fromEntries(
        WAVE_SCENARIO_TRIGGERS.map((trigger) => [trigger, !own[trigger]])
    ) as Record<TWaveScenarioTrigger, boolean>
    const first = node.hosts.own[0]
    const sample = first
        ? (first.original ?? first.name)
        : `${flagEmoji(node.countryCode)} ${node.name}`.trim()
    const ownRows = WAVE_SCENARIO_TRIGGERS.filter((trigger) => own[trigger])

    const save = async () => {
        setBusy(true)
        try {
            await waveScenarios.saveNode(node.uuid, { rows: own, name })
            notifications.show({
                color: 'teal',
                title: node.name,
                message: tr('Node rules are saved', 'Правила ноды сохранены')
            })
            onDone?.()
        } catch (error) {
            notifications.show({
                color: 'red',
                title: node.name,
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            <Text c="dimmed" fz="sm">
                {tr(
                    'A «Like all» row takes the common rules and changes with them. «Own» — only for this node.',
                    'Строка «Как у всех» берёт общие правила и меняется вместе с ними. «Своё» — только для этой ноды.'
                )}
            </Text>
            <ScenarioMatrix
                base={base}
                compact={tab}
                context={{ dpi: overview.dpi, sample, settings: overview.settings }}
                inherit={inherit}
                matrix={matrix}
                onChange={(trigger, next) =>
                    setOwn((value) => {
                        const copy = { ...value }
                        if (next) copy[trigger] = next
                        else delete copy[trigger]
                        return copy
                    })
                }
            />
            <NodeNotes matrix={matrix} node={node} />
            <Card p="sm" withBorder>
                <Stack gap="sm">
                    <Group gap="sm" justify="space-between">
                        <Stack gap={0} miw={0}>
                            <Text c="white" fw={600} fz="sm">
                                {tr('Host name of this node', 'Имя хоста у этой ноды')}
                            </Text>
                            <Text c="dimmed" fz={12.5}>
                                {tr(
                                    'When the «Host name» step works. «Like all» — the common setting of the table.',
                                    'Когда сработает шаг «Имя хоста». «Как у всех» — общая настройка из таблицы.'
                                )}
                            </Text>
                        </Stack>
                        <SegmentedControl
                            data={[
                                { value: 'base', label: tr('Like all', 'Как у всех') },
                                { value: 'own', label: tr('Own', 'Своё') }
                            ]}
                            onChange={(value) =>
                                setName(value === 'base' ? null : DEFAULT_OWN_NAME())
                            }
                            size="xs"
                            value={name ? 'own' : 'base'}
                        />
                    </Group>
                    {name && (
                        <Box maw={560}>
                            <RenameSettings onChange={setName} sample={sample} value={name} />
                        </Box>
                    )}
                    <NodeHosts hosts={node.hosts} name={name ?? overview.settings.name} />
                </Stack>
            </Card>
            {tab && (
                <Card p="sm" withBorder>
                    <Group gap="sm" justify="space-between" mb="xs">
                        <Text c="white" fw={600} fz="sm">
                            {tr('Recent runs on this node', 'Последние срабатывания на этой ноде')}
                        </Text>
                        {node.runs.total > node.runs.items.length && (
                            <Button
                                color="gray"
                                onClick={() => setJournal(true)}
                                size="xs"
                                variant="subtle"
                            >
                                {tr('Whole log', 'Весь журнал')} · {node.runs.total}
                            </Button>
                        )}
                    </Group>
                    <RunList runs={node.runs.items} withNode={false} />
                    <RunsDrawer
                        node={{ uuid: node.uuid, name: node.name }}
                        onClose={() => setJournal(false)}
                        opened={journal}
                    />
                </Card>
            )}
            {(!tab || dirty) && (
                <Group gap="sm" justify="flex-end">
                    {dirty && (
                        <Text c="dimmed" fz={12.5} mr="auto">
                            {ownRows.length
                                ? `${tr('Own rows', 'Свои строки')}: ${ownRows.map(triggerTitle).join(', ')}`
                                : tr('All rows like all', 'Все строки — как у всех')}
                        </Text>
                    )}
                    <Button
                        color="gray"
                        disabled={busy}
                        onClick={() => {
                            if (tab) {
                                setOwn(node.rules?.rows ?? {})
                                setName(node.rules?.name ?? null)
                            } else onCancel?.()
                        }}
                        variant="subtle"
                    >
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button
                        color="cyan"
                        disabled={!dirty}
                        loading={busy}
                        onClick={() => void save()}
                        variant="soft"
                    >
                        {tr('Save', 'Сохранить')}
                    </Button>
                </Group>
            )}
        </Stack>
    )
}

/** Вкладка «Сценарии» окна ноды. */
export function ScenarioNodeTab({ nodeUuid }: { nodeUuid: string }) {
    const { data: overview } = useGetWaveScenarios()
    const { data: node } = useGetWaveScenarioNode(nodeUuid)
    if (!overview || !node)
        return (
            <Stack gap="sm">
                <Skeleton h={18} radius="sm" w="60%" />
                <Skeleton h={260} radius="md" />
            </Stack>
        )
    // Ключ — правила с сервера: после сохранения форма начинается с сохранённого.
    return <Editor key={JSON.stringify(node.rules)} node={node} overview={overview} tab />
}

/** Окно «Свои правила» на странице «Сценарии». Закрывается кликом мимо; есть правки — спросит. */
export function ScenarioNodeModal({
    node,
    onClose,
    overview
}: {
    node: null | { countryCode: string; name: string; uuid: string }
    onClose: () => void
    overview: TWaveScenarioOverview
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)
    const { data } = useGetWaveScenarioNode(node?.uuid ?? null)
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={!!node}
            size={1180}
            title={
                node && (
                    <Group gap={8} wrap="nowrap">
                        <Text c="white" fw={700}>
                            {tr('Own rules', 'Свои правила')}:
                        </Text>
                        <NodeFlagName countryCode={node.countryCode} name={node.name} />
                    </Group>
                )
            }
        >
            {node && !data && <Skeleton h={300} radius="md" />}
            {node && data && (
                <Editor
                    guard={guard}
                    node={data}
                    onCancel={guard.close}
                    onDone={onClose}
                    overview={overview}
                />
            )}
        </Modal>
    )
}
