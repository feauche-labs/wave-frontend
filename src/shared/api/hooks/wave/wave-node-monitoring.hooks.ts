import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: свои пороги ноды и обслуживание — для окна ноды. */

const monitoringSchema = z.object({
    overrides: z.object({
        cpuLoadPerCore: z.number().optional(),
        memPercent: z.number().optional(),
        channelMbps: z.number().optional()
    }),
    maintenance: z
        .object({
            since: z.string(),
            until: z.string().nullable(),
            by: z.string().nullable()
        })
        .nullable()
})

export type TWaveNodeMonitoring = z.infer<typeof monitoringSchema>
export type TWaveNodeOverrides = TWaveNodeMonitoring['overrides']

const response = z.object({ response: monitoringSchema })

export const waveNodeMonitoringKey = (uuid: string) => ['wave', 'node-monitoring', uuid] as const

const call = async (request: () => Promise<{ data: unknown }>) => {
    try {
        const { data } = await request()
        return response.parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export function useGetWaveNodeMonitoring(uuid: string) {
    return useQuery({
        queryKey: waveNodeMonitoringKey(uuid),
        queryFn: () => call(() => instance.get(`/api/wave/nodes/${uuid}/monitoring`)),
        // Обслуживание заканчивается само — раз в минуту узнаём, идёт ли оно ещё.
        refetchInterval: 60_000
    })
}

/** Сохранить и сразу положить ответ в кэш окна. */
const store = async (uuid: string, request: () => Promise<{ data: unknown }>) => {
    const value = await call(request)
    queryClient.setQueryData(waveNodeMonitoringKey(uuid), value)
    return value
}

export const waveNodeMonitoring = {
    /** Поле null — снова общий порог. */
    saveOverrides: (uuid: string, values: { [K in keyof TWaveNodeOverrides]?: null | number }) =>
        store(uuid, () => instance.put(`/api/wave/nodes/${uuid}/monitoring`, values)),
    /** minutes: null — до отмены. */
    startMaintenance: (uuid: string, minutes: null | number) =>
        store(uuid, () => instance.post(`/api/wave/nodes/${uuid}/maintenance`, { minutes })),
    endMaintenance: (uuid: string) =>
        store(uuid, () => instance.delete(`/api/wave/nodes/${uuid}/maintenance`))
}
