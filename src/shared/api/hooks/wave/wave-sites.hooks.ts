import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/** Wave: свои сайты — до пяти ссылок со значками (кнопка с сеткой в шапке). */

const siteSchema = z.object({
    id: z.string(),
    name: z.string(),
    url: z.string(),
    /** Значок сайта (data:…), его панель берёт с самого сайта; null — нет или ещё ищет. */
    icon: z.string().nullable(),
    pending: z.boolean()
})

const listSchema = z.object({ items: z.array(siteSchema) })

export type TWaveSite = z.infer<typeof siteSchema>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_SITES_KEY = ['wave', 'sites'] as const

/** Список; пока значки ищутся — заглядываем каждые 3 секунды. */
export function useGetWaveSites() {
    return useQuery({
        queryKey: WAVE_SITES_KEY,
        queryFn: async () => (await call(() => instance.get('/api/wave/sites'), listSchema)).items,
        staleTime: 60_000,
        refetchInterval: (query) => (query.state.data?.some((site) => site.pending) ? 3_000 : false)
    })
}

export const waveSites = {
    save: async (items: { id: string; name: string; url: string }[]) => {
        const saved = (await call(() => instance.put('/api/wave/sites', { items }), listSchema))
            .items
        queryClient.setQueryData(WAVE_SITES_KEY, saved)
        return saved
    }
}
