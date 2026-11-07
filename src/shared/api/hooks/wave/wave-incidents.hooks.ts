import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { nodeCheckSchema } from './wave-node-reserve.hooks'
import { runSchema } from './wave-scenarios.hooks'

/** Wave: события по нодам (мониторинг) — лента, сводка, одно событие, пороги, графики ноды. */

export const WAVE_INCIDENT_KINDS = [
    'node_down',
    'node_blocked',
    'server_down',
    'cpu_high',
    'mem_high',
    'channel_high',
    'online_drop',
    'wave'
] as const

const stepSchema = z.object({
    at: z.string(),
    step: z.string(),
    tone: z.enum(['bad', 'good', 'info', 'warn', 'wave']),
    by: z.string().optional(),
    data: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional()
})

const incidentSchema = z.object({
    uuid: z.string(),
    nodeUuid: z.string().nullable(),
    nodeName: z.string().nullable(),
    kind: z.enum(WAVE_INCIDENT_KINDS),
    severity: z.enum(['crit', 'warn']),
    status: z.enum(['open', 'resolved']),
    details: z.record(z.string(), z.unknown()),
    timeline: z.array(stepSchema),
    groupKey: z.string().nullable(),
    groupName: z.string().nullable(),
    waveUuid: z.string().nullable(),
    openedAt: z.string(),
    resolvedAt: z.string().nullable(),
    resolvedBy: z.string().nullable(),
    /** Ушло ли сообщение в Telegram (номер сообщения). */
    telegram: z.object({ messageId: z.number() }).nullable().optional()
})

const listItemSchema = incidentSchema.extend({ members: z.array(incidentSchema).optional() })

const nodeNowSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    address: z.string(),
    countryCode: z.string(),
    providerName: z.string().nullable(),
    isConnected: z.boolean(),
    isDisabled: z.boolean(),
    lastStatusMessage: z.string().nullable(),
    online: z.number().nullable(),
    load: z.number().nullable(),
    memPercent: z.number().nullable(),
    uptimeSec: z.number().nullable(),
    xrayUptimeSec: z.number().nullable()
})

const settingsSchema = z.object({
    enabled: z.boolean(),
    downConfirmChecks: z.number(),
    downRecoveryChecks: z.number(),
    cpuEnabled: z.boolean(),
    cpuLoadPerCore: z.number(),
    memEnabled: z.boolean(),
    memPercent: z.number(),
    channelEnabled: z.boolean(),
    channelPercent: z.number(),
    resourceMinutes: z.number(),
    onlineEnabled: z.boolean(),
    onlineDropPercent: z.number(),
    onlineMin: z.number(),
    onlineConfirmChecks: z.number(),
    onlineRecoveryPercent: z.number(),
    waveEnabled: z.boolean(),
    waveMinNodes: z.number(),
    waveWindowMinutes: z.number(),
    blockingEnabled: z.boolean(),
    blockingPeriodHours: z.number(),
    blockingPort: z.number(),
    blockingOnDrop: z.boolean(),
    blockingConfirmPartial: z.boolean(),
    blockingOnDown: z.boolean(),
    reminderHours: z.number(),
    warnSilent: z.boolean(),
    repeatQuietMinutes: z.number(),
    timeZone: z.string()
})

const verdictTextSchema = z.object({
    level: z.enum(['bad', 'good', 'none', 'warn']),
    text: z.string()
})

/** Для блоков страницы события: проверки, что сделал сценарий, чего ждём до закрытия. */
const aroundSchema = {
    checks: z
        .object({
            /** Последняя проверка нынешнего адреса во время события. */
            current: nodeCheckSchema.nullable(),
            /** Та, по которой событие открылось, — если адрес с тех пор сменили. */
            opened: nodeCheckSchema.nullable(),
            history: z.number()
        })
        .optional(),
    dpi: z
        .object({
            id: z.string(),
            status: z.string(),
            mode: z.string(),
            source: z.string(),
            cost: z.number().nullable(),
            createdAt: z.string(),
            completedAt: z.string().nullable(),
            verdict: verdictTextSchema,
            points: z.array(
                z.object({
                    location: z.string(),
                    state: z.enum(['fail', 'ok', 'unknown']),
                    reason: z.string().nullable()
                })
            )
        })
        .nullable()
        .optional(),
    bs: z
        .object({
            id: z.string(),
            status: z.string(),
            createdAt: z.string(),
            verdict: verdictTextSchema
        })
        .nullable()
        .optional(),
    scenario: z
        .object({
            rule: runSchema.shape.rule.nullable(),
            runs: z.array(runSchema)
        })
        .optional(),
    whitelist: z.boolean().optional(),
    need: z
        .object({
            downChecks: z.number(),
            usual: z.number().nullable(),
            online: z.number().nullable(),
            below: z.number().nullable(),
            minutes: z.number()
        })
        .optional()
}

