import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'
import { waveNodeReserveKey } from './wave-node-reserve.hooks'

/**
 * Wave: сценарии — таблица «событие × шаг» для всех нод, свои правила нод, журнал попыток и «Вернуть сейчас».
 * Шаги выполняет сервер (планировщик); здесь — настройки и что уже сделано.
 */

export const WAVE_SCENARIO_TRIGGERS = [
    'node_down',
    'node_blocked',
    'server_down',
    'online_drop',
    'overload'
] as const
export const WAVE_SCENARIO_STEPS = ['dpi', 'reserve', 'disable', 'rename'] as const

const triggerSchema = z.enum(WAVE_SCENARIO_TRIGGERS)
const stepsSchema = z.object({
    dpi: z.boolean(),
    reserve: z.boolean(),
    disable: z.boolean(),
    rename: z.boolean()
})

const rowSchema = z.object({ hold: z.number(), guard: z.boolean(), steps: stepsSchema })
const nameSchema = z.object({
    mode: z.enum(['append', 'prepend', 'replace']),
    text: z.string(),
    keepFlag: z.boolean()
})

const settingsSchema = z.object({
    rows: z.object({
        node_down: rowSchema,
        node_blocked: rowSchema,
        server_down: rowSchema,
        online_drop: rowSchema,
        overload: rowSchema
    }),
    restore: z.boolean(),
    skipWave: z.boolean(),
    brake: z.boolean(),
    dpi: z.object({ everyHours: z.number(), dailyUsd: z.number(), gate: z.boolean() }),
    reserve: z.object({ everyHours: z.number(), dns: z.boolean() }),
    name: nameSchema
})

const rulesSchema = z.object({
    rows: z.object({
        node_down: rowSchema.optional(),
        node_blocked: rowSchema.optional(),
        server_down: rowSchema.optional(),
        online_drop: rowSchema.optional(),
        overload: rowSchema.optional()
    }),
    name: nameSchema.nullable()
})

const runStepSchema = z.object({
    at: z.string(),
    step: z.enum(['check', 'restore', 'dpi', 'reserve', 'disable', 'rename']),
    tone: z.enum(['bad', 'info', 'ok', 'wait', 'warn']),
    code: z.string(),
    result: z.enum(['fail', 'ok', 'partial', 'stop']).optional(),
    data: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional()
})

export const runSchema = z.object({
    uuid: z.string(),
    incidentUuid: z.string(),
    nodeUuid: z.string(),
    nodeName: z.string(),
    kind: z.string(),
    trigger: triggerSchema,
    rule: rowSchema.extend({ own: z.boolean(), name: nameSchema }),
    status: z.enum(['cancelled', 'done', 'running', 'waiting']),
    stage: z.string(),
    outcome: z.enum(['failed', 'ok', 'partial', 'skipped']).nullable(),
    steps: z.array(runStepSchema),
    dueAt: z.string(),
    restore: z.enum(['held', 'kept', 'none', 'restored']),
    restoredAt: z.string().nullable(),
    restoredBy: z.string().nullable(),
    createdAt: z.string(),
    finishedAt: z.string().nullable(),
    holds: z
        .array(
            z.object({
                hostName: z.string(),
                field: z.enum(['disabled', 'remark']),
                after: z.string(),
                others: z.number()
            })
        )
        .optional()
})

const runsSchema = z.object({ items: z.array(runSchema), total: z.number() })

const overviewSchema = z.object({
    settings: settingsSchema,
    nodes: z.array(
        z.object({
            uuid: z.string(),
            name: z.string(),
            countryCode: z.string(),
            rules: rulesSchema.nullable()
        })
    ),
    /** Шаг «По ключу» сработает, только если DPI Checker подключён и задан пользователь для ключей. */
    dpi: z.object({ connected: z.boolean(), keyUser: z.boolean() }),
    runs: runsSchema
})

const nodeSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    countryCode: z.string(),
    addressIsIp: z.boolean(),
    reserves: z.number(),
    rules: rulesSchema.nullable(),
    hosts: z.object({
        own: z.array(
            z.object({
                uuid: z.string(),
                name: z.string(),
                disabled: z.boolean(),
                /** Имя до сценария, если сейчас его держит сценарий. */
                original: z.string().nullable().default(null),
                /** Отключён сценарием (а не вручную). */
                heldDisabled: z.boolean().default(false)
            })
        ),
        shared: z.array(
            z.object({ uuid: z.string(), name: z.string(), nodes: z.array(z.string()) })
        )
    }),
    runs: runsSchema
})

