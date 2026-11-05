import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: BS Checker — проходит ли нода белые списки мобильных операторов (проверка с базовых станций), мосты:
 * аренда TCP/UDP и точки WebSocket.
 */

const unitSchema = z.object({
    op_key: z.string(),
    operator: z.string(),
    name: z.string(),
    region: z.string(),
    region_code: z.string(),
    dpi: z.string(),
    channel_state: z.string(),
    probeable: z.boolean()
})

const accountSchema = z.object({
    balanceCredits: z.number(),
    bonusCredits: z.number(),
    totalCredits: z.number(),
    tier: z.string(),
    tierExpiresAt: z.string().nullable()
})

const workspaceSchema = z
    .object({
        account: accountSchema,
        units: z.array(unitSchema),
        unitsError: z.string().nullable()
    })
    .nullable()

const rowSchema = z.object({
    unit: z.string(),
    operator: z.string(),
    region: z.string(),
    dpi: z.string(),
    tcp: z.boolean().nullable(),
    icmp: z.boolean().nullable(),
    tcpIsTls: z.boolean(),
    sni: z.boolean().nullable(),
    latency: z.number().nullable(),
    dnsFail: z.boolean(),
    error: z.string().nullable()
})

const runSchema = z.object({
    id: z.string(),
    status: z.enum(['ready', 'running', 'done', 'uncertain', 'failed']),
    target: z.string(),
    node: z.object({ uuid: z.string(), name: z.string() }).nullable(),
    sniHost: z.string().nullable(),
    operators: z.array(z.string()),
    estimatedCredits: z.number(),
    costCredits: z.number().nullable(),
    refundedCredits: z.number().nullable(),
    skippedCount: z.number(),
    rows: z.array(rowSchema),
    error: z.string().nullable(),
    createdAt: z.string(),
    completedAt: z.string().nullable()
})

const previewSchema = z.object({
    id: z.string(),
    costCredits: z.number(),
    fullCredits: z.number().nullable(),
    discountPct: z.number().nullable(),
    levelName: z.string().nullable(),
    units: z.array(z.string()),
    expiresAt: z.string()
})

const connectionSchema = z.object({
    tag: z.string(),
    protocol: z.string(),
    security: z.string().nullable(),
    network: z.string().nullable(),
    port: z.number(),
    names: z.array(z.string())
})

const connectionsSchema = z.object({
    node: z.object({ uuid: z.string(), name: z.string(), address: z.string() }),
    items: z.array(connectionSchema),
    primary: z.string().nullable()
})

const nodeRefSchema = z.object({ uuid: z.string(), name: z.string() }).nullable()

const rentalSchema = z.object({
    id: z.string(),
    endpoint: z.string(),
    proto: z.enum(['tcp', 'udp']),
    status: z.string(),
    label: z.string().nullable().optional(),
    expires_at: z.string().nullable(),
    targets: z.array(
        z.object({
            host: z.string(),
            port: z.number(),
            weight: z.number(),
            backup: z.boolean(),
            node: nodeRefSchema
        })
    ),
    traffic: z.object({
        unlimited: z.boolean(),
        quota_gb: z.number().nullable(),
        used_gb: z.number(),
        left_gb: z.number().nullable(),
        used_pct: z.number().nullable()
    }),
    config: z.object({
        desired_version: z.number(),
        applied_version: z.number(),
        in_sync: z.boolean(),
        node_online: z.boolean()
    }),
    health: z.object({
        up: z.boolean().nullable(),
        active: z.string().nullable(),
        checked_at: z.string().nullable(),
        primary_rtt_ms: z.number().nullable().optional(),
        backup_rtt_ms: z.number().nullable().optional()
    }),
    can_check: z.boolean()
})

const wsSchema = z.object({
    id: z.string(),
    name: z.string(),
    label: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
    state: z.string(),
    mbit: z.number().nullable().optional(),
    traffic: z.object({ used_gb: z.number().nullable().optional() }).nullable().optional(),
    expires_at: z.string().nullable().optional(),
    autorenew: z
        .object({ enabled: z.boolean(), days: z.number().nullable().optional() })
        .nullable()
        .optional(),
    applied: z.boolean().nullable().optional(),
    ready: z.boolean().nullable().optional(),
    issue: z.string().nullable().optional(),
    balancing: z.string().nullable().optional(),
    health_check: z.string().nullable().optional(),
    exits: z.array(
        z.object({
            host: z.string(),
            ip: z.string().nullable().optional(),
            port: z.number(),
            weight: z.number().nullable().optional(),
            max_connections: z.number().nullable().optional(),
            backup: z.boolean(),
            enabled: z.boolean(),
            state: z.string().nullable().optional(),
            hint: z.string().nullable().optional(),
            key: z.string(),
            node: nodeRefSchema
        })
    ),
    bridges: z.array(z.string()),
    bridges_changed_at: z.string().nullable().optional(),
    cert: z
        .object({
            issued: z.union([z.string(), z.boolean()]).nullable().optional(),
            expires_at: z.string().nullable().optional()
        })
        .nullable()
        .optional()
})

