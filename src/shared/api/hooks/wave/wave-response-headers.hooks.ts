import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: выключенные заголовки ответа подписки. Включённые хранит Ремна (customResponseHeaders) и отдаёт с
 * подпиской; выключенные лежат в настройках Wave и с подпиской не уходят.
 */

const responseSchema = z.object({ headers: z.record(z.string(), z.string()) })

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

const URL = '/api/wave/subscription/response-headers/disabled'

export const WAVE_DISABLED_RESPONSE_HEADERS_KEY = [
    'wave',
    'subscription',
    'disabled-response-headers'
] as const

export function useGetWaveDisabledResponseHeaders() {
    return useQuery({
        queryKey: WAVE_DISABLED_RESPONSE_HEADERS_KEY,
        queryFn: async () => (await call(() => instance.get(URL), responseSchema)).headers
    })
}

export const waveDisabledResponseHeaders = {
    save: async (headers: Record<string, string>) => {
        const saved = (await call(() => instance.put(URL, { headers }), responseSchema)).headers
        queryClient.setQueryData(WAVE_DISABLED_RESPONSE_HEADERS_KEY, saved)
        return saved
    }
}
