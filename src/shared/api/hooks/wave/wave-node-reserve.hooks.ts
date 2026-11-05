import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: резервные IP ноды, проверки доступности адресов и отметка «сервер белого списка». */

const verdictSchema = z.enum([
    'reachable',
    'russia_unreachable',
    'russia_partial',
    'port_unreachable',
    'unknown'
])

const checkSchema = z.object({
    uuid: z.string(),
    at: z.string(),
    ok: z.boolean(),
    verdict: verdictSchema,
    /** Частичная недоступность подтверждена повторной проверкой. */
    confirmed: z.boolean(),
    port: z.number(),
    ruOk: z.number(),
    ruTotal: z.number(),
    foreignOk: z.number(),
    foreignTotal: z.number(),
    link: z.string().nullable(),
    error: z.string().nullable()
})

const reserveSchema = z.object({
    address: z.string(),
    port: z.number().nullable(),
    addressIsIp: z.boolean(),
    items: z.array(
        z.object({
            ip: z.string(),
            check: checkSchema.nullable(),
            wasPrimaryUntil: z.string().nullable()
        })
    ),
    lastSwitch: z
        .object({
            at: z.string(),
            from: z.string(),
            to: z.string(),
            /** manual — вручную из окна; auto — само, по блокировке. */
            by: z.enum(['manual', 'auto']),
            user: z.string().nullable()
        })
        .nullable(),
    primaryCheck: checkSchema.nullable().default(null),
    /** «Переключать само». */
    auto: z.boolean(),
    autoTriedAt: z.string().nullable()
})

/** Точка Check-Host: страна, город, соединилась ли и за сколько. */
const pointSchema = z.object({
    country: z.string(),
    countryName: z.string().nullable(),
    city: z.string().nullable(),
    ok: z.boolean().nullable(),
    ms: z.number().nullable(),
    error: z.enum(['timeout', 'refused', 'unreachable', 'other']).nullable()
})

const portSchema = z.object({
    port: z.number(),
    verdict: verdictSchema,
    link: z.string().nullable(),
    error: z.string().nullable(),
    ruOk: z.number(),
    ruTotal: z.number(),
    foreignOk: z.number(),
    foreignTotal: z.number(),
    points: z.array(pointSchema)
})

/** Проверка адреса ноды целиком — для окна проверки и истории. */
const nodeCheckSchema = z.object({
    uuid: z.string(),
    nodeUuid: z.string(),
    address: z.string(),
    at: z.string(),
    source: z.enum(['manual', 'monitor', 'drop', 'down', 'reserve', 'auto']),
    verdict: verdictSchema,
    confirmed: z.boolean(),
    error: z.string().nullable(),
    /** Главный порт первым; 22 — если главный не отвечает нигде. */
    ports: z.array(portSchema)
})

const stepSchema = z.object({
    kind: z.enum(['node', 'host', 'dns', 'bs']),
    title: z.string(),
    detail: z.string(),
    ok: z.boolean().nullable(),
    error: z.string().nullable()
})

const planSchema = z.object({
    from: z.string(),
    to: z.string(),
    blocked: z.string().nullable(),
    /** DNS: подключён ли сервис записей и почему записи могли не прочитаться. */
    dns: z
        .object({ connected: z.boolean(), note: z.string().nullable() })
        .default({ connected: false, note: null }),
    /** Мосты BS Checker: подключён ли сервис и почему точки могли не прочитаться. */
    bs: z
        .object({ connected: z.boolean(), note: z.string().nullable() })
        .default({ connected: false, note: null }),
    steps: z.array(stepSchema)
})

export type TWaveReserve = z.infer<typeof reserveSchema>
export type TWaveReserveItem = TWaveReserve['items'][number]
export type TWaveReserveCheck = z.infer<typeof checkSchema>
export type TWaveSwitchPlan = z.infer<typeof planSchema>
export type TWaveNodeCheck = z.infer<typeof nodeCheckSchema>
export type TWaveCheckPoint = z.infer<typeof pointSchema>
export type TWaveCheckVerdict = z.infer<typeof verdictSchema>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const waveNodeReserveKey = (uuid: string) => ['wave', 'node-reserve', uuid] as const
export const waveNodeChecksKey = (uuid: string) => ['wave', 'node-checks', uuid] as const
export const WAVE_WHITELIST_KEY = ['wave', 'node-whitelist'] as const

