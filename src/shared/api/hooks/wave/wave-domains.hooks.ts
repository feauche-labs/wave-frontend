import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: «Интеграции → Домены» — сроки сертификатов (что видят посетители и на самом сервере) и самих доменов, где
 * домен используется, «Найти в панели», история.
 */

const toneSchema = z.enum(['bad', 'soon', 'ok'])
const problemSchema = z.enum([
    'dns',
    'refused',
    'timeout',
    'tls',
    'other',
    'expired',
    'mismatch',
    'untrusted',
    'chain'
])

const certSchema = z.object({
    address: z.string().nullable(),
    addresses: z.number(),
    at: z.string(),
    cert: z
        .object({
            fingerprint: z.string(),
            issuer: z.string(),
            names: z.array(z.string()),
            notAfter: z.string(),
            notBefore: z.string(),
            selfSigned: z.boolean()
        })
        .nullable(),
    cloudflare: z.boolean(),
    error: z.string().nullable(),
    nameOk: z.boolean(),
    trustError: z.string().nullable(),
    days: z.number().nullable(),
    problem: problemSchema.nullable(),
    tone: toneSchema
})

const domainSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    port: z.number(),
    serverAddress: z.string().nullable(),
    zone: z.string(),
    source: z.string(),
    createdAt: z.string(),
    checkedAt: z.string().nullable(),
    failStreak: z.number(),
    front: certSchema.nullable(),
    server: certSchema.nullable(),
    frontSkipped: z.boolean(),
    main: z.enum(['front', 'server']).nullable(),
    needsServer: z.boolean(),
    tone: toneSchema,
    sortDays: z.number(),
    uses: z.array(
        z.object({
            kind: z.enum(['host', 'panel', 'sub']),
            label: z.string(),
            reality: z.enum(['address', 'site']).optional()
        })
    )
})

const zoneSchema = z.object({
    zone: z.string(),
    expiresAt: z.string().nullable(),
    registrar: z.string().nullable(),
    source: z.enum(['rdap', 'whois', 'none', 'missing', 'error']),
    checkedAt: z.string().nullable(),
    days: z.number().nullable(),
    tone: toneSchema,
    fromBilling: z.boolean(),
    billing: z
        .object({
            id: z.string(),
            title: z.string(),
            paidUntil: z.string(),
            amountMinor: z.number(),
            currency: z.string()
        })
        .nullable()
})

const overviewSchema = z.object({
    items: z.array(domainSchema),
    zones: z.array(zoneSchema),
    checkedAt: z.string().nullable(),
    intervalHours: z.number(),
    limit: z.number()
})

const candidateSchema = z.object({
    name: z.string(),
    port: z.number(),
    serverAddress: z.string().nullable(),
    source: z.string(),
    label: z.string(),
    added: z.boolean(),
    reality: z.boolean().optional()
})

const groupSchema = z.object({
    kind: z.enum(['panel', 'hosts', 'dns', 'billing']),
    provider: z.string().optional(),
    zone: z.string().optional(),
    skipped: z.array(z.string()).optional(),
    items: z.array(candidateSchema)
})

const eventSchema = z.object({
    at: z.string(),
    kind: z.string(),
    zone: z.string().nullable(),
    data: z.record(z.string(), z.unknown())
})

const addedSchema = z.object({
    added: z.number(),
    skipped: z.number(),
    invalid: z.array(z.object({ value: z.string(), reason: z.string() })),
    name: z.string()
})

export type TWaveDomain = z.infer<typeof domainSchema>
export type TWaveDomainCert = z.infer<typeof certSchema>
export type TWaveDomainZone = z.infer<typeof zoneSchema>
export type TWaveDomainsOverview = z.infer<typeof overviewSchema>
export type TWaveDomainCandidate = z.infer<typeof candidateSchema>
export type TWaveDomainCandidateGroup = z.infer<typeof groupSchema>
export type TWaveDomainEvent = z.infer<typeof eventSchema>
export type TWaveDomainProblem = z.infer<typeof problemSchema>
export type TWaveDomainTone = z.infer<typeof toneSchema>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_DOMAINS_KEY = ['wave', 'domains'] as const
const BASE = '/api/wave/integrations/domains'

/** Обзор: раз в минуту — фоновые проверки идут сами. */
export function useGetWaveDomains() {
    return useQuery({
        queryKey: WAVE_DOMAINS_KEY,
        queryFn: () => call(() => instance.get(BASE), overviewSchema),
        refetchInterval: 60_000
    })
}

export function useGetWaveDomainCandidates(enabled: boolean) {
    return useQuery({
        queryKey: [...WAVE_DOMAINS_KEY, 'candidates'],
        enabled,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/candidates`),
                    z.object({ groups: z.array(groupSchema) })
                )
            ).groups,
        staleTime: 0
    })
}

export function useGetWaveDomainHistory(uuid: null | string) {
    return useQuery({
        queryKey: [...WAVE_DOMAINS_KEY, 'history', uuid],
        enabled: !!uuid,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/${uuid}/history`),
                    z.object({ events: z.array(eventSchema) })
                )
            ).events
    })
}

const refresh = () => queryClient.invalidateQueries({ queryKey: WAVE_DOMAINS_KEY })

export const waveDomains = {
    /** Добавить списком (text) или выбранное в «Найти в панели» (items); новые сразу проверяются. */
    add: async (body: {
        items?: { name: string; port: number; serverAddress: null | string; source: string }[]
        text?: string
    }) => {
        const result = await call(() => instance.post(BASE, body), addedSchema)
        await refresh()
        return result
    },
    update: async (uuid: string, body: { port?: number; serverAddress?: null | string }) => {
        const result = await call(() => instance.patch(`${BASE}/${uuid}`, body), domainSchema)
        await refresh()
        return result
    },
    remove: async (uuid: string) => {
        await call(() => instance.delete(`${BASE}/${uuid}`), z.object({ removed: z.boolean() }))
        await refresh()
    },
    /** «Проверить сейчас» (uuids) и «Проверить все» (без них). */
    check: async (uuids?: string[]) => {
        const data = await call(() => instance.post(`${BASE}/check`, { uuids }), overviewSchema)
        queryClient.setQueryData(WAVE_DOMAINS_KEY, data)
        await queryClient.invalidateQueries({ queryKey: [...WAVE_DOMAINS_KEY, 'history'] })
        return data
    }
}
