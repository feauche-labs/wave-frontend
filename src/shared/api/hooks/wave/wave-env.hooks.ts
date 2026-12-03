import { z } from 'zod'

import { createGetQueryHook, createMutationHook, errorHandler } from '../../tsq-helpers'
import { waveQueryKeys } from './wave.query.hooks'

/**
 * Wave: настройки, которые раньше были только в .env (Telegram, вебхук, напоминания, данные, вход).
 * Сохранение перезапускает панель — ждать этого помогает useWaveApplyStore.
 */
const waveEnvItemSchema = z.object({
    value: z.string().nullable(),
    hasValue: z.boolean(),
    fromPanel: z.boolean(),
    secret: z.boolean()
})

export type TWaveEnvItem = z.infer<typeof waveEnvItemSchema>
export type TWaveEnvItems = Record<string, TWaveEnvItem>

export const useGetWaveEnv = createGetQueryHook({
    endpoint: '/api/wave/settings/env',
    responseSchema: z.object({
        response: z.object({ items: z.record(z.string(), waveEnvItemSchema) })
    }),
    getQueryKey: () => waveQueryKeys.getEnv.queryKey,
    rQueryParams: {
        refetchOnMount: true,
        staleTime: 0
    },
    errorHandler: (error) => errorHandler(error, 'Wave')
})

export const useSaveWaveEnv = createMutationHook({
    endpoint: '/api/wave/settings/env',
    requestMethod: 'put',
    bodySchema: z.object({ values: z.record(z.string(), z.string().nullable()) }),
    responseSchema: z.object({ response: z.object({ restarting: z.boolean() }) })
})

export const useTestWaveTelegram = createMutationHook({
    endpoint: '/api/wave/settings/telegram/test',
    requestMethod: 'post',
    bodySchema: z.object({
        chat: z.string(),
        proxy: z.string().optional(),
        rich: z.boolean().optional(),
        token: z.string().optional(),
        topic: z.string().optional()
    }),
    responseSchema: z.object({ response: z.object({ sent: z.boolean() }) })
})

export const useTestWaveWebhook = createMutationHook({
    endpoint: '/api/wave/settings/webhook/test',
    requestMethod: 'post',
    bodySchema: z.object({
        secret: z.string().optional(),
        url: z.string().optional()
    }),
    responseSchema: z.object({ response: z.object({ sent: z.boolean() }) })
})

/** Значение-заглушка из .env Remnawave по умолчанию — считаем, что поле пустое. */
export const waveEnvValue = (items: TWaveEnvItems | undefined, key: string): string => {
    const value = items?.[key]?.value ?? ''
    return value === 'change_me' ? '' : value
}

export const waveEnvBool = (items: TWaveEnvItems | undefined, key: string): boolean =>
    waveEnvValue(items, key) === 'true'

/** JSON-список чисел из .env («[60, 80]») — в строки для поля с метками. */
export const waveEnvNumberList = (items: TWaveEnvItems | undefined, key: string): string[] => {
    try {
        const parsed: unknown = JSON.parse(waveEnvValue(items, key) || '[]')
        return Array.isArray(parsed) ? parsed.map((value) => String(value)) : []
    } catch {
        return []
    }
}
