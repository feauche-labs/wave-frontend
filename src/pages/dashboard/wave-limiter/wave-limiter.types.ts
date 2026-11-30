import { isAxiosError } from 'axios'
import i18n from 'i18next'

import { wt, wtUnits } from '@shared/i18n/wave-translate'

/**
 * Wave: Limiter — ограничитель устройств (перенесён из RemnaDrop). Типы ответов сервера и общие подписи.
 */

export const LIMITER_API = '/api/wave/limiter'

export type TLimiterMode = 'auto' | 'manual'

export interface ILimiterSettings {
    activeWindowSeconds: number
    asnGrouping: boolean
    autoRestoreMinutes: number
    checkIntervalSeconds: number
    cooldownSeconds: number
    dailyReport: boolean
    defaultDeviceLimit: number
    enabled: boolean
    engineVersion: string
    ignoreDurationMinutes: number
    ignoredIps: string[]
    ignoredNodes: string[]
    ignoredUsers: string[]
    lastError: null | string
    lastScanAt: null | string
    logLevel: string
    mode: TLimiterMode
    sharedHwidHistoryDays: number
    sharedHwidMonitor: boolean
    softWarnings: boolean
    subnetGrouping: boolean
    subnetPrefixV4: number
    telegramNotifications: boolean
    thresholdWindowSeconds: number
    tolerance: number
    toleranceMultiplier: number
    trafficHeavyDays: number
    trafficHeavyGb: number
    trafficIgnoredNodes: string[]
    trafficMonitor: boolean
    trafficSpikeFactor: number
    trafficSpikeMinGb: number
    userCacheTtlSeconds: number
    violationThreshold: number
}

export const LIMITER_DEFAULTS: ILimiterSettings = {
    enabled: false,
    mode: 'manual',
    checkIntervalSeconds: 60,
    activeWindowSeconds: 120,
    tolerance: 1,
    toleranceMultiplier: 0,
    defaultDeviceLimit: 0,
    violationThreshold: 3,
    thresholdWindowSeconds: 3600,
    cooldownSeconds: 300,
    autoRestoreMinutes: 15,
    ignoreDurationMinutes: 360,
    userCacheTtlSeconds: 600,
    logLevel: 'info',
    softWarnings: false,
    subnetGrouping: false,
    subnetPrefixV4: 24,
    asnGrouping: false,
    trafficMonitor: false,
    trafficSpikeFactor: 10,
    trafficSpikeMinGb: 150,
    trafficHeavyGb: 200,
    trafficHeavyDays: 5,
    sharedHwidMonitor: false,
    sharedHwidHistoryDays: 30,
    dailyReport: false,
    telegramNotifications: true,
    ignoredNodes: [],
    trafficIgnoredNodes: [],
    ignoredUsers: [],
    ignoredIps: [],
    lastScanAt: null,
    lastError: null,
    engineVersion: '5.1.0'
}

export interface ILimiterUserState {
    ignored: boolean
    ignoredUntil: null | string
    permanentIgnore: boolean
    restoreAt: null | string
}

export interface ILimiterNodeSeen {
    last_seen?: string
    node_name?: string
    node_uuid?: string
}

export interface ILimiterIp {
    asn?: number
    asn_org?: string
    ip: string
    last_seen?: string
    node_name?: string
    node_uuid?: string
    nodes?: ILimiterNodeSeen[]
}

export interface ILimiterEvent {
    connectionCount: null | number
    createdAt: string
    deviceLimit: number
    eventType: string
    ips: ILimiterIp[]
    lastAction: null | {
        action: string
        createdAt: string
        message: string
        minutes: number
        source: string
        success: boolean
    }
    mode: TLimiterMode
    observedCount: number
    occurredAt: null | string
    payload: {
        data?: Record<string, unknown>
        evidence?: {
            Devices?: { Items: { App: string; Name: string; Seen: string }[] }
            Fetches?: {
                APPs?: number
                Apps: number
                ASNs: number
                IPs: number
                Rows: {
                    Apps: null | string[]
                    Count: number
                    IP: string
                    Online: boolean
                    Org: string
                }[]
                Total: number
            }
        }
        violation?: {
            asn_group_count?: number
            effective_limit?: number
            grouping_mode?: string
            subnet_count?: number
        }
    }
    state: ILimiterUserState | null
    stateAvailable: boolean
    subscriptionUrl: null | string
    uniqueIpCount: null | number
    userExists: boolean
    userId: null | string
    username: string
    userStatus: null | string
    uuid: string
    violations24h: null | number
}