export type TWaveScenarioTrigger = z.infer<typeof triggerSchema>
export type TWaveScenarioStep = (typeof WAVE_SCENARIO_STEPS)[number]
export type TWaveScenarioRow = z.infer<typeof rowSchema>
export type TWaveScenarioName = z.infer<typeof nameSchema>
export type TWaveScenarioSettings = z.infer<typeof settingsSchema>
export type TWaveScenarioRules = z.infer<typeof rulesSchema>
export type TWaveScenarioRun = z.infer<typeof runSchema>
export type TWaveScenarioRunStep = z.infer<typeof runStepSchema>
export type TWaveScenarioOverview = z.infer<typeof overviewSchema>
export type TWaveScenarioNode = z.infer<typeof nodeSchema>

export const WAVE_SCENARIOS_KEY = ['wave', 'scenarios'] as const
const nodeKey = (uuid: string) => [...WAVE_SCENARIOS_KEY, 'node', uuid] as const

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export function useGetWaveScenarios() {
    return useQuery({
        queryKey: [...WAVE_SCENARIOS_KEY, 'overview'],
        queryFn: () => call(() => instance.get('/api/wave/scenarios'), overviewSchema),
        // Последние срабатывания — свежие, пока страница открыта.
        refetchInterval: 20_000
    })
}

export function useGetWaveScenarioNode(uuid: null | string) {
    return useQuery({
        queryKey: nodeKey(uuid ?? ''),
        enabled: !!uuid,
        queryFn: () => call(() => instance.get(`/api/wave/scenarios/nodes/${uuid}`), nodeSchema)
    })
}

/** Журнал попыток (без отменённых), новые сверху. */
export function useGetWaveScenarioRuns(query: {
    enabled?: boolean
    node?: string
    size: number
    start: number
}) {
    return useQuery({
        queryKey: [...WAVE_SCENARIOS_KEY, 'runs', query.node ?? null, query.start, query.size],
        enabled: query.enabled ?? true,
        queryFn: () =>
            call(
                () =>
                    instance.get('/api/wave/scenarios/runs', {
                        params: { node: query.node, start: query.start, size: query.size }
                    }),
                runsSchema
            ),
        placeholderData: keepPreviousData,
        refetchInterval: 20_000
    })
}

const refresh = async (nodeUuid?: string) => {
    await queryClient.invalidateQueries({ queryKey: WAVE_SCENARIOS_KEY })
    // «Переключать само» во вкладке «Резервные IP» — это строка сценария.
    if (nodeUuid) await queryClient.invalidateQueries({ queryKey: waveNodeReserveKey(nodeUuid) })
}

export const waveScenarios = {
    save: async (settings: TWaveScenarioSettings) => {
        const value = await call(
            () => instance.put('/api/wave/scenarios', settings),
            settingsSchema
        )
        await refresh()
        return value
    },
    /** Свои правила ноды целиком: строки, которых нет, — «как у всех»; name: null — имя как у всех. */
    saveNode: async (uuid: string, rules: TWaveScenarioRules) => {
        const value = await call(
            () => instance.put(`/api/wave/scenarios/nodes/${uuid}`, rules),
            nodeSchema
        )
        queryClient.setQueryData(nodeKey(uuid), value)
        await refresh(uuid)
        return value
    },
    removeNode: async (uuid: string) => {
        const value = await call(
            () => instance.delete(`/api/wave/scenarios/nodes/${uuid}`),
            nodeSchema
        )
        queryClient.setQueryData(nodeKey(uuid), value)
        await refresh(uuid)
        return value
    },
    /** «Вернуть сейчас»: хосты включить, имена вернуть; сценарий не трогает ноду до конца события. */
    restore: async (runUuid: string) => {
        const value = await call(
            () => instance.post(`/api/wave/scenarios/runs/${runUuid}/restore`),
            runSchema.nullable()
        )
        await refresh()
        // Страница события (ключ событий; без импорта — их схема сама берёт схему попытки отсюда).
        await queryClient.invalidateQueries({ queryKey: ['wave', 'incidents'] })
        return value
    }
}