export function useGetWaveNodeReserve(uuid: string) {
    return useQuery({
        queryKey: waveNodeReserveKey(uuid),
        queryFn: () => call(() => instance.get(`/api/wave/nodes/${uuid}/reserve`), reserveSchema)
    })
}

/** История проверок адресов ноды — новые сверху. */
export function useGetWaveNodeChecks(uuid: string, enabled = true) {
    return useQuery({
        queryKey: waveNodeChecksKey(uuid),
        enabled,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`/api/wave/nodes/${uuid}/checks`, { params: { limit: 20 } }),
                    z.object({ items: z.array(nodeCheckSchema) })
                )
            ).items
    })
}

/** Ноды, отмеченные как «сервер белого списка». */
export function useGetWaveWhitelist() {
    return useQuery({
        queryKey: WAVE_WHITELIST_KEY,
        queryFn: async () =>
            new Set(
                (
                    await call(
                        () => instance.get('/api/wave/nodes/whitelist'),
                        z.object({ uuids: z.array(z.string()) })
                    )
                ).uuids
            ),
        staleTime: 60_000
    })
}

const store = async (uuid: string, request: () => Promise<{ data: unknown }>) => {
    try {
        const value = await call(request, reserveSchema)
        queryClient.setQueryData(waveNodeReserveKey(uuid), value)
        return value
    } catch (error) {
        // Проверка не дала итога — сервер сказал почему, а попытка уже в истории: перечитываем вкладку.
        void queryClient.invalidateQueries({ queryKey: waveNodeReserveKey(uuid) })
        throw error
    } finally {
        // Проверка добавилась в историю — окно проверки перечитает её.
        void queryClient.invalidateQueries({ queryKey: waveNodeChecksKey(uuid) })
    }
}

export const waveNodeReserve = {
    add: (uuid: string, ip: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve`, { ip })),
    checkPrimary: (uuid: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve/check-primary`)),
    /** Проверить рабочий адрес сейчас — итог с подробностями (до полуминуты). */
    checkNow: async (uuid: string) => {
        const result = await call(
            () => instance.post(`/api/wave/nodes/${uuid}/checks`),
            z.object({ check: nodeCheckSchema.nullable(), reserve: reserveSchema })
        )
        queryClient.setQueryData(waveNodeReserveKey(uuid), result.reserve)
        await queryClient.invalidateQueries({ queryKey: waveNodeChecksKey(uuid) })
        return result.check
    },
    setAuto: (uuid: string, auto: boolean) =>
        store(uuid, () => instance.put(`/api/wave/nodes/${uuid}/reserve/auto`, { auto })),
    check: (uuid: string, ip: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve/check`, { ip })),
    remove: (uuid: string, ip: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve/remove`, { ip })),
    order: (uuid: string, ips: string[]) =>
        store(uuid, () => instance.put(`/api/wave/nodes/${uuid}/reserve/order`, { ips })),
    plan: (uuid: string, to: string) =>
        call(
            () => instance.get(`/api/wave/nodes/${uuid}/reserve/plan`, { params: { to } }),
            planSchema
        ),
    switchTo: async (uuid: string, to: string) => {
        const result = await call(
            () => instance.post(`/api/wave/nodes/${uuid}/reserve/switch`, { to }),
            z.object({ plan: planSchema, reserve: reserveSchema })
        )
        queryClient.setQueryData(waveNodeReserveKey(uuid), result.reserve)
        return result.plan
    },
    setWhitelist: async (uuid: string, whitelist: boolean) => {
        const result = await call(
            () => instance.put(`/api/wave/nodes/${uuid}/whitelist`, { whitelist }),
            z.object({ uuids: z.array(z.string()) })
        )
        queryClient.setQueryData(WAVE_WHITELIST_KEY, new Set(result.uuids))
    }
}
