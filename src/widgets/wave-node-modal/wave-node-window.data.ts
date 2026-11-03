import { GetNodeCommand } from '@remnawave/backend-contract'
import { daysCount, tr } from '@widgets/wave-billing/wave-billing.texts'
import { duration } from '@widgets/wave-events/wave-events.texts'
import { useEffect, useState } from 'react'
import { IconType } from 'react-icons'
import {
    TbAlertTriangle,
    TbCloudUpload,
    TbPlayerPause,
    TbPlugConnectedX,
    TbWifi,
    TbWifiOff
} from 'react-icons/tb'

import {
    useGetWaveIncidents,
    useGetWaveNodeMetrics
} from '@shared/api/hooks/wave/wave-incidents.hooks'
import { useGetWaveNodeMonitoring } from '@shared/api/hooks/wave/wave-node-monitoring.hooks'
import { getNodeResetDaysUtil } from '@shared/utils/time-utils'

/**
 * Wave: данные окна ноды — состояние одной строкой, живые показатели, ряды замеров и трафик ноды.
 */

export type TNode = GetNodeCommand.Response['response']
export type TNodePeriod = '1h' | '24h' | '7d'
export type TNodeStateKey = 'connecting' | 'disabled' | 'down' | 'maintenance' | 'noProfile' | 'ok'

export interface INodeState {
    color: string
    /** Пояснение под меткой: «без перезапуска 3 д 4 ч · Xray 25.10.15». */
    detail: null | string
    Icon: IconType
    key: TNodeStateKey
    /** Коротко для метки: «Работает · 3 д 4 ч», «Не на связи · 12 мин». */
    label: string
    /** Почему так — для сбоя: текст ошибки Ремны. */
    reason: null | string
    /** С какого момента (мс). */
    since: null | number
}

export interface INodeMaintenance {
    by: null | string
    since: string
    until: null | string
}

export interface INodeView {
    maintenance: INodeMaintenance | null
    node: TNode
    /** Открытое событие по ноде, если есть. */
    openIncident: null | string
    state: INodeState
}

const hhmm = (ms: number) =>
    new Date(ms).toLocaleTimeString(tr('en-GB', 'ru-RU'), { hour: '2-digit', minute: '2-digit' })

/** «17:05», а если давно — «31.10, 00:05». */
export function sinceText(ms: number, now: number) {
    const old = now - ms > 20 * 3_600_000
    return new Date(ms).toLocaleString(tr('en-GB', 'ru-RU'), {
        ...(old ? { day: '2-digit', month: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit'
    })
}

/** Текущее время, обновляется раз в полминуты — для «не на связи 12 мин». */
export function useNow(stepMs = 30_000) {
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), stepMs)
        return () => clearInterval(timer)
    }, [stepMs])
    return now
}

/** Что с нодой: обслуживание, выключена, нет профиля, работает, подключается или не на связи. */
export function useNodeView(node: TNode): INodeView {
    const now = useNow()
    const { data: monitoring } = useGetWaveNodeMonitoring(node.uuid)
    const { data: incidents } = useGetWaveIncidents({
        filter: 'active',
        q: '',
        node: node.uuid,
        start: 0,
        size: 1
    })

    const maintenance = monitoring?.maintenance ?? null
    const open = incidents?.items[0] ?? null
    const reason = node.lastStatusMessage?.replace(/^"(.*)"$/s, '$1').trim() || null
    const profileMissing =
        !node.configProfile.activeConfigProfileUuid ||
        node.configProfile.activeInbounds.length === 0
    const xray = node.versions?.xray ? `Xray ${node.versions.xray}` : null

    let state: INodeState
    if (maintenance) {
        state = {
            key: 'maintenance',
            color: 'yellow',
            Icon: TbPlayerPause,
            label: maintenance.until
                ? `${tr('Maintenance until', 'Обслуживание до')} ${hhmm(Date.parse(maintenance.until))}`
                : tr('Maintenance', 'Обслуживание'),
            detail: tr('Alerts for this node are not sent', 'Тревоги по ноде не шлются'),
            reason: null,
            since: Date.parse(maintenance.since)
        }
    } else if (node.isDisabled) {
        state = {
            key: 'disabled',
            color: 'gray',
            Icon: TbWifiOff,
            label: tr('Disabled', 'Выключена'),
            detail: tr(
                'Not in subscriptions, the panel does not connect to it',
                'Не в подписках, панель к ней не подключается'
            ),
            reason: null,
            since: null
        }
    } else if (profileMissing) {
        state = {
            key: 'noProfile',
            color: 'red',
            Icon: TbPlugConnectedX,
            label: tr('No core profile', 'Нет профиля ядра'),
            detail: tr(
                'Choose a core profile and inbounds on the «Main» tab',
                'Выберите профиль ядра и инбаунды на вкладке «Основное»'
            ),
            reason: null,
            since: null
        }
    } else if (node.isConnected) {
        state = {
            key: 'ok',
            color: 'teal',
            Icon: TbWifi,
            label: node.xrayUptime
                ? `${tr('Running', 'Работает')} · ${duration(node.xrayUptime)}`
                : tr('Running', 'Работает'),
            detail: [
                node.xrayUptime
                    ? `${tr('without restart', 'без перезапуска')} ${duration(node.xrayUptime)}`
                    : null,
                xray
            ]
                .filter(Boolean)
                .join(' · '),
            reason: null,
            since: null
        }
    } else if (node.isConnecting) {
        state = {
            key: 'connecting',
            color: 'yellow',
            Icon: TbCloudUpload,
            label: tr('Connecting', 'Подключается'),
            detail: tr('The panel is reaching the node', 'Панель достукивается до ноды'),
            reason: null,
            since: null
        }
    } else {
        // Ремна двигает время последней смены при каждой неудачной проверке — сколько нода лежит, видно по событию.
        const since = open
            ? Date.parse(open.openedAt)
            : node.lastStatusChange
              ? new Date(node.lastStatusChange).getTime()
              : null
        state = {
            key: 'down',
            color: 'red',
            Icon: TbAlertTriangle,
            label: since
                ? `${tr('Not responding', 'Не на связи')} · ${duration(Math.max(0, now - since) / 1000)}`
                : tr('Not responding', 'Не на связи'),
            detail: null,
            reason,
            since
        }
    }

    return { maintenance, node, openIncident: open?.uuid ?? null, state }
}

