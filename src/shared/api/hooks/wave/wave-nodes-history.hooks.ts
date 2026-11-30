import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'

/** Wave: история метрик нескольких нод — для «Истории метрик» на странице «Метрики нод». */

const n = z.number().nullable()

const historySchema = z.object({
    bucketSeconds: z.number(),
    retentionDays: z.number(),
    from: z.string(),
    to: z.string(),
    rows: z.array(
        z.object({
            nodeUuid: z.string(),
            at: z.string(),
            online: z.number(),
            load: n,
            memPercent: n,
            memUsed: n,
            memTotal: n,
            rxBps: n,
            txBps: n,
            upPercent: z.number()
        })
    ),
    events: z.array(
        z.object({
            uuid: z.string(),
            nodeUuid: z.string().nullable(),
            kind: z.string(),
            severity: z.string(),
            openedAt: z.string(),
            resolvedAt: z.string().nullable()
        })
    )
})

export type TWaveNodesHistory = z.infer<typeof historySchema>
export type TWaveNodesHistoryRow = TWaveNodesHistory['rows'][number]
export type TWaveNodesHistoryEvent = TWaveNodesHistory['events'][number]

const response = z.object({ response: historySchema })

/**
 * range() вызывается при каждой загрузке: у «последних N часов» конец — «сейчас»,
 * поэтому автообновление каждую минуту сдвигает окно.
 */
export function useGetWaveNodesHistory(params: {
    key: string
    live: boolean
    nodes: string[]
    range: () => { from: Date; to: Date }
}) {
    return useQuery({
        queryKey: ['wave', 'nodes-history', params.nodes, params.key] as const,
        queryFn: async () => {
            const { from, to } = params.range()
            try {
                const { data } = await instance.get('/api/wave/nodes/history', {
                    params: {
                        nodes: params.nodes.join(','),
                        from: from.toISOString(),
                        to: to.toISOString()
                    }
                })
                return response.parse(data).response
            } catch (error) {
                return handleRequestError(error)
            }
        },
        enabled: params.nodes.length > 0,
        placeholderData: keepPreviousData,
        refetchInterval: params.live ? 60_000 : false
    })
}
