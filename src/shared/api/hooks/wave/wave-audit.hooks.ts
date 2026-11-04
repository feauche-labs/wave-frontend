import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'

/** Wave: «Логи» — кто, что и когда менял; по страницам, с фильтрами по столбцам. */
const entrySchema = z.object({
    id: z.string(),
    createdAt: z.string(),
    actorType: z.enum(['admin', 'api', 'guest', 'system']),
    actorName: z.string().nullable(),
    action: z.string(),
    method: z.string(),
    path: z.string(),
    section: z.string(),
    target: z.string().nullable(),
    ip: z.string().nullable(),
    status: z.number(),
    durationMs: z.number()
})

const tableSchema = z.object({
    response: z.object({
        items: z.array(entrySchema),
        total: z.number(),
        actors: z.array(z.string()),
        actions: z.array(z.string())
    })
})

export type TWaveAuditEntry = z.infer<typeof entrySchema>
export type TWaveAuditPeriod = '30d' | '7d' | '90d' | 'today'

export interface IWaveAuditQuery {
    action?: string
    actor?: string
    ip?: string
    period: TWaveAuditPeriod
    result?: string
    section?: string
    size: number
    start: number
    target?: string
}

export function useGetWaveAuditTable(query: IWaveAuditQuery) {
    return useQuery({
        queryKey: ['wave', 'audit', query],
        queryFn: async () => {
            try {
                const { data } = await instance.get('/api/wave/audit', { params: query })
                return tableSchema.parse(data).response
            } catch (error) {
                return handleRequestError(error)
            }
        },
        placeholderData: keepPreviousData,
        refetchInterval: 30_000
    })
}