export interface ILimiterStatus {
    installed: boolean
    lastCheck: null | string
    ready: boolean
    restoring: boolean
    running: boolean
}

export interface ILimiterSummary {
    count24h: number
    countWeek: number
    live: null | {
        heavyTraffic?: Record<string, unknown>
        lastCheck?: string
        violations?: {
            Count24h: number
            CountWeek: number
            Top: { Count: number; UserID: string; Username: string }[]
        }
    }
    liveAvailable: boolean
    users24h: number
}

export interface ILimiterAudit {
    action: string
    createdAt: string
    message: null | string
    minutes: number
    source: string
    success: boolean
    userId: string
    username: string
    uuid: string
}

export type TLimiterIgnoredUser = ILimiterUserState & {
    status: string
    userId: string
    username: string
}

export interface ILimiterCredentials {
    broken: boolean
    maxmindConfigured: boolean
    ownBotSaved: boolean
    panelChatId: string
    panelThreadId: string
    sharedBotAvailable: boolean
    sharedHwidSquadUuids: string[]
    telegramActive: boolean
    telegramAdminIds: string
    telegramChatId: string
    telegramThreadId: string
    useSharedBot: boolean
}

export interface ILimiterRuntimeItem {
    Display: string
    Key: string
    Overridden: boolean
    Title: string
}

export const eventTitle = (type: string): string =>
    ({
        violation_detected: wt('Device limit exceeded'),
        soft_violation_detected: wt('Warning'),
        traffic_spike: wt('Traffic spike'),
        traffic_heavy: wt('Heavy traffic'),
        shared_hwid: wt('Shared HWID'),
        daily_report: wt('Daily report')
    })[type] ?? type

export const actionTitle = (action: string): string =>
    ({
        drop: wt('Reset connections'),
        disable: wt('Disable for good'),
        disable_temp: wt('Disable for a while'),
        enable: wt('Enable subscription'),
        ignore: wt('Ignore for good'),
        ignore_temp: wt('Ignore for a while'),
        unignore: wt('Remove from exceptions')
    })[action] ?? action

export const sourceTitle = (source: string): string =>
    ({
        panel: wt('Panel'),
        telegram: 'Telegram',
        auto: wt('Automatically'),
        restore: wt('Block period ended')
    })[source] ?? source

export const locale = (): string =>
    (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru') ? 'ru-RU' : 'en-GB'

export function dateText(value: null | string | undefined): string {
    if (!value || Number.isNaN(Date.parse(value)) || value.startsWith('0001-')) return '—'
    return new Date(value).toLocaleString(locale(), {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    })
}

export function bytesText(value: unknown): string {
    const n = Number(value)
    if (!Number.isFinite(n)) return '—'
    if (n === 0) return wtUnits('0 B')
    const i = Math.min(4, Math.max(0, Math.floor(Math.log(n) / Math.log(1024))))
    const number = (n / 1024 ** i).toLocaleString(locale(), { maximumFractionDigits: 1 })
    return wtUnits(`${number} ${['B', 'KiB', 'MiB', 'GiB', 'TiB'][i]}`)
}

export const asRecord = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {}

export const asRows = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value) ? value.map(asRecord) : []

/** Текст ошибки сервера (он уже на языке панели) или общий. */
export function errorText(error: unknown): string {
    if (isAxiosError(error)) {
        const message = (error.response?.data as { message?: string | string[] } | undefined)
            ?.message
        if (Array.isArray(message)) return message.join(' ')
        if (message) return message
    }
    return wt('The request failed. Please try again.')
}

/** Подставить значения в фразу: fill(wt('Limit {limit}'), { limit: 3 }). */
export const fill = (text: string, values: Record<string, number | string>): string =>
    Object.entries(values).reduce(
        (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
        text
    )
