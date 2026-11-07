import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: DPI Checker — проверки нод из России и других стран, расписание, инструменты, ключ VLESS. */

export const DPI_LOCATIONS = ['russia', 'china', 'iran', 'turkmenistan'] as const
export type TDpiLocation = (typeof DPI_LOCATIONS)[number]

const pointSchema = z.object({
    location: z.string(),
    popId: z.number().nullable(),
    accessible: z.boolean().nullable(),
    state: z.enum(['ok', 'fail', 'unknown']),
    reason: z.string().nullable(),
    latency: z.number().nullable(),
    tls: z.object({ ok: z.number(), of: z.number() }).nullable(),
    throttled: z.object({ ok: z.number(), of: z.number() }).nullable(),
    port80: z.boolean().nullable()
})

const checkSchema = z.object({
    id: z.string(),
    mode: z.string(),
    status: z.string(),
    createdAt: z.string(),
    completedAt: z.string().nullable(),
    cost: z.number().nullable(),
    refunded: z.boolean(),
    total: z.number(),
    success: z.number().nullable(),
    unknown: z.number(),
    progress: z.object({ done: z.number(), total: z.number(), percent: z.number() }).nullable(),
    source: z.string().nullable(),
    location: z.string(),
    results: z.array(pointSchema),
    node: z.object({ uuid: z.string(), name: z.string() }).nullable(),
    /** Запущена из этой панели: вручную или по расписанию. */
    panel: z.enum(['manual', 'scenario', 'schedule']).nullable()
})

const popSchema = z.object({ id: z.number(), name: z.string(), provider: z.string() })

const scheduleSchema = z.object({
    enabled: z.boolean(),
    lastError: z.string().nullable(),
    minutes: z.number(),
    nextAt: z.string().nullable(),
    nodes: z.array(z.string()),
    pops: z.array(z.number())
})

const overviewSchema = z
    .object({
        checks: z.array(checkSchema),
        pops: z.array(popSchema),
        balance: z.string().nullable(),
        prices: z
            .object({
                ipPop: z.number(),
                ipResource: z.number(),
                vpnPop: z.number(),
                vpnResource: z.number()
            })
            .nullable(),
        probePrice: z.object({ fixed: z.number(), perGb: z.number() }).nullable(),
        optimal: z.number(),
        schedule: scheduleSchema,
        month: z.object({ count: z.number(), spent: z.number() }).nullable()
    })
    .nullable()

const estimateSchema = z.object({
    cost: z.number(),
    balance: z.number().nullable(),
    affordable: z.boolean(),
    minutes: z.number().nullable(),
    pops: z.number()
})

const keyUserSchema = z.object({
    username: z.string().nullable(),
    error: z.string().nullable(),
    nodes: z.array(
        z.object({
            uuid: z.string(),
            name: z.string(),
            host: z.string().nullable(),
            reason: z.string().nullable(),
            ipOnly: z.boolean()
        })
    )
})

const keyPreviewSchema = z.object({
    username: z.string(),
    host: z.string(),
    address: z.string(),
    port: z.number(),
    shared: z.boolean(),
    preview: z.string()
})

const rknSchema = z.object({
    address: z.string(),
    blocked: z.boolean(),
    subnet: z.string().nullable(),
    domain: z.boolean(),
    network: z.string().nullable(),
    refreshedAt: z.string().nullable()
})

const scanSchema = z.object({ id: z.string(), status: z.string() })
const hostSchema = z.object({ ip: z.string(), domain: z.string(), note: z.string() })
const noisySchema = z.object({
    id: z.string(),
    status: z.string(),
    cidr: z.string().nullable(),
    count: z.number(),
    bad: z.array(hostSchema),
    foreign: z.array(hostSchema),
    vpn: z.array(hostSchema),
    groups: z.array(z.object({ label: z.string(), count: z.number() }))
})
const probeSchema = z.object({
    id: z.string(),
    status: z.string(),
    cidr: z.string().nullable(),
    verdict: z.string().nullable(),
    blocked: z.number().nullable(),
    tested: z.number().nullable(),
    cost: z.number(),
    ips: z.array(
        z.object({
            ip: z.string(),
            domain: z.string(),
            open: z.number(),
            closed: z.number(),
            total: z.number()
        })
    ),
    error: z.string().nullable()
})

export type TDpiCheck = z.infer<typeof checkSchema>
export type TDpiPoint = z.infer<typeof pointSchema>
export type TDpiPop = z.infer<typeof popSchema>
export type TDpiSchedule = z.infer<typeof scheduleSchema>
export type TDpiOverview = NonNullable<z.infer<typeof overviewSchema>>
export type TDpiEstimate = z.infer<typeof estimateSchema>
export type TDpiKeyUser = z.infer<typeof keyUserSchema>
export type TDpiKeyPreview = z.infer<typeof keyPreviewSchema>
export type TDpiRkn = z.infer<typeof rknSchema>
export type TDpiNoisy = z.infer<typeof noisySchema>
export type TDpiProbe = z.infer<typeof probeSchema>

export interface IDpiRunBody {
    key?: string
    location?: TDpiLocation
    mode: 'ip' | 'vpn'
    nodeUuid: string
    popIds: number[]
}

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

const BASE = '/api/wave/integrations/dpi'
export const WAVE_DPI_KEY = ['wave', 'integrations', 'dpi'] as const