const pointsSchema = z.object({
    rentals: z.array(rentalSchema),
    ws: z.array(wsSchema),
    unreadable: z.number(),
    errors: z.object({ rentals: z.string().nullable(), ws: z.string().nullable() })
})

const commandsSchema = z.union([
    z.string(),
    z.looseObject({
        nftables: z.string().nullable().optional(),
        ufw: z.string().nullable().optional(),
        firewalld: z.string().nullable().optional(),
        outside: z.string().nullable().optional()
    })
])

const connectSchema = z.looseObject({
    id: z.string(),
    name: z.string(),
    address: z.string().nullable().optional(),
    host: z
        .looseObject({
            address: z.string().nullable().optional(),
            port: z.number().nullable().optional(),
            security: z.string().nullable().optional(),
            network: z.string().nullable().optional(),
            sni: z.string().nullable().optional(),
            host: z.string().nullable().optional(),
            path: z.string().nullable().optional(),
            alpn: z
                .union([z.string(), z.array(z.string())])
                .nullable()
                .optional(),
            fingerprint: z.string().nullable().optional(),
            mux: z.unknown().optional()
        })
        .nullable()
        .optional(),
    inbound_ready: z.boolean().nullable().optional(),
    inbound_wait: z.string().nullable().optional(),
    inbound_port: z.number().nullable().optional(),
    inbound: z.unknown().optional(),
    bridges: z.array(z.string()),
    firewall: z
        .looseObject({
            ips: z.array(z.string()),
            by_port: z.array(
                z.looseObject({
                    port: z.number(),
                    ufw: z.string().nullable().optional(),
                    nftables: z.string().nullable().optional(),
                    check: commandsSchema.nullable().optional(),
                    rollback: commandsSchema.nullable().optional(),
                    allow: commandsSchema.nullable().optional()
                })
            )
        })
        .nullable()
        .optional(),
    cert: z
        .looseObject({
            issued: z.union([z.string(), z.boolean()]).nullable().optional(),
            expires_at: z.string().nullable().optional(),
            names: z.array(z.string()).nullable().optional()
        })
        .nullable()
        .optional()
})

const exitInputSchema = z.object({
    host: z.string(),
    port: z.number(),
    weight: z.number().optional(),
    max_connections: z.number().nullable().optional(),
    backup: z.boolean().optional(),
    enabled: z.boolean().optional()
})

const changeSchema = z.object({
    id: z.string(),
    kind: z.enum(['rental', 'ws']),
    pointId: z.string(),
    before: z.array(exitInputSchema),
    after: z.array(exitInputSchema),
    expiresAt: z.string()
})

const changeResultSchema = z.object({
    status: z.enum(['submitted', 'uncertain']),
    changed: z.boolean().nullable(),
    applied: z.boolean().nullable(),
    version: z.number().nullable(),
    warnings: z.array(z.string())
})

const verifySchema = z.object({
    done: z.boolean(),
    applied: z.boolean().nullable(),
    total: z.number(),
    working: z.number(),
    pending: z.number(),
    failing: z.array(z.string()),
    exits: z.array(
        z.object({
            host: z.string(),
            port: z.number(),
            backup: z.boolean(),
            state: z.string(),
            hint: z.string().nullable()
        })
    )
})

const historyItemSchema = z.object({
    at: z.string(),
    tone: z.string(),
    title: z.string(),
    detail: z.string().nullable(),
    by: z.string().nullable()
})

const rentalCheckSchema = z.object({
    id: z.string(),
    status: z.string(),
    results: z.array(
        z.object({
            role: z.string(),
            ip: z.string(),
            port: z.number(),
            backup: z.boolean(),
            ok: z.boolean().nullable(),
            rtt_ms: z.number().nullable().optional(),
            err: z.string().nullable().optional(),
            text: z.string().nullable().optional()
        })
    )
})

export type TBsUnit = z.infer<typeof unitSchema>
export type TBsAccount = z.infer<typeof accountSchema>
export type TBsWorkspace = NonNullable<z.infer<typeof workspaceSchema>>
export type TBsRow = z.infer<typeof rowSchema>
export type TBsRun = z.infer<typeof runSchema>
export type TBsPreview = z.infer<typeof previewSchema>
export type TBsConnection = z.infer<typeof connectionSchema>
export type TBsConnections = z.infer<typeof connectionsSchema>
export type TBsRental = z.infer<typeof rentalSchema>
export type TBsWs = z.infer<typeof wsSchema>
export type TBsPoints = z.infer<typeof pointsSchema>
export type TBsConnect = z.infer<typeof connectSchema>
export type TBsChange = z.infer<typeof changeSchema>
export type TBsChangeResult = z.infer<typeof changeResultSchema>
export type TBsVerify = z.infer<typeof verifySchema>
export type TBsHistoryItem = z.infer<typeof historyItemSchema>
export type TBsRentalCheck = z.infer<typeof rentalCheckSchema>

