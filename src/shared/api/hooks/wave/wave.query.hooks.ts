import { createQueryKeys } from '@lukemorales/query-key-factory'
import { keepPreviousData } from '@tanstack/react-query'
import { z } from 'zod'

import { sToMs } from '@shared/utils/time-utils'

import { createGetQueryHook, errorHandler } from '../../tsq-helpers'

/** Wave: ответ GET /api/wave/about. Своя схема — в пакете Remnawave её нет. */
export const waveAboutSchema = z.object({
    response: z.object({
        version: z.string(),
        latest: z.string().nullable(),
        updateAvailable: z.boolean(),
        updatesEnabled: z.boolean(),
        remnawave: z.object({
            base: z.string(),
            latest: z.string().nullable()
        })
    })
})

export type WaveAbout = z.infer<typeof waveAboutSchema>['response']

export const waveQueryKeys = createQueryKeys('wave', {
    getAbout: {
        queryKey: null
    },
    getEnv: {
        queryKey: null
    }
})

export const useGetWaveAbout = createGetQueryHook({
    endpoint: '/api/wave/about',
    responseSchema: waveAboutSchema,
    getQueryKey: () => waveQueryKeys.getAbout.queryKey,
    rQueryParams: {
        placeholderData: keepPreviousData,
        refetchOnMount: false,
        staleTime: sToMs(600),
        refetchInterval: sToMs(3_600)
    },
    errorHandler: (error) => errorHandler(error, 'Wave')
})
