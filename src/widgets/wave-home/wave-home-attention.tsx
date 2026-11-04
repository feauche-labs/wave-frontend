import { Button, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { dueWords, money, tr } from '@widgets/wave-billing/wave-billing.texts'
import { waveEventPath } from '@widgets/wave-events/wave-event-row'
import {
    groupTitle,
    incidentDuration,
    incidentSummary,
    kindTitle,
    paymentHint
} from '@widgets/wave-events/wave-events.texts'
import { ReactNode } from 'react'
import { IconType } from 'react-icons'
import {
    PiCheckCircleDuotone,
    PiCpuDuotone,
    PiCreditCardDuotone,
    PiGaugeDuotone,
    PiMemoryDuotone,
    PiTrendDownDuotone,
    PiWifiSlashDuotone,
    PiWrenchDuotone
} from 'react-icons/pi'
import { TbArrowsDownUp, TbPlugConnectedX, TbWaveSine, TbWorldOff } from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import { useGetWaveBillingItems } from '@shared/api/hooks/wave/wave-billing.hooks'
import { TWaveIncidentKind, useGetWaveIncidents } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { useGetWaveCapacity, useGetWaveStatsNow } from '@shared/api/hooks/wave/wave-stats.hooks'
import { ROUTES } from '@shared/constants'

import { clock, dateShort, fmt, HomeSection, roomColor } from './wave-home-parts'
import classes from './wave-home.module.css'

/**
 * Wave: «Требует внимания» на главной — то, что ждёт действий: открытые события (теми же словами, что в «Событиях»),
 * оплаты со сроком, почти заполненные ноды и ноды на обслуживании. Решилось — строка пропадает сама.
 */

type TTone = 'blue' | 'red' | 'yellow'

interface IAttention {
    action: { label: string; run: () => void }
    color: TTone
    Icon: IconType
    key: string
    text: ReactNode
}

const KIND_ICON: Record<TWaveIncidentKind, IconType> = {
    node_down: PiWifiSlashDuotone,
    node_blocked: TbWorldOff,
    server_down: TbPlugConnectedX,
    cpu_high: PiCpuDuotone,
    mem_high: PiMemoryDuotone,
    channel_high: TbArrowsDownUp,
    online_drop: PiTrendDownDuotone,
    wave: TbWaveSine
}

const RESOURCE = (resource: 'channel' | 'cpu' | 'ram') =>
    resource === 'cpu'
        ? tr('processor', 'процессор')
        : resource === 'ram'
          ? tr('memory', 'память')
          : tr('channel', 'канал')

/** «до 21:00» — если сегодня, иначе «до 04.11 в 09:00». */
function untilText(t: number) {
    const date = new Date(t)
    const today = new Date()
    const sameDay = date.toDateString() === today.toDateString()
    return sameDay
        ? `${tr('until', 'до')} ${clock(t)}`
        : `${tr('until', 'до')} ${dateShort(t)} ${tr('at', 'в')} ${clock(t)}`
}

/** Сколько строк показываем сразу; остальное — по ссылке «Все события». */
const MAX_EVENTS = 5

function useAttention() {
    const navigate = useNavigate()
    const events = useGetWaveIncidents({ filter: 'active', q: '', size: MAX_EVENTS, start: 0 })
    const billing = useGetWaveBillingItems(false)
    const capacity = useGetWaveCapacity()
    const now = useGetWaveStatsNow('24h')

    const items: IAttention[] = []

    for (const incident of events.data?.items ?? []) {
        const isWave = incident.kind === 'wave'
        // У «нода не на связи» причина — техническая строка сервера (часто по-английски): она на странице события,
        // здесь — только подсказка про оплату, если срок близко.
        const payment = incident.kind === 'node_down' ? paymentHint(incident) : null
        const summary =
            incident.kind !== 'node_down'
                ? incidentSummary(incident)
                : payment
                  ? payment.overdue
                      ? tr('payment overdue', 'оплата просрочена')
                      : tr('payment due soon', 'срок оплаты близко')
                  : ''
        items.push({
            key: `event:${incident.uuid}`,
            color: incident.severity === 'crit' ? 'red' : 'yellow',
            Icon: KIND_ICON[incident.kind],
            text: (
                <>
                    <b>{isWave ? groupTitle(incident) : (incident.nodeName ?? '—')}</b> —{' '}
                    {kindTitle(incident.kind).toLowerCase()}
                    <Text c="dimmed" component="span" fz="inherit">
                        {' '}
                        · {summary ? `${summary} · ` : ''}
                        {incidentDuration(incident)}
                    </Text>
                </>
            ),
            action: {
                label: tr('Open', 'Открыть'),
                run: () => navigate(waveEventPath(incident.uuid))
            }
        })
    }

    for (const item of billing.data?.items ?? []) {
        if (item.dueState !== 'overdue' && item.dueState !== 'today' && item.dueState !== 'soon')
            continue
        items.push({
            key: `pay:${item.id}`,
            color: item.dueState === 'soon' ? 'yellow' : 'red',
            Icon: PiCreditCardDuotone,
            text: (
                <>
                    {tr('Payment', 'Оплата')} <b>{item.title}</b> — {dueWords(item.paidUntil)}
                    <Text c="dimmed" component="span" fz="inherit">
                        {' '}
                        · {money(item.amountMinor, item.currency)}
                        {item.provider ? ` · ${item.provider.name}` : ''}
                    </Text>
                </>
            ),
            action: {
                label: tr('Payments', 'К оплатам'),
                run: () => navigate(ROUTES.DASHBOARD.CRM.INFRA_BILLING)
            }
        })
    }

    for (const row of capacity.data?.rows ?? []) {
        if (row.skipped || row.extra === null || row.peakOnline === null || !row.bottleneck)
            continue
        const limit = row.peakOnline + row.extra
        const tone = roomColor(row.extra, limit)
        if (tone === 'teal') continue
        items.push({
            key: `cap:${row.uuid}`,
            color: tone === 'red' ? 'red' : 'yellow',
            Icon: PiGaugeDuotone,
            text: (
                <>
                    <b>{row.name}</b> — {tr('almost full', 'почти заполнена')}
                    <Text c="dimmed" component="span" fz="inherit">
                        {' '}
                        · {tr('room at peak', 'в пик ещё')} ~{fmt(row.extra)}{' '}
                        {tr('people', 'человек')}, {tr('will hit the', 'упрётся в')}{' '}
                        {RESOURCE(row.bottleneck)}
                    </Text>
                </>
            ),
            action: {
                label: tr('Capacity', 'Ёмкость'),
                run: () => navigate(ROUTES.DASHBOARD.CAPACITY)
            }
        })
    }

    for (const node of now.data?.maintenanceNodes ?? []) {
        items.push({
            key: `maint:${node.uuid}`,
            color: 'blue',
            Icon: PiWrenchDuotone,
            text: (
                <>
                    <b>{node.name}</b> — {tr('under maintenance', 'на обслуживании')}
                    <Text c="dimmed" component="span" fz="inherit">
                        {' '}
                        ·{' '}
                        {node.until
                            ? untilText(Date.parse(node.until))
                            : tr('until you end it', 'до отмены')}
                        {' · '}
                        {tr('alerts are paused', 'тревоги на паузе')}
                    </Text>
                </>
            ),
            action: {
                label: tr('Open the node', 'Открыть ноду'),
                run: () => showModal('nodes_editNodeModal', { nodeUuid: node.uuid })
            }
        })
    }

    const order: Record<TTone, number> = { red: 0, yellow: 1, blue: 2 }
    items.sort((a, b) => order[a.color] - order[b.color])

    return {
        items,
        moreEvents: Math.max(0, (events.data?.total ?? 0) - (events.data?.items.length ?? 0)),
        loading: !events.data || !billing.data || !capacity.data || !now.data
    }
}

function Row({ item }: { item: IAttention }) {
    return (
        <Group className={classes.attention} data-color={item.color} gap="sm" wrap="nowrap">
            <ThemeIcon color={item.color} radius="md" size="lg" variant="soft">
                <item.Icon size={20} />
            </ThemeIcon>
            <Text c="gray.2" fz={14} lh={1.45} style={{ flex: 1, minWidth: 0 }}>
                {item.text}
            </Text>
            <Button
                color="gray"
                onClick={item.action.run}
                size="xs"
                style={{ flexShrink: 0 }}
                variant="light"
            >
                {item.action.label}
            </Button>
        </Group>
    )
}

export function WaveHomeAttention() {
    const navigate = useNavigate()
    const { items, loading, moreEvents } = useAttention()

    return (
        <HomeSection
            right={
                items.length > 0 && (
                    <Text c="dimmed" fz={12}>
                        {tr('disappears by itself once resolved', 'пропадает само, когда решено')}
                    </Text>
                )
            }
            title={
                loading || items.length
                    ? tr('Needs attention', 'Требует внимания')
                    : tr('All good', 'Всё в порядке')
            }
        >
            <Card p={0}>
                {loading ? (
                    <Stack gap="sm" p="md">
                        <Skeleton h={18} radius="sm" w="60%" />
                        <Skeleton h={18} radius="sm" w="45%" />
                    </Stack>
                ) : items.length ? (
                    <>
                        {items.map((item) => (
                            <Row item={item} key={item.key} />
                        ))}
                        {moreEvents > 0 && (
                            <Group
                                className={classes.attention}
                                data-plain
                                justify="flex-end"
                                py={6}
                            >
                                <Button
                                    color="gray"
                                    onClick={() =>
                                        navigate(ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS)
                                    }
                                    size="xs"
                                    variant="subtle"
                                >
                                    {tr(`${moreEvents} more events`, `Ещё событий: ${moreEvents}`)}{' '}
                                    ›
                                </Button>
                            </Group>
                        )}
                    </>
                ) : (
                    <Group gap="sm" p="md" wrap="nowrap">
                        <ThemeIcon color="teal" radius="md" size="lg" variant="soft">
                            <PiCheckCircleDuotone size={20} />
                        </ThemeIcon>
                        <Text c="gray.2" fz={14}>
                            {tr(
                                'All nodes are online, no payments are due, there is room to grow',
                                'Все ноды на связи, оплаты не горят, запас есть'
                            )}
                        </Text>
                    </Group>
                )}
            </Card>
        </HomeSection>
    )
}
