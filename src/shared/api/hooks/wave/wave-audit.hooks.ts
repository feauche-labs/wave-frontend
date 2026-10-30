import { useInfiniteQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'

/** Wave: журнал действий — кто, что и когда менял. */
const entrySchema = z.object({
    id: z.string(),
    createdAt: z.string(),
    actorType: z.enum(['admin', 'api', 'guest']),
    actorName: z.string().nullable(),
    action: z.string(),
    method: z.string(),
    path: z.string(),
    target: z.string().nullable(),
    ip: z.string().nullable(),
    status: z.number(),
    durationMs: z.number()
})

const pageSchema = z.object({
    response: z.object({
        items: z.array(entrySchema),
        nextBefore: z.string().nullable(),
        actors: z.array(z.string())
    })
})

export type TWaveAuditEntry = z.infer<typeof entrySchema>
export type TWaveAuditPeriod = '30d' | '7d' | '90d' | 'today'

export function useGetWaveAudit(filter: {
    actor: null | string
    period: TWaveAuditPeriod
    q: string
}) {
    return useInfiniteQuery({
        queryKey: ['wave', 'audit', filter],
        initialPageParam: null as null | string,
        queryFn: async ({ pageParam }) => {
            try {
                const { data } = await instance.get('/api/wave/audit', {
                    params: {
                        period: filter.period,
                        actor: filter.actor ?? undefined,
                        q: filter.q || undefined,
                        before: pageParam ?? undefined
                    }
                })
                return pageSchema.parse(data).response
            } catch (error) {
                return handleRequestError(error)
            }
        },
        getNextPageParam: (last) => last.nextBefore,
        refetchInterval: 30_000
    })
}
