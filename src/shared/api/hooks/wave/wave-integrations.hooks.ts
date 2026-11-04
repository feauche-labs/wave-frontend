import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: интеграции — подключения сервисов и DNS-записи (Cloudflare, REG.RU). */

export const WAVE_INTEGRATIONS = ['dpi', 'bschecker', 'cloudflare', 'regru'] as const
export type TWaveIntegration = (typeof WAVE_INTEGRATIONS)[number]

const statusSchema = z.object({
    provider: z.enum(WAVE_INTEGRATIONS),
    connected: z.boolean(),
    checkedAt: z.string().nullable(),
    domains: z.array(z.string()),
    balance: z.string().nullable()
})

const nodeRefSchema = z.object({ uuid: z.string(), name: z.string(), address: z.string() })

const recordSchema = z.object({
    id: z.string(),
    provider: z.enum(['cloudflare', 'regru']),
    zone: z.string(),
    zoneId: z.string(),
    recordId: z.string(),
    name: z.string(),
    subname: z.string(),
    type: z.string(),
    content: z.string(),
    ttl: z.number(),
    nodes: z.array(nodeRefSchema),
    /** Адрес поставлен вручную — автозамена его не трогает. */
    custom: z.boolean()
})

const overviewSchema = z.object({
    checkedAt: z.string(),
    domains: z.array(
        z.object({
            name: z.string(),
            provider: z.enum(['cloudflare', 'regru']),
            hosts: z.array(z.string())
        })
    ),
    errors: z.array(z.string()),
    records: z.array(recordSchema),
    settings: z.object({ automaticRecords: z.array(z.string()) }),
    unmanaged: z.array(z.string())
})

const historySchema = z.object({
    uuid: z.string(),
    provider: z.string(),
    domain: z.string(),
    recordType: z.string(),
    fromAddress: z.string(),
    toAddress: z.string(),
    /** manual — вручную; auto — автозамена; switch — переключение на резервный IP. */
    source: z.string(),
    custom: z.boolean(),
    status: z.string(),
    nodeName: z.string().nullable(),
    error: z.string().nullable(),
    actor: z.string().nullable(),
    createdAt: z.string()
})

const appliedSchema = z.object({
    changed: z.boolean(),
    domain: z.string(),
    from: z.string(),
    to: z.string(),
    nodeName: z.string().nullable(),
    own: z.boolean()
})

export type TWaveIntegrationStatus = z.infer<typeof statusSchema>
export type TWaveDnsRecord = z.infer<typeof recordSchema>
export type TWaveDnsOverview = z.infer<typeof overviewSchema>
export type TWaveDnsChange = z.infer<typeof historySchema>
export type TWaveDnsNodeRef = z.infer<typeof nodeRefSchema>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_INTEGRATIONS_KEY = ['wave', 'integrations'] as const
export const WAVE_DNS_KEY = ['wave', 'integrations', 'dns'] as const
export const WAVE_DNS_HISTORY_KEY = ['wave', 'integrations', 'dns', 'history'] as const

export function useGetWaveIntegrations() {
    return useQuery({
        queryKey: WAVE_INTEGRATIONS_KEY,
        queryFn: async () =>
            (
                await call(
                    () => instance.get('/api/wave/integrations'),
                    z.object({ items: z.array(statusSchema) })
                )
            ).items
    })
}

/** Зоны и записи; сервер держит их 30 секунд, «Обновить» перечитывает у сервисов. */
export function useGetWaveDns(enabled = true) {
    return useQuery({
        queryKey: WAVE_DNS_KEY,
        enabled,
        queryFn: () => call(() => instance.get('/api/wave/integrations/dns'), overviewSchema),
        refetchInterval: 30_000
    })
}

export function useGetWaveDnsHistory(enabled = true) {
    return useQuery({
        queryKey: WAVE_DNS_HISTORY_KEY,
        enabled,
        queryFn: async () =>
            (
                await call(
                    () => instance.get('/api/wave/integrations/dns/history'),
                    z.object({ items: z.array(historySchema) })
                )
            ).items,
        refetchInterval: 30_000
    })
}

const refreshAll = () => queryClient.invalidateQueries({ queryKey: WAVE_INTEGRATIONS_KEY })

export const waveIntegrations = {
    connect: async (
        provider: TWaveIntegration,
        credentials: { apiKey?: string; password?: string; username?: string }
    ) => {
        const status = await call(
            () => instance.post(`/api/wave/integrations/${provider}/connect`, credentials),
            statusSchema
        )
        await refreshAll()
        return status
    },
    refresh: async (provider: TWaveIntegration) => {
        const status = await call(
            () => instance.post(`/api/wave/integrations/${provider}/refresh`),
            statusSchema
        )
        await refreshAll()
        return status
    },
    disconnect: async (provider: TWaveIntegration) => {
        await call(
            () => instance.delete(`/api/wave/integrations/${provider}`),
            z.object({ ok: z.boolean() })
        )
        await refreshAll()
    }
}

export const waveDns = {
    /** Перечитать зоны и записи у сервисов сейчас. */
    refresh: async () => {
        const data = await call(
            () => instance.post('/api/wave/integrations/dns/refresh'),
            overviewSchema
        )
        queryClient.setQueryData(WAVE_DNS_KEY, data)
        return data
    },
    setAuto: async (recordId: string, enabled: boolean) => {
        await call(
            () => instance.put('/api/wave/integrations/dns/auto', { recordId, enabled }),
            z.object({ automaticRecords: z.array(z.string()) })
        )
        await queryClient.invalidateQueries({ queryKey: WAVE_DNS_KEY })
    },
    /** Заменить адрес записи адресом ноды (nodeUuid) или своим (address). */
    apply: async (body: {
        address?: string
        expected: string
        nodeUuid?: string
        recordId: string
    }) => {
        try {
            return await call(
                () => instance.post('/api/wave/integrations/dns/apply', body),
                appliedSchema
            )
        } finally {
            await refreshAll()
        }
    }
}