/** Ряд замеров Wave за период — раз в минуту. */
export function useNodeSeries(node: TNode, period: TNodePeriod) {
    const { data = [], isLoading } = useGetWaveNodeMetrics(node.uuid, period)
    return { points: data, isLoading }
}

const isNum = (value: null | number | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value)

/** Мбит/с из байт в секунду. */
export const mbit = (bps: null | number | undefined) => (isNum(bps) ? (bps * 8) / 1e6 : null)

export interface INodeStats {
    avg: null | number
    max: null | number
    min: null | number
}

export function statsOf(values: (null | number)[]): INodeStats {
    const known = values.filter(isNum)
    if (!known.length) return { avg: null, max: null, min: null }
    return {
        avg: known.reduce((sum, value) => sum + value, 0) / known.length,
        max: Math.max(...known),
        min: Math.min(...known)
    }
}

/** Живые показатели ноды: из Ремны (обновляются каждые 5 с), а если их нет — последний замер Wave. */
export function useNodeVitals(node: TNode) {
    const { points } = useNodeSeries(node, '1h')
    const last = points.at(-1)
    const info = node.system?.info
    const live = node.isConnected ? node.system?.stats : null

    const cores = info?.cpus ?? null
    const load1 = live?.loadAvg?.[0] ?? (last?.load != null && cores ? last.load * cores : null)
    const perCore = load1 !== null && cores ? load1 / cores : (last?.load ?? null)

    const memTotal = info?.memoryTotal ?? null
    const memUsed = live?.memoryUsed ?? null
    const memPercent =
        memUsed !== null && memTotal ? (memUsed / memTotal) * 100 : (last?.memPercent ?? null)

    const rx = live?.interface ? mbit(live.interface.rxBytesPerSec) : mbit(last?.rxBps)
    const tx = live?.interface ? mbit(live.interface.txBytesPerSec) : mbit(last?.txBps)
    const connected = node.isConnected

    return {
        online: connected ? (node.usersOnline ?? 0) : null,
        cpuPercent: connected && perCore !== null ? perCore * 100 : null,
        memPercent: connected ? memPercent : null,
        rx: connected ? rx : null,
        tx: connected ? tx : null
    }
}

/** «68 %», «—». */
export const percentText = (value: null | number) =>
    value === null ? '—' : `${Math.round(value)} %`

/** «48», «4,5», «—» — скорость в Мбит/с. */
export const speedText = (value: null | number) =>
    value === null
        ? '—'
        : value.toLocaleString(tr('en-US', 'ru-RU'), { maximumFractionDigits: value < 10 ? 1 : 0 })

/** Трафик ноды за месяц: сколько, лимит, доля и когда сброс. */
export function useNodeTraffic(node: TNode) {
    const used = node.trafficUsedBytes ?? 0
    const limited = !!node.isTrafficTrackingActive && !!node.trafficLimitBytes
    const percent = limited ? Math.min(100, (used * 100) / (node.trafficLimitBytes ?? 1)) : 0
    return {
        used,
        limited,
        percent,
        limit: node.trafficLimitBytes ?? 0,
        resetIn:
            node.isTrafficTrackingActive && node.trafficResetDay
                ? daysCount(getNodeResetDaysUtil(node.trafficResetDay))
                : null
    }
}
