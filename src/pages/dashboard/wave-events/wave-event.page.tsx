import {
    ActionIcon,
    Anchor,
    Badge,
    Button,
    Card,
    Grid,
    Group,
    Loader,
    SimpleGrid,
    Stack,
    Text,
    ThemeIcon,
    Timeline,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { useAssistantDrawer } from '@widgets/wave-assistant/wave-assistant-drawer'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import {
    CheckHostBlock,
    OutsideBlock,
    RecoveryBlock,
    ScenarioBlock
} from '@widgets/wave-event/wave-event-blocks'
import { waveEventPath } from '@widgets/wave-events/wave-event-row'
import {
    checkMainPort,
    duration,
    groupTitle,
    incidentDuration,
    kindTitle,
    num,
    paymentHint,
    paymentHintText,
    statusLabel,
    stepText,
    timeLabel,
    verdictLabel
} from '@widgets/wave-events/wave-events.texts'
import {
    TbActivity,
    TbAlertTriangle,
    TbArrowBackUp,
    TbCpu,
    TbCreditCard,
    TbExternalLink,
    TbMessageChatbot,
    TbPlugConnectedX,
    TbTrash,
    TbUsersGroup,
    TbWaveSine,
    TbWorldOff,
    TbX
} from 'react-icons/tb'
import { Link, useNavigate, useParams } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import {
    TWaveIncident,
    TWaveIncidentStep,
    TWaveNodeNow,
    useGetWaveIncident,
    useWaveIncidentActions
} from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'
import { wt } from '@shared/i18n/wave-translate'
import { Page, PageHeaderShared } from '@shared/ui'
import { CountryFlag } from '@shared/ui/get-country-flag'

const TONE_COLOR: Record<TWaveIncidentStep['tone'], string> = {
    bad: 'red',
    warn: 'yellow',
    good: 'teal',
    info: 'gray',
    wave: 'violet'
}

const ICON = {
    node_down: TbAlertTriangle,
    node_blocked: TbWorldOff,
    server_down: TbPlugConnectedX,
    cpu_high: TbCpu,
    mem_high: TbCpu,
    channel_high: TbActivity,
    online_drop: TbUsersGroup,
    wave: TbWaveSine
}

/** Четыре цифры под заголовком — свои у каждого вида события. */
function facts(incident: TWaveIncident): { label: string; value: string }[] {
    const d = incident.details
    const started = {
        label: wt('Started'),
        value: timeLabel(
            incident.openedAt,
            new Date(incident.openedAt).toDateString() !== new Date().toDateString()
        )
    }
    const lasted = {
        label: incident.status === 'open' ? wt('Lasts') : wt('Lasted'),
        value: incidentDuration(incident)
    }
    const telegram = {
        label: 'Telegram',
        value: incident.telegram ? wt('Sent') : wt('Not sent')
    }
    switch (incident.kind) {
        case 'node_blocked':
        case 'server_down': {
            const check = (d.checkBack ?? d.check) as { verdict?: string } | undefined
            const main = checkMainPort(check)
            return [
                started,
                lasted,
                {
                    label: main ? `${wt('Port')} ${main.port}` : wt('Port'),
                    value: verdictLabel(check?.verdict)
                },
                {
                    label: wt('Russia · other countries'),
                    value: main
                        ? `${num(main.ruOk)}/${num(main.ruTotal)} · ${num(main.foreignOk)}/${num(main.foreignTotal)}`
                        : '—'
                }
            ]
        }
        case 'node_down':
            return [
                started,
                lasted,
                {
                    label: wt('Online before the failure'),
                    value:
                        d.onlineNow !== undefined && d.onlineNow !== null
                            ? `${num(d.onlineBefore)} → ${num(d.onlineNow)}`
                            : num(d.onlineBefore)
                },
                telegram
            ]
        case 'cpu_high':
            return [
                started,
                lasted,
                {
                    label: wt('Load per core · peak'),
                    value: `${num(d.value, 2)} · ${num(d.peak, 2)}`
                },
                { label: wt('Threshold'), value: num(d.threshold, 2) }
            ]
        case 'mem_high':
        case 'channel_high':
            return [
                started,
                lasted,
                { label: wt('Value · peak'), value: `${num(d.value)} % · ${num(d.peak)} %` },
                { label: wt('Threshold'), value: `${num(d.threshold)} %` }
            ]
        case 'online_drop':
            return [
                started,
                lasted,
                { label: wt('Usually → lowest'), value: `${num(d.baseline)} → ${num(d.low)}` },
                {
                    label: wt('Online now'),
                    value: d.onlineNow !== undefined ? num(d.onlineNow) : '—'
                }
            ]
        case 'wave':
            return [
                started,
                lasted,
                { label: wt('Group'), value: incident.groupName ?? '—' },
                telegram
            ]
        default:
            return [started, lasted]
    }
}

function NodeNowBox({ node }: { node: null | TWaveNodeNow }) {
    const rows: [string, string, string?][] = node
        ? [
              [
                  wt('State'),
                  node.isDisabled
                      ? wt('Disabled')
                      : node.isConnected
                        ? wt('Online')
                        : wt('Not responding'),
                  node.isDisabled ? 'dimmed' : node.isConnected ? 'teal.4' : 'red.4'
              ],
              [wt('Online users'), num(node.online)],
              [wt('Load per core'), num(node.load, 2)],
              [wt('Memory'), node.memPercent === null ? '—' : `${num(node.memPercent)} %`],
              [
                  wt('Running without a restart'),
                  node.uptimeSec === null ? '—' : duration(node.uptimeSec)
              ]
          ]
        : []
    return (
        <Card>
            <Text c="dimmed" fw={600} mb="xs" size="xs" tt="uppercase">
                {wt('Node now')}
            </Text>
            {node ? (
                <Stack gap={0}>
                    {rows.map(([label, value, color]) => (
                        <Group justify="space-between" key={label} py={6}>
                            <Text c="dimmed" size="sm">
                                {label}
                            </Text>
                            <Text c={color ?? 'white'} fw={500} size="sm">
                                {value}
                            </Text>
                        </Group>
                    ))}
                </Stack>
            ) : (
                <Text c="dimmed" size="sm">
                    {wt('The node was deleted')}
                </Text>
            )}
        </Card>
    )
}

function IncidentList({
    items,
    title,
    variant
}: {
    items: TWaveIncident[]
    title: string
    variant: 'members' | 'similar'
}) {
    return (
        <Card>
            <Text c="dimmed" fw={600} mb="xs" size="xs" tt="uppercase">
                {title}
            </Text>
            {items.length === 0 ? (
                <Text c="dimmed" size="sm">
                    {wt('Nothing')}
                </Text>
            ) : (
                <Stack gap={0}>
                    {items.map((item) => {
                        const status = statusLabel(item)
                        return (
                            <UnstyledButton
                                component={Link}
                                key={item.uuid}
                                py={6}
                                to={waveEventPath(item.uuid)}
                            >
                                <Group justify="space-between" wrap="nowrap">
                                    <Group gap={8} miw={0} wrap="nowrap">
                                        <CountryFlag
                                            countryCode={
                                                item.details.countryCode as string | undefined
                                            }
                                        />
                                        <Text c="white" size="sm" truncate="end">
                                            {variant === 'members'
                                                ? item.nodeName
                                                : `${timeLabel(item.openedAt, true)} · ${kindTitle(item.kind)}`}
                                        </Text>
                                    </Group>
                                    <Badge
                                        color={status.color}
                                        radius="sm"
                                        size="xs"
                                        variant="light"
                                    >
                                        {item.status === 'open'
                                            ? incidentDuration(item)
                                            : status.label}
                                    </Badge>
                                </Group>
                            </UnstyledButton>
                        )
                    })}
                </Stack>
            )}
        </Card>
    )
}

/** Wave: страница одного события — что случилось, цифры, «Что происходило», нода сейчас. */
export function WaveEventPage() {
    const { uuid } = useParams()
    const navigate = useNavigate()
    const openAssistant = useAssistantDrawer((store) => store.open)
    const { data, isLoading, refetch } = useGetWaveIncident(uuid)
    const { close, remove } = useWaveIncidentActions()

    if (isLoading || !data) {
        return (
            <Page title={wt('Event')}>
                <Group justify="center" py="xl">
                    <Loader color="cyan" type="dots" />
                </Group>
            </Page>
        )
    }

    const { incident, members, similar, node, wave } = data
    const status = statusLabel(incident)
    const isWave = incident.kind === 'wave'
    // Подсказка про оплату — пока событие активно (после восстановления она уже не нужна).
    const payment = incident.status === 'open' ? paymentHint(incident) : null
    const Icon = ICON[incident.kind]
    const iconColor =
        incident.status === 'resolved'
            ? 'teal'
            : isWave
              ? 'violet'
              : incident.severity === 'crit'
                ? 'red'
                : 'yellow'
    const address = (node?.address ?? incident.details.address) as string | undefined
    const subtitle = isWave
        ? `${members.length} ${wt('nodes in the wave')}`
        : [
              incident.nodeName,
              address,
              (node?.providerName ?? incident.details.providerName) as null | string | undefined
          ]
              .filter(Boolean)
              .join(' · ')

    const confirmRemove = () =>
        modals.openConfirmModal({
            title: wt('Delete the event?'),
            children: <Text size="sm">{wt('It disappears from the list for good.')}</Text>,
            labels: { confirm: wt('Delete'), cancel: wt('Cancel') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: async () => {
                await remove(incident.uuid)
                navigate(ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS)
            }
        })

    return (
        <Page title={isWave ? groupTitle(incident) : kindTitle(incident.kind)}>
            <PageHeaderShared
                actions={
                    // На телефоне кнопки переносятся, а не уходят за край
                    <Group gap="xs" style={{ rowGap: 6 }}>
                        <Button
                            color="cyan"
                            leftSection={<TbMessageChatbot size={18} />}
                            onClick={() =>
                                openAssistant({
                                    kind: 'event',
                                    id: incident.uuid,
                                    label: `${tr('Event', 'Событие')}: ${isWave ? groupTitle(incident) : kindTitle(incident.kind)}${incident.nodeName ? ` · ${incident.nodeName}` : ''}`
                                })
                            }
                            size="md"
                            variant="light"
                        >
                            {tr('Ask the assistant', 'Спросить ассистента')}
                        </Button>
                        {incident.nodeUuid && node && (
                            <Button
                                color="gray"
                                leftSection={<TbExternalLink size={18} />}
                                onClick={() =>
                                    showModal('nodes_editNodeModal', {
                                        nodeUuid: incident.nodeUuid as string
                                    })
                                }
                                size="md"
                                variant="light"
                            >
                                {wt('Open the node')}
                            </Button>
                        )}
                        {incident.status === 'open' && (
                            <Button
                                color="teal"
                                leftSection={<TbX size={18} />}
                                onClick={() => void close(incident.uuid)}
                                size="md"
                                variant="soft"
                            >
                                {isWave ? wt('Close the wave') : wt('Close')}
                            </Button>
                        )}
                        <Tooltip label={wt('Delete')} withArrow>
                            <ActionIcon
                                aria-label={wt('Delete')}
                                color="red"
                                onClick={confirmRemove}
                                size="input-md"
                                variant="soft"
                            >
                                <TbTrash size={22} />
                            </ActionIcon>
                        </Tooltip>
                        <Tooltip label={wt('Back to events')} withArrow>
                            <ActionIcon
                                aria-label={wt('Back to events')}
                                color="gray"
                                component={Link}
                                size="input-md"
                                to={ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS}
                                variant="soft"
                            >
                                <TbArrowBackUp size={24} />
                            </ActionIcon>
                        </Tooltip>
                    </Group>
                }
                customThemeIcon={
                    <ThemeIcon color={iconColor} size="xl" variant="soft">
                        <Icon size={24} />
                    </ThemeIcon>
                }
                description={subtitle}
                title={
                    // На телефоне метка переносится, а не сжимает название
                    <Group gap="sm" style={{ rowGap: 4 }}>
                        {isWave ? groupTitle(incident) : kindTitle(incident.kind)}
                        <Badge color={status.color} radius="sm" variant="light">
                            {incident.status === 'open'
                                ? `${status.label} · ${incidentDuration(incident)}`
                                : status.label}
                        </Badge>
                    </Group>
                }
            />

            {wave && (
                <Card mb="md" p="sm">
                    <Group justify="space-between" wrap="nowrap">
                        <Group gap="sm" wrap="nowrap">
                            <ThemeIcon color="violet" size="lg" variant="soft">
                                <TbWaveSine size={20} />
                            </ThemeIcon>
                            <Text size="sm">
                                {wt('This node is part of')} {groupTitle(wave).toLowerCase()}
                            </Text>
                        </Group>
                        <Button
                            color="violet"
                            component={Link}
                            to={waveEventPath(wave.uuid)}
                            variant="light"
                        >
                            {wt('Open the wave')}
                        </Button>
                    </Group>
                </Card>
            )}

            {payment && (
                <Card mb="md" p="sm">
                    <Group justify="space-between" wrap="nowrap">
                        <Group gap="sm" wrap="nowrap">
                            <ThemeIcon
                                color={payment.overdue ? 'red' : 'yellow'}
                                size="lg"
                                variant="soft"
                            >
                                <TbCreditCard size={20} />
                            </ThemeIcon>
                            <div>
                                <Text fw={600} size="sm">
                                    {paymentHintText(payment).title}
                                </Text>
                                <Text c="dimmed" size="xs">
                                    {paymentHintText(payment).text}
                                </Text>
                            </div>
                        </Group>
                        <Button
                            color={payment.overdue ? 'red' : 'yellow'}
                            component={Link}
                            style={{ flexShrink: 0 }}
                            to={`${ROUTES.DASHBOARD.CRM.INFRA_BILLING}?item=${payment.itemId}`}
                            variant="light"
                        >
                            {wt('Open the payment')}
                        </Button>
                    </Group>
                </Card>
            )}

            <SimpleGrid cols={{ base: 2, md: 4 }} mb="md" spacing="xs">
                {facts(incident).map((fact) => (
                    <Card key={fact.label} p="sm">
                        <Text c="dimmed" size="xs">
                            {fact.label}
                        </Text>
                        <Text c="white" fw={600}>
                            {fact.value}
                        </Text>
                    </Card>
                ))}
            </SimpleGrid>

            <Grid gap="md">
                <Grid.Col span={{ base: 12, lg: 8 }}>
                    {/* Подход 1 «как в nodeservice»: блоки по ситуации, потом хронология */}
                    <Stack gap="md">
                        {!isWave && (
                            <>
                                <RecoveryBlock data={data} />
                                <ScenarioBlock data={data} />
                                <CheckHostBlock data={data} onChecked={() => void refetch()} />
                                <OutsideBlock data={data} />
                            </>
                        )}
                        <Card>
                            <Text c="dimmed" fw={600} mb="md" size="xs" tt="uppercase">
                                {wt('What happened')}
                            </Text>
                            <Timeline bulletSize={14} color="gray" lineWidth={2}>
                                {incident.timeline.map((step, index) => {
                                    const text = stepText(step, incident.kind)
                                    return (
                                        <Timeline.Item
                                            bullet={<span />}
                                            color={TONE_COLOR[step.tone]}
                                            key={`${step.at}-${index}`}
                                            title={
                                                <Group gap="xs" wrap="nowrap">
                                                    <Text c="dimmed" ff="monospace" size="xs">
                                                        {timeLabel(step.at, false)}
                                                    </Text>
                                                    <Text c="white" size="sm">
                                                        {text.title}
                                                    </Text>
                                                </Group>
                                            }
                                        >
                                            {text.detail && (
                                                <Text c="dimmed" size="xs">
                                                    {text.detail}
                                                </Text>
                                            )}
                                            {text.link && (
                                                <Anchor component={Link} fz="xs" to={text.link.to}>
                                                    {text.link.label}
                                                </Anchor>
                                            )}
                                        </Timeline.Item>
                                    )
                                })}
                                {incident.status === 'open' && (
                                    <Timeline.Item
                                        bullet={<span />}
                                        color="gray"
                                        title={
                                            <Text c="dimmed" size="sm">
                                                {isWave
                                                    ? wt(
                                                          'Waiting for all nodes of the wave to come back'
                                                      )
                                                    : incident.kind === 'node_down'
                                                      ? wt(
                                                            'Waiting for the node to answer several checks in a row'
                                                        )
                                                      : incident.kind === 'node_blocked' ||
                                                          incident.kind === 'server_down'
                                                        ? wt(
                                                              'Checking every 5 minutes: waiting for the port to open and the online to come back'
                                                          )
                                                        : wt(
                                                              'Waiting for the value to go back to normal'
                                                          )}
                                            </Text>
                                        }
                                    />
                                )}
                            </Timeline>
                        </Card>
                    </Stack>
                </Grid.Col>

                <Grid.Col span={{ base: 12, lg: 4 }}>
                    <Stack gap="md">
                        {isWave ? (
                            <IncidentList
                                items={members}
                                title={wt('Nodes of the wave')}
                                variant="members"
                            />
                        ) : (
                            <NodeNowBox node={node} />
                        )}
                        {!isWave && (
                            <IncidentList
                                items={similar}
                                title={wt('Similar in 7 days')}
                                variant="similar"
                            />
                        )}
                    </Stack>
                </Grid.Col>
            </Grid>
        </Page>
    )
}