export interface IBsPreviewBody {
    host: string
    icmp: boolean
    nodeUuid?: string
    operators: string[]
    port: number
    sniHost?: string
    tcp: boolean
}

export interface IBsTargetInput {
    backup: boolean
    host: string
    port: number
    weight: number
}

export interface IBsExitInput {
    backup: boolean
    enabled: boolean
    host: string
    max_connections: null | number
    port: number
    weight: number
}

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

const BASE = '/api/wave/integrations/bschecker'
export const WAVE_BS_KEY = ['wave', 'integrations', 'bschecker'] as const

/** Баланс и точки проверки; не подключено — null. */
export function useGetWaveBs(enabled = true) {
    return useQuery({
        queryKey: WAVE_BS_KEY,
        enabled,
        queryFn: () => call(() => instance.get(BASE), workspaceSchema),
        staleTime: 30_000
    })
}

/** История запусков; пока проверка идёт — каждые 5 секунд. */
export function useGetWaveBsHistory(enabled = true) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'history'],
        enabled,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/history`),
                    z.object({ runs: z.array(runSchema) })
                )
            ).runs,
        refetchInterval: (query) =>
            query.state.data?.some((run) => run.status === 'running') ? 5_000 : false
    })
}

export function useGetWaveBsRun(id: null | string) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'run', id],
        enabled: !!id,
        queryFn: () => call(() => instance.get(`${BASE}/runs/${id}`), runSchema),
        retry: false
    })
}

/** Подключения ноды (порт и имена SNI из профиля) — для формы проверки. */
export function useGetWaveBsConnections(nodeUuid: null | string) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'connections', nodeUuid],
        enabled: !!nodeUuid,
        queryFn: () =>
            call(() => instance.get(`${BASE}/nodes/${nodeUuid}/connections`), connectionsSchema),
        staleTime: 60_000,
        retry: false
    })
}

/** Мосты: аренда TCP/UDP и точки WebSocket; пока изменение применяется — чаще. */
export function useGetWaveBsPoints(enabled = true) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'points'],
        enabled,
        queryFn: () => call(() => instance.get(`${BASE}/points`), pointsSchema),
        refetchInterval: (query) =>
            query.state.data?.ws.some((point) => point.applied === false) ||
            query.state.data?.rentals.some((rental) => !rental.config.in_sync)
                ? 10_000
                : 60_000
    })
}

export function useGetWaveBsPointHistory(kind: 'rental' | 'ws', id: null | string) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'point-history', kind, id],
        enabled: !!id,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/${kind === 'ws' ? 'ws' : 'rentals'}/${id}/history`),
                    z.object({ items: z.array(historyItemSchema) })
                )
            ).items
    })
}

/** Настройки подключения точки — секреты: без кэша и повторов. */
export function useGetWaveBsConnect(id: null | string) {
    return useQuery({
        queryKey: [...WAVE_BS_KEY, 'connect', id],
        enabled: !!id,
        queryFn: () => call(() => instance.get(`${BASE}/ws/${id}/connect`), connectSchema),
        gcTime: 0,
        staleTime: 0,
        retry: false
    })
}

const refreshPoints = () => queryClient.invalidateQueries({ queryKey: [...WAVE_BS_KEY, 'points'] })
/** Баланс, точки проверки и история — заново. */
const refreshWorkspace = () => queryClient.invalidateQueries({ queryKey: WAVE_BS_KEY })

export const waveBs = {
    preview: (body: IBsPreviewBody) =>
        call(() => instance.post(`${BASE}/preview`, body), previewSchema),
    execute: async (id: string) => {
        try {
            return await call(() => instance.post(`${BASE}/runs/${id}/execute`), runSchema)
        } finally {
            // И при обрыве: проверка могла уйти — история и баланс должны это показать.
            void queryClient.invalidateQueries({ queryKey: WAVE_BS_KEY })
        }
    },
    prepareTargets: (id: string, targets: IBsTargetInput[]) =>
        call(() => instance.post(`${BASE}/rentals/${id}/changes`, { targets }), changeSchema),
    prepareExits: (
        id: string,
        body: { balancing?: 'sticky' | 'weighted'; exits: IBsExitInput[]; health_check?: string }
    ) => call(() => instance.post(`${BASE}/ws/${id}/changes`, body), changeSchema),
    executeChange: async (id: string) => {
        const result = await call(
            () => instance.post(`${BASE}/changes/${id}/execute`),
            changeResultSchema
        )
        void refreshPoints()
        return result
    },
    verify: (id: string, changeId: null | string) =>
        call(() => instance.post(`${BASE}/ws/${id}/verify`, { changeId }), verifySchema),
    rentalCheck: (id: string) =>
        call(() => instance.post(`${BASE}/rentals/${id}/check`), rentalCheckSchema),
    rentalCheckResult: (id: string, checkId: string) =>
        call(() => instance.get(`${BASE}/rentals/${id}/check/${checkId}`), rentalCheckSchema),
    run: (id: string) => call(() => instance.get(`${BASE}/runs/${id}`), runSchema),
    refreshPoints,
    refreshWorkspace
}
