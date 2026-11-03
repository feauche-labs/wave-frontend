import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: резервные IP ноды и отметка «сервер белого списка». */

const checkSchema = z.object({
    at: z.string(),
    ok: z.boolean(),
    verdict: z.enum([
        'reachable',
        'russia_unreachable',
        'russia_partial',
        'port_unreachable',
        'unknown'
    ]),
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
        .object({ at: z.string(), from: z.string(), to: z.string(), by: z.string().nullable() })
        .nullable(),
    primaryCheck: checkSchema.nullable().default(null)
})

const stepSchema = z.object({
    kind: z.enum(['node', 'host']),
    title: z.string(),
    detail: z.string(),
    ok: z.boolean().nullable(),
    error: z.string().nullable()
})

const planSchema = z.object({
    from: z.string(),
    to: z.string(),
    blocked: z.string().nullable(),
    steps: z.array(stepSchema)
})

export type TWaveReserve = z.infer<typeof reserveSchema>
export type TWaveReserveItem = TWaveReserve['items'][number]
export type TWaveReserveCheck = z.infer<typeof checkSchema>
export type TWaveSwitchPlan = z.infer<typeof planSchema>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const waveNodeReserveKey = (uuid: string) => ['wave', 'node-reserve', uuid] as const
export const WAVE_WHITELIST_KEY = ['wave', 'node-whitelist'] as const

export function useGetWaveNodeReserve(uuid: string) {
    return useQuery({
        queryKey: waveNodeReserveKey(uuid),
        queryFn: () => call(() => instance.get(`/api/wave/nodes/${uuid}/reserve`), reserveSchema)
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
    const value = await call(request, reserveSchema)
    queryClient.setQueryData(waveNodeReserveKey(uuid), value)
    return value
}

export const waveNodeReserve = {
    add: (uuid: string, ip: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve`, { ip })),
    checkPrimary: (uuid: string) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/reserve/check-primary`)),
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
