import {
    Anchor,
    Badge,
    Box,
    Button,
    Card,
    Group,
    SegmentedControl,
    Stack,
    Text,
    ThemeIcon
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { timeLabel } from '@widgets/wave-events/wave-events.texts'
import { BsCheckerIcon, DpiCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import { CheckDetails, WaveNodeCheckModal } from '@widgets/wave-node-modal/wave-node-check.modal'
import {
    lowerFirst,
    outcomeView,
    runStepText,
    stepMeta,
    triggerTitle
} from '@widgets/wave-scenarios/scenario.texts'
import { ReactNode, useState } from 'react'
import { IconType } from 'react-icons'
import {
    TbAlertTriangle,
    TbArrowBackUp,
    TbCircleCheck,
    TbCircleX,
    TbExternalLink,
    TbHourglass,
    TbInfoCircle,
    TbListCheck,
    TbRadar,
    TbRefresh,
    TbRoute2,
    TbUsers
} from 'react-icons/tb'
import { Link, useNavigate } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import { useGetWaveIntegrations } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { waveNodeReserve } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import {
    TWaveScenarioRun,
    useGetWaveScenarios,
    waveScenarios
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'

import { IEventRow, recoveryOf, TEventDetail, TEventTone } from './wave-event-recovery'

/**
 * Wave: блоки страницы события — подход 1 «как в nodeservice»: «Восстановление», «Что сделал сценарий», итог Check-Host
 * таблицами, «Проверить снаружи» (DPI и BS — по ситуации, с меткой «для этой ноды»).
 */

const TONE_ICON: Record<TEventTone, IconType> = {
    bad: TbCircleX,
    good: TbCircleCheck,
    info: TbInfoCircle,
    wait: TbHourglass,
    warn: TbAlertTriangle
}

const TONE_COLOR: Record<TEventTone, string> = {
    bad: 'red',
    good: 'teal',
    info: 'gray',
    wait: 'cyan',
    warn: 'yellow'
}

const RUN_TONE: Record<TWaveScenarioRun['steps'][number]['tone'], TEventTone> = {
    bad: 'bad',
    info: 'info',
    ok: 'good',
    wait: 'wait',
    warn: 'warn'
}

const LINE = '1px solid rgb(255 255 255 / 6%)'

/** Значок итога строки: цвет — готово, ждём, внимание, плохо, сведения. */
function ToneChip({ tone }: { tone: TEventTone }) {
    const Icon = TONE_ICON[tone]
    return (
        <ThemeIcon color={TONE_COLOR[tone]} radius="md" size={24} variant="light">
            <Icon size={13} />
        </ThemeIcon>
    )
}

/** Блок страницы: шапка (значок, название, метка, справа — счёт или подпись), тело и полоса снизу. */
function Block({
    badge,
    children,
    footer,
    Icon,
    right,
    title
}: {
    badge?: ReactNode
    children: ReactNode
    footer?: ReactNode
    Icon: IconType
    right?: ReactNode
    title: string
}) {
    const isMobile = useIsMobile()
    return (
        <Card p={0}>
            {/* На телефоне правая часть уходит на свою строку, а не сжимает название и метку */}
            <Group
                gap={10}
                px="md"
                py={12}
                style={{ borderBottom: LINE, rowGap: 8 }}
                wrap={isMobile ? 'wrap' : 'nowrap'}
            >
                <Icon color="var(--mantine-color-dimmed)" size={17} style={{ flexShrink: 0 }} />
                <Text c="white" fw={600} fz={14.5}>
                    {title}
                </Text>
                {badge}
                {right && (
                    <Box ml="auto" style={{ flexShrink: 0 }}>
                        {right}
                    </Box>
                )}
            </Group>
            {children}
            {footer && (
                <Box
                    px="md"
                    py={11}
                    style={{ borderTop: LINE, background: 'rgb(255 255 255 / 2%)' }}
                >
                    {footer}
                </Box>
            )}
        </Card>
    )
}

/** Строка шага: значок итога, название, значение, время и ссылка справа; на телефоне — в две строки. */
function StepRow({ row, withTime }: { row: IEventRow; withTime?: boolean }) {
    const isMobile = useIsMobile()
    const action = row.href ? (
        <Anchor fz={12.5} href={row.href} rel="noreferrer" target="_blank">
            <Group gap={4} wrap="nowrap">
                {row.linkLabel ?? tr('Report', 'Отчёт')}
                <TbExternalLink size={13} />
            </Group>
        </Anchor>
    ) : row.link ? (
        <Anchor component={Link} fz={12.5} to={row.link.to}>
            <Group gap={4} wrap="nowrap">
                {row.link.label}
                <TbExternalLink size={13} />
            </Group>
        </Anchor>
    ) : null
    return (
        <Box
            px="md"
            py={10}
            style={{
                borderTop: LINE,
                display: 'grid',
                gap: isMobile ? '4px 12px' : 12,
                alignItems: 'center',
                // Со временем — столбцы постоянной ширины, чтобы время и ссылки стояли ровно друг под другом.
                gridTemplateColumns: isMobile
                    ? '26px minmax(0, 1fr)'
                    : withTime
                      ? '26px minmax(0, 190px) minmax(0, 1fr) 44px 150px'
                      : '26px minmax(0, 190px) minmax(0, 1fr) auto'
            }}
        >
            <ToneChip tone={row.tone} />
            <Text c="white" fw={600} fz={13}>
                {row.label}
                {withTime && isMobile && row.at && (
                    <Text c="dimmed" component="span" ff="monospace" fw={400} fz={12}>
                        {' '}
                        · {timeLabel(row.at, false)}
                    </Text>
                )}
            </Text>
            <Text c="gray.3" fz={13} lh={1.4} style={isMobile ? { gridColumn: 2 } : undefined}>
                {row.value}
            </Text>
            {withTime && !isMobile && (
                <Text c="dimmed" ff="monospace" fz={12}>
                    {row.at ? timeLabel(row.at, false) : ''}
                </Text>
            )}
            {isMobile ? (
                action && <Box style={{ gridColumn: 2 }}>{action}</Box>
            ) : (
                <Box style={{ justifySelf: 'end' }}>{action}</Box>
            )}
        </Box>
    )
}

/** «Восстановление» — как в nodeservice: шаги с отметками, сверху «N из M», снизу — когда событие закроется. */
export function RecoveryBlock({ data }: { data: TEventDetail }) {
    const recovery = recoveryOf(data)
    if (!recovery) return null
    const rows = recovery.rows
    const done = rows.filter((row) => row.tone === 'good').length
    const state = rows.every((row) => row.tone === 'good')
        ? { color: 'teal', label: tr('Done', 'Готово') }
        : rows.some((row) => row.tone === 'warn')
          ? { color: 'yellow', label: tr('Needs your action', 'Нужно ваше действие') }
          : { color: 'cyan', label: tr('In progress', 'Идёт') }
    return (
        <Block
            badge={
                <Badge color={state.color} radius="sm" size="sm" variant="light">
                    {state.label}
                </Badge>
            }
            footer={
                <Text c="dimmed" fz={12.5}>
                    {recovery.footer}
                </Text>
            }
            Icon={TbListCheck}
            right={
                <Text c="dimmed" fz={12.5}>
                    {done} {tr('of', 'из')} {rows.length}
                </Text>
            }
            title={tr('Recovery', 'Восстановление')}
        >
            {rows.map((row, index) => (
                <Box key={row.key} style={index === 0 ? { marginTop: -1 } : undefined}>
                    <StepRow row={row} />
                </Box>
            ))}
        </Block>
    )
}

/** Правило словами: «Похоже на блокировку → проверить по ключу, резервный IP · свои правила ноды». */
const ruleText = (run: Pick<TWaveScenarioRun, 'rule' | 'trigger'>) => {
    const steps = stepMeta()
        .filter((step) => run.rule.steps[step.value])
        .map((step) => lowerFirst(step.short))
    return `${triggerTitle(run.trigger)} → ${steps.length ? steps.join(', ') : tr('nothing', 'ничего')}${
        run.trigger === 'node_down' && run.rule.guard
            ? `, ${tr('with the Check-Host guard', 'с защитой Check-Host')}`
            : ''
    }${run.rule.own ? ` · ${tr('own node rules', 'свои правила ноды')}` : ''}`
}

/** Метка попытки на странице события: что сейчас с ней и с хостами. */
function runState(run: TWaveScenarioRun) {
    if (run.status === 'waiting' && run.stage === 'guard')
        return {
            color: 'gray',
            label: `${tr('Starts at', 'Начнётся в')} ${timeLabel(run.dueAt, false)}`
        }
    if (run.status !== 'done') return { color: 'cyan', label: tr('In progress', 'Идёт') }
    if (run.restore === 'restored') return { color: 'gray', label: tr('Restored', 'Возвращено') }
    if (run.restore === 'held') {
        const disabled = run.holds?.some((hold) => hold.field === 'disabled')
        return {
            color: disabled ? 'red' : 'yellow',
            label: disabled
                ? tr('Hosts disabled', 'Хосты отключены')
                : tr('Name changed', 'Имя изменено')
        }
    }
    if (run.outcome === 'skipped')
        return { color: 'gray', label: tr('Hosts not touched', 'Хосты не тронуты') }
    return outcomeView(run)
}

function RunCard({ run, restoreOn }: { restoreOn: boolean; run: TWaveScenarioRun }) {
    const [busy, setBusy] = useState(false)
    const state = runState(run)
    const switched = run.steps.some((step) => step.step === 'reserve' && step.code === 'switched')
    const canRestore = run.restore === 'held' || run.restore === 'kept'
    const restore = async () => {
        setBusy(true)
        try {
            await waveScenarios.restore(run.uuid)
            notifications.show({
                color: 'teal',
                title: run.nodeName,
                message: tr(
                    'Restored. The scenario does not touch this node until the end of the event.',
                    'Вернули. Сценарий не тронет эту ноду до конца события.'
                )
            })
        } catch (error) {
            notifications.show({
                color: 'red',
                title: run.nodeName,
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setBusy(false)
        }
    }
    const footerText =
        run.restore === 'restored'
            ? run.restoredBy
                ? tr(
                      `Restored by hand · ${run.restoredBy} · ${timeLabel(run.restoredAt ?? run.finishedAt ?? run.createdAt, false)}`,
                      `Вернули вручную · ${run.restoredBy} · ${timeLabel(run.restoredAt ?? run.finishedAt ?? run.createdAt, false)}`
                  )
                : tr(
                      `Restored by itself at ${timeLabel(run.restoredAt ?? run.finishedAt ?? run.createdAt, false)}`,
                      `Вернулось само в ${timeLabel(run.restoredAt ?? run.finishedAt ?? run.createdAt, false)}`
                  )
            : run.restore === 'kept'
              ? tr(
                    'Automatic restore is off in the scenarios — the hosts stay as they are.',
                    'Возврат выключен в сценариях — хосты остаются как есть.'
                )
              : run.restore === 'held'
                ? restoreOn
                    ? tr(
                          'The hosts come back by themselves when the event is over.',
                          'Хосты вернутся сами, когда событие закончится.'
                      )
                    : tr(
                          'Automatic restore is off — return the hosts with the button.',
                          'Возврат выключен — верните хосты кнопкой.'
                      )
                : switched
                  ? tr(
                        'The reserve IP stays. Return the previous address in the «Reserve IPs» tab of the node window.',
                        'Резервный IP остаётся. Вернуть прежний адрес — во вкладке «Резервные IP» окна ноды.'
                    )
                  : null
    const holds = run.holds ?? []
    return (
        <Block
            badge={
                <Badge color={state.color} radius="sm" size="sm" variant="light">
                    {state.label}
                </Badge>
            }
            footer={
                footerText || canRestore ? (
                    <Group gap="sm" justify="space-between">
                        <Stack gap={2} miw={0}>
                            {footerText && (
                                <Text c="dimmed" fz={12.5}>
                                    {footerText}
                                </Text>
                            )}
                            {holds.length > 0 && (
                                <Text c="dimmed" fz={12}>
                                    {tr('Changed now', 'Сейчас изменено')}:{' '}
                                    {holds
                                        .map((hold) =>
                                            hold.field === 'disabled'
                                                ? `«${hold.hostName}» — ${tr('disabled', 'отключён')}`
                                                : `«${hold.after}»`
                                        )
                                        .join(', ')}
                                </Text>
                            )}
                        </Stack>
                        {canRestore && (
                            <Button
                                color="gray"
                                leftSection={<TbArrowBackUp size={15} />}
                                loading={busy}
                                onClick={() => void restore()}
                                size="xs"
                                variant="light"
                            >
                                {tr('Restore now', 'Вернуть сейчас')}
                            </Button>
                        )}
                    </Group>
                ) : undefined
            }
            Icon={TbRoute2}
            right={
                <Anchor component={Link} fz={12.5} to={ROUTES.DASHBOARD.MANAGEMENT.NODE_SCENARIOS}>
                    {tr('Rule', 'Правило')}
                </Anchor>
            }
            title={tr('What the scenario did', 'Что сделал сценарий')}
        >
            <Text c="dimmed" fz={12.5} px="md" py={8}>
                {ruleText(run)}
            </Text>
            {run.steps.map((step, index) => {
                const text = runStepText(step)
                return (
                    <StepRow
                        key={index}
                        row={{
                            key: String(index),
                            label: text.label,
                            value: text.detail ? `${text.text} · ${text.detail}` : text.text,
                            tone: RUN_TONE[step.tone],
                            at: step.at,
                            href: text.href,
                            linkLabel: tr('Report', 'Отчёт'),
                            link: text.link
                        }}
                        withTime
                    />
                )
            })}
            {run.steps.length === 0 && (
                <Text c="dimmed" fz={12.5} px="md" py={10} style={{ borderTop: LINE }}>
                    {tr(
                        'Waits for its time — the steps will appear here.',
                        'Ждёт своего срока — шаги появятся здесь.'
                    )}
                </Text>
            )}
        </Block>
    )
}

/** «Что сделал сценарий»: правило, шаги с итогом и временем, когда вернётся, «Вернуть сейчас». */
export function ScenarioBlock({ data }: { data: TEventDetail }) {
    const { data: overview } = useGetWaveScenarios()
    const { incident } = data
    const scenario = data.scenario
    if (!scenario || incident.kind === 'wave') return null
    const runs = scenario.runs.filter((run) => run.status !== 'cancelled')
    const restoreOn = overview?.settings.restore ?? true
    if (runs.length)
        return (
            <>
                {runs.map((run) => (
                    <RunCard key={run.uuid} restoreOn={restoreOn} run={run} />
                ))}
            </>
        )
    const rule = scenario.rule
    const configured = !!rule && Object.values(rule.steps).some(Boolean)
    const cancelled = scenario.runs.length > 0
    const message = cancelled
        ? tr(
              'The event ended before its time — the scenario did nothing.',
              'Событие закончилось раньше срока — сценарий ничего не делал.'
          )
        : configured && incident.status === 'open'
          ? tr(
                `It starts at ${timeLabel(new Date(Date.parse(incident.openedAt) + (rule?.hold ?? 0) * 60_000).toISOString(), false)} if the event is still open.`,
                `Сработает в ${timeLabel(new Date(Date.parse(incident.openedAt) + (rule?.hold ?? 0) * 60_000).toISOString(), false)}, если событие ещё будет открыто.`
            )
          : configured
            ? tr(
                  'The scenario did not work for this event.',
                  'Сценарий по этому событию не срабатывал.'
              )
            : tr(
                  'Nothing is marked for this event in the scenarios.',
                  'Для этого события в сценариях ничего не отмечено.'
              )
    return (
        <Card p="md">
            <Group gap="sm" justify="space-between">
                <Group gap="sm" miw={0} wrap="nowrap">
                    <ThemeIcon color="gray" radius="md" variant="light">
                        <TbRoute2 size={16} />
                    </ThemeIcon>
                    <Stack gap={0} miw={0}>
                        <Text c="white" fw={600} fz={14}>
                            {configured && incident.status === 'open' && !cancelled
                                ? tr('The scenario waits', 'Сценарий ждёт')
                                : tr('The scenario did not work', 'Сценарий не сработал')}
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {message}
                        </Text>
                    </Stack>
                </Group>
                <Button
                    color="gray"
                    component={Link}
                    size="xs"
                    to={ROUTES.DASHBOARD.MANAGEMENT.NODE_SCENARIOS}
                    variant="light"
                >
                    {tr('Set up', 'Настроить')}
                </Button>
            </Group>
        </Card>
    )
}

/** Check-Host на странице: сейчас и (если адрес сменился) при обнаружении, «Отчёт», «История», «Проверить снова». */
export function CheckHostBlock({ data, onChecked }: { data: TEventDetail; onChecked: () => void }) {
    const [which, setWhich] = useState<'now' | 'opened'>('now')
    const [running, setRunning] = useState(false)
    const [history, setHistory] = useState(false)
    const current = data.checks?.current ?? null
    const opened = data.checks?.opened ?? null
    const nodeUuid = data.incident.nodeUuid
    if (!nodeUuid || (!current && !opened)) return null
    const check = which === 'opened' && opened ? opened : (current ?? opened)
    if (!check) return null
    const main = check.ports[0]
    const moved = !!opened && !!current && opened.address !== current.address
    const run = async () => {
        setRunning(true)
        try {
            await waveNodeReserve.checkNow(nodeUuid)
            setWhich('now')
            onChecked()
        } catch {
            notifications.show({
                color: 'red',
                title: data.incident.nodeName ?? 'Check-Host',
                message: tr('Check-Host did not answer', 'Check-Host не ответил')
            })
        } finally {
            setRunning(false)
        }
    }
    return (
        <Block
            footer={
                <Group gap="sm" justify="space-between">
                    {main?.link ? (
                        <Anchor fz={12.5} href={main.link} rel="noreferrer" target="_blank">
                            <Group gap={4} wrap="nowrap">
                                {tr('Check-Host report', 'Отчёт Check-Host')}
                                <TbExternalLink size={13} />
                            </Group>
                        </Anchor>
                    ) : (
                        <span />
                    )}
                    <Group gap="xs">
                        <Button
                            color="gray"
                            onClick={() => setHistory(true)}
                            size="xs"
                            variant="subtle"
                        >
                            {tr('History', 'История')} · {data.checks?.history ?? 0}
                        </Button>
                        {data.incident.status === 'open' && (
                            <Button
                                color="cyan"
                                leftSection={<TbRefresh size={15} />}
                                loading={running}
                                onClick={() => void run()}
                                size="xs"
                                variant="soft"
                            >
                                {tr('Check again', 'Проверить снова')}
                            </Button>
                        )}
                    </Group>
                </Group>
            }
            Icon={TbRadar}
            right={
                opened && current ? (
                    <SegmentedControl
                        data={[
                            {
                                value: 'now',
                                label: moved
                                    ? tr('New address', 'Новый адрес')
                                    : tr('Now', 'Сейчас')
                            },
                            { value: 'opened', label: tr('When found', 'При обнаружении') }
                        ]}
                        onChange={(value) => setWhich(value === 'opened' ? 'opened' : 'now')}
                        size="xs"
                        value={which}
                    />
                ) : (
                    <Text c="dimmed" fz={12.5}>
                        {tr('free, runs by itself', 'бесплатно, запускается сам')}
                    </Text>
                )
            }
            title={`Check-Host${main ? ` · ${tr('port', 'порт')} ${main.port}` : ''}`}
        >
            <Box p="md">
                <CheckDetails check={check} />
            </Box>
            <WaveNodeCheckModal
                nodeName={data.incident.nodeName ?? '—'}
                nodeUuid={nodeUuid}
                onClose={() => setHistory(false)}
                opened={history}
            />
        </Block>
    )
}

/** Строка платной проверки: значок сервиса, к месту ли («для этой ноды»), что покажет, последняя, кнопка. */
function OutsideRow({
    children,
    forNode,
    Icon,
    last,
    onOpen,
    title
}: {
    children: ReactNode
    forNode: boolean
    Icon: typeof DpiCheckerIcon
    last?: ReactNode
    onOpen: () => void
    title: string
}) {
    const isMobile = useIsMobile()
    return (
        <Box
            px="md"
            py={12}
            style={{
                borderTop: LINE,
                display: 'grid',
                gap: 12,
                alignItems: 'center',
                gridTemplateColumns: isMobile ? '38px minmax(0, 1fr)' : '38px minmax(0, 1fr) auto'
            }}
        >
            <Box
                style={{
                    width: 38,
                    height: 38,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 10,
                    border: LINE,
                    background: 'rgb(255 255 255 / 3%)'
                }}
            >
                <Icon size={20} />
            </Box>
            <Stack gap={2} miw={0}>
                <Group gap={8}>
                    <Text c="white" fw={600} fz={13.5}>
                        {title}
                    </Text>
                    {forNode && (
                        <Badge color="teal" radius="sm" size="sm" variant="light">
                            {tr('for this node', 'для этой ноды')}
                        </Badge>
                    )}
                </Group>
                <Text c="dimmed" fz={12.5} lh={1.45}>
                    {children}
                </Text>
                {last}
            </Stack>
            <Box style={isMobile ? { gridColumn: '1 / -1' } : undefined}>
                <Button
                    color="gray"
                    fullWidth={isMobile}
                    leftSection={<TbExternalLink size={15} />}
                    onClick={onOpen}
                    variant="light"
                >
                    {tr('Open the check', 'Открыть проверку')}
                </Button>
            </Box>
        </Box>
    )
}

const LEVEL_COLOR = { good: 'teal', warn: 'yellow', bad: 'red', none: 'gray' } as const

/**
 * «Проверить снаружи» — как в nodeservice: DPI Checker и BS Checker; к месту — с меткой «для этой ноды» (у ноды с
 * отметкой БС — BS первым). Проверка откроется уже заполненной, деньги — только по «Запустить». Не к месту — почему.
 */
export function OutsideBlock({ data }: { data: TEventDetail }) {
    const navigate = useNavigate()
    const integrations = useGetWaveIntegrations()
    const { incident } = data
    const nodeUuid = incident.nodeUuid
    if (!nodeUuid || incident.kind === 'wave') return null
    const reason = (text: string, action?: ReactNode) => (
        <Card p="md">
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Group gap="sm" miw={0} wrap="nowrap">
                    <TbRadar
                        color="var(--mantine-color-dimmed)"
                        size={17}
                        style={{ flexShrink: 0 }}
                    />
                    <Text c="dimmed" fz={13} lh={1.45}>
                        {text}
                    </Text>
                </Group>
                {action}
            </Group>
        </Card>
    )
    if (
        incident.kind === 'cpu_high' ||
        incident.kind === 'mem_high' ||
        incident.kind === 'channel_high'
    )
        return reason(
            tr(
                'Outside checks are not needed: the node is online and opens, the load is the matter. You can see who loads it.',
                'Проверки снаружи не нужны: нода на связи и открывается, дело в нагрузке. Видно, кто грузит.'
            ),
            <Button
                color="gray"
                leftSection={<TbUsers size={15} />}
                onClick={() => showModal('nodes_editNodeModal', { nodeUuid, tab: 'users' })}
                size="xs"
                style={{ flexShrink: 0 }}
                variant="light"
            >
                {tr('Who uses the node', 'Кто на ноде')}
            </Button>
        )
    if (incident.kind === 'server_down') {
        const ssh = data.checks?.current?.ports[1]
        const alive = ssh ? ssh.verdict !== 'port_unreachable' && ssh.verdict !== 'unknown' : null
        return reason(
            alive === false
                ? tr(
                      'DPI and BS will not help here: the port is closed from everywhere. SSH does not respond either — check whether the server is on and paid for.',
                      'DPI и BS здесь не помогут: порт закрыт отовсюду. SSH тоже не отвечает — проверьте, включён ли сервер и оплачен ли он.'
                  )
                : tr(
                      'DPI and BS will not help here: the port is closed from everywhere. Bring the node up first — SSH responds, the server is alive.',
                      'DPI и BS здесь не помогут: порт закрыт отовсюду. Сначала поднимите ноду — SSH отвечает, сервер жив.'
                  )
        )
    }
    const connected = (provider: string) =>
        !!integrations.data?.find((item) => item.provider === provider)?.connected
    const whitelist = !!data.whitelist
    const go = (path: string) => navigate(path)
    const lastLine = (
        verdict: { level: keyof typeof LEVEL_COLOR; text: string } | undefined,
        at: string | undefined,
        to: string
    ) =>
        verdict && at ? (
            <Group gap={6} mt={4}>
                <Text c="dimmed" fz={12}>
                    {tr('Last', 'Последняя')}:
                </Text>
                <Anchor component={Link} to={to}>
                    <Badge
                        color={LEVEL_COLOR[verdict.level]}
                        radius="sm"
                        size="sm"
                        style={{ textTransform: 'none' }}
                        variant="light"
                    >
                        {verdict.text}
                    </Badge>
                </Anchor>
                <Text c="dimmed" fz={12}>
                    {timeLabel(at, true)}
                </Text>
            </Group>
        ) : undefined
    const dpi = (
        <OutsideRow
            forNode={!whitelist}
            Icon={DpiCheckerIcon}
            key="dpi"
            last={lastLine(
                data.dpi?.verdict,
                data.dpi?.createdAt,
                `${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?check=${encodeURIComponent(data.dpi?.id ?? '')}`
            )}
            onOpen={() =>
                go(`${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?node=${encodeURIComponent(nodeUuid)}`)
            }
            title={tr('DPI Checker · providers of Russia', 'DPI Checker · провайдеры России')}
        >
            {connected('dpi')
                ? tr(
                      'Does the VPN open by key at home providers in Russia — this shows a block by protocol. The price is seen before the launch.',
                      'Открывается ли VPN по ключу у домашних провайдеров России — так видна блокировка по протоколу. Цена видна до запуска.'
                  )
                : tr(
                      'Not connected — the page offers to connect.',
                      'Не подключён — страница предложит подключить.'
                  )}
        </OutsideRow>
    )
    const bs = (
        <OutsideRow
            forNode={whitelist}
            Icon={BsCheckerIcon}
            key="bs"
            last={lastLine(
                data.bs?.verdict,
                data.bs?.createdAt,
                `${ROUTES.DASHBOARD.INTEGRATIONS.BS}?run=${encodeURIComponent(data.bs?.id ?? '')}`
            )}
            onOpen={() =>
                go(`${ROUTES.DASHBOARD.INTEGRATIONS.BS}?node=${encodeURIComponent(nodeUuid)}`)
            }
            title={tr('BS Checker · mobile operators', 'BS Checker · мобильные операторы')}
        >
            {connected('bschecker')
                ? tr(
                      'Does the node pass the whitelists of mobile operators. The price is seen before the launch.',
                      'Проходит ли нода белые списки мобильных операторов. Цена видна до запуска.'
                  )
                : tr(
                      'Not connected — the page offers to connect.',
                      'Не подключён — страница предложит подключить.'
                  )}
        </OutsideRow>
    )
    return (
        <Block
            Icon={TbRadar}
            right={
                <Text c="dimmed" fz={12.5}>
                    {tr('opens already filled in', 'откроется уже заполненной')}
                </Text>
            }
            title={tr('Check from outside', 'Проверить снаружи')}
        >
            <Box style={{ marginTop: -1 }}>{whitelist ? [bs, dpi] : [dpi, bs]}</Box>
        </Block>
    )
}