export type TWaveIncident = z.infer<typeof incidentSchema>
export type TWaveIncidentListItem = z.infer<typeof listItemSchema>
export type TWaveIncidentStep = z.infer<typeof stepSchema>
export type TWaveIncidentKind = TWaveIncident['kind']
export type TWaveNodeNow = z.infer<typeof nodeNowSchema>
export type TWaveMonitorSettings = z.infer<typeof settingsSchema>
export type TWaveIncidentFilter = 'active' | 'all' | 'resolved'

export const WAVE_INCIDENTS_KEY = ['wave', 'incidents'] as const

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return schema.parse(data)
    } catch (error) {
        return handleRequestError(error)
    }
}

export function useGetWaveIncidents(query: {
    filter: TWaveIncidentFilter
    node?: string
    q: string
    size: number
    start: number
}) {
    return useQuery({
        queryKey: [...WAVE_INCIDENTS_KEY, 'list', query],
        queryFn: async () =>
            (
                await call(
                    () =>
                        instance.get('/api/wave/incidents', {
                            params: {
                                filter: query.filter,
                                q: query.q || undefined,
                                node: query.node,
                                start: query.start,
                                size: query.size
                            }
                        }),
                    z.object({
                        response: z.object({
                            items: z.array(listItemSchema),
                            total: z.number()
                        })
                    })
                )
            ).response,
        placeholderData: keepPreviousData,
        refetchInterval: 15_000
    })
}

/** Сводка — и для счётчика в меню (раз в 30 с). */
export function useGetWaveIncidentsSummary() {
    return useQuery({
        queryKey: [...WAVE_INCIDENTS_KEY, 'summary'],
        queryFn: async () =>
            (
                await call(
                    () => instance.get('/api/wave/incidents/summary'),
                    z.object({
                        response: z.object({
                            active: z.number(),
                            week: z.number(),
                            autoResolved: z.number(),
                            manual: z.number()
                        })
                    })
                )
            ).response,
        refetchInterval: 30_000,
        retry: 1
    })
}

export function useGetWaveIncident(uuid: string | undefined) {
    return useQuery({
        queryKey: [...WAVE_INCIDENTS_KEY, 'one', uuid],
        enabled: !!uuid,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`/api/wave/incidents/${uuid}`),
                    z.object({
                        response: z.object({
                            incident: incidentSchema,
                            members: z.array(incidentSchema),
                            similar: z.array(incidentSchema),
                            node: nodeNowSchema.nullable(),
                            wave: incidentSchema.nullable(),
                            ...aroundSchema
                        })
                    })
                )
            ).response,
        refetchInterval: 15_000
    })
}

/** Закрыть, удалить, удалить завершённые — после действия обновляем всё про события. */
export function useWaveIncidentActions() {
    const client = useQueryClient()
    const refresh = () => client.invalidateQueries({ queryKey: WAVE_INCIDENTS_KEY })
    return {
        close: async (uuid: string) => {
            try {
                await instance.post(`/api/wave/incidents/${uuid}/close`)
            } catch (error) {
                handleRequestError(error)
            } finally {
                await refresh()
            }
        },
        remove: async (uuid: string) => {
            try {
                await instance.delete(`/api/wave/incidents/${uuid}`)
            } catch (error) {
                handleRequestError(error)
            } finally {
                await refresh()
            }
        },
        removeResolved: async () => {
            try {
                await instance.post('/api/wave/incidents/actions/delete-resolved')
            } catch (error) {
                handleRequestError(error)
            } finally {
                await refresh()
            }
        }
    }
}

export const WAVE_MONITOR_SETTINGS_KEY = ['wave', 'monitoring', 'settings'] as const

export function useGetWaveMonitorSettings() {
    return useQuery({
        queryKey: WAVE_MONITOR_SETTINGS_KEY,
        queryFn: async () =>
            (
                await call(
                    () => instance.get('/api/wave/monitoring/settings'),
                    z.object({ response: settingsSchema })
                )
            ).response
    })
}

export async function saveWaveMonitorSettings(
    values: Partial<TWaveMonitorSettings>
): Promise<TWaveMonitorSettings> {
    return (
        await call(
            () => instance.put('/api/wave/monitoring/settings', values),
            z.object({ response: settingsSchema })
        )
    ).response
}

const pointSchema = z.object({
    at: z.string(),
    load: z.number().nullable(),
    memPercent: z.number().nullable(),
    online: z.number(),
    rxBps: z.number().nullable(),
    txBps: z.number().nullable(),
    upPercent: z.number()
})

export type TWaveNodeMetricPoint = z.infer<typeof pointSchema>

export function useGetWaveNodeMetrics(uuid: string | undefined, period: '1h' | '7d' | '24h') {
    return useQuery({
        queryKey: ['wave', 'node-metrics', uuid, period],
        enabled: !!uuid,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`/api/wave/nodes/${uuid}/metrics`, { params: { period } }),
                    z.object({
                        response: z.object({ period: z.string(), points: z.array(pointSchema) })
                    })
                )
            ).response.points,
        refetchInterval: 60_000
    })
}