/** Обзор; пока проверка идёт — каждые 5 секунд (сервер сам держит его 5–15 секунд). */
export function useGetWaveDpi(enabled = true) {
    return useQuery({
        queryKey: WAVE_DPI_KEY,
        enabled,
        queryFn: () => call(() => instance.get(BASE), overviewSchema),
        refetchInterval: (query) =>
            query.state.data?.checks.some((check) =>
                ['pending', 'active', 'running'].includes(check.status)
            )
                ? 5_000
                : 30_000
    })
}

/** Одна проверка — пока идёт, каждые 5 секунд. */
export function useGetWaveDpiCheck(id: null | string) {
    return useQuery({
        queryKey: [...WAVE_DPI_KEY, 'check', id],
        enabled: !!id,
        queryFn: () => call(() => instance.get(`${BASE}/checks/${id}`), checkSchema),
        // Пока идёт — каждые 5 секунд. Ошибка с самого начала (неверный номер, сервис не ответил) — не опрашивать;
        // сбой посреди идущей проверки — опрашивать дальше, иначе окно застынет на «Идёт».
        refetchInterval: (query) => {
            const { data, status } = query.state
            if (status === 'error' && !data) return false
            return ['pending', 'active', 'running'].includes(data?.status ?? 'pending')
                ? 5_000
                : false
        }
    })
}

export function useGetWaveDpiPops(location: TDpiLocation, enabled: boolean) {
    return useQuery({
        queryKey: [...WAVE_DPI_KEY, 'pops', location],
        enabled,
        queryFn: () =>
            call(
                () => instance.get(`${BASE}/pops`, { params: { location } }),
                z.object({ pops: z.array(popSchema), optimal: z.number() })
            ),
        staleTime: 600_000
    })
}

export function useGetWaveDpiKeyUser(enabled = true) {
    return useQuery({
        queryKey: [...WAVE_DPI_KEY, 'key-user'],
        enabled,
        queryFn: () => call(() => instance.get(`${BASE}/key-user`), keyUserSchema),
        staleTime: 60_000
    })
}

export function useGetWaveDpiKeyPreview(nodeUuid: null | string, enabled: boolean) {
    return useQuery({
        queryKey: [...WAVE_DPI_KEY, 'key', nodeUuid],
        enabled: enabled && !!nodeUuid,
        queryFn: () => call(() => instance.get(`${BASE}/key/${nodeUuid}`), keyPreviewSchema),
        retry: false,
        staleTime: 60_000
    })
}

/** Метка тела для кэша: ключ VLESS в ключ кэша не кладём — только его длину и короткую свёртку. */
const bodyTag = (body: IDpiRunBody) => {
    const { key, ...rest } = body
    if (!key) return rest
    let hash = 0
    for (let index = 0; index < key.length; index++)
        hash = (Math.imul(31, hash) + key.charCodeAt(index)) | 0
    return { ...rest, key: `${key.length}:${hash}` }
}

/** Цена до запуска — бесплатно; сервер спрашивает у самого DPI Checker. */
export function useGetWaveDpiEstimate(body: IDpiRunBody | null) {
    return useQuery({
        queryKey: [...WAVE_DPI_KEY, 'estimate', body ? bodyTag(body) : null],
        enabled: !!body,
        queryFn: () => call(() => instance.post(`${BASE}/estimate`, body), estimateSchema),
        retry: false,
        staleTime: 60_000
    })
}

const refresh = () => queryClient.invalidateQueries({ queryKey: WAVE_DPI_KEY })

export const waveDpi = {
    start: async (body: IDpiRunBody & { requestId: string }) => {
        const check = await call(() => instance.post(`${BASE}/checks`, body), checkSchema)
        // Окно итога открывается сразу, обзор обновится следом.
        void refresh()
        return check
    },
    cancel: async (id: string) => {
        const result = await call(
            () => instance.post(`${BASE}/checks/${id}/cancel`),
            z.object({ refunded: z.number() })
        )
        await refresh()
        return result
    },
    setSchedule: async (value: {
        enabled: boolean
        minutes: number
        nodes: string[]
        pops: number[]
    }) => {
        const schedule = await call(() => instance.put(`${BASE}/schedule`, value), scheduleSchema)
        await refresh()
        return schedule
    },
    setKeyUser: async (username: null | string) => {
        const result = await call(
            () => instance.put(`${BASE}/key-user`, { username }),
            keyUserSchema
        )
        queryClient.setQueryData([...WAVE_DPI_KEY, 'key-user'], result)
        await queryClient.invalidateQueries({ queryKey: [...WAVE_DPI_KEY, 'key'] })
        return result
    },
    rkn: (nodeUuid: string) => call(() => instance.get(`${BASE}/tools/rkn/${nodeUuid}`), rknSchema),
    noisyQuota: () =>
        call(
            () => instance.get(`${BASE}/tools/noisy/quota`),
            z.object({
                left: z.number().nullable(),
                limit: z.number().nullable(),
                unlimited: z.boolean()
            })
        ),
    noisyStart: (nodeUuid: string) =>
        call(() => instance.post(`${BASE}/tools/noisy`, { nodeUuid }), scanSchema),
    noisy: (id: string) => call(() => instance.get(`${BASE}/tools/noisy/${id}`), noisySchema),
    probeStart: async (nodeUuid: string, requestId: string) => {
        const scan = await call(
            () => instance.post(`${BASE}/tools/probe`, { nodeUuid, requestId }),
            scanSchema
        )
        void refresh()
        return scan
    },
    probe: (id: string) => call(() => instance.get(`${BASE}/tools/probe/${id}`), probeSchema)
}
