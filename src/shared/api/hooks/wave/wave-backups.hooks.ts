import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { createMutationHook } from '../../tsq-helpers'

/** Wave: резервные копии — список, настройки расписания, состояние текущей операции. */
const backupSchema = z.object({
    name: z.string(),
    createdAt: z.string(),
    kind: z.enum(['before-restore', 'manual', 'schedule', 'upload']),
    size: z.number(),
    encrypted: z.boolean(),
    verified: z.boolean().nullable(),
    source: z.enum(['remnawave.sh', 'unknown', 'wave']),
    telegram: z
        .object({ sentAt: z.string().nullable(), parts: z.number(), error: z.string().nullable() })
        .nullable(),
    waveVersion: z.string().nullable()
})

const settingsSchema = z.object({
    enabled: z.boolean(),
    frequency: z.enum(['day', 'hours', 'week']),
    everyHours: z.number(),
    time: z.string(),
    weekday: z.number(),
    keep: z.number(),
    timezone: z.string(),
    toTelegram: z.boolean(),
    chat: z.string().nullable(),
    hasPassword: z.boolean()
})

const jobSchema = z.object({
    kind: z.enum(['create', 'restore']),
    step: z.string(),
    startedAt: z.string(),
    finishedAt: z.string().nullable(),
    ok: z.boolean().nullable(),
    error: z.string().nullable()
})

const overviewSchema = z.object({
    response: z.object({
        items: z.array(backupSchema),
        settings: settingsSchema,
        job: jobSchema.nullable(),
        storage: z.object({
            dir: z.string(),
            freeBytes: z.number().nullable(),
            persistent: z.boolean().nullable()
        }),
        tools: z.object({ ok: z.boolean(), version: z.string().nullable() }),
        nextAt: z.string().nullable()
    })
})

export type TWaveBackup = z.infer<typeof backupSchema>
export type TWaveBackupSettings = z.infer<typeof settingsSchema>
export type TWaveBackupJob = z.infer<typeof jobSchema>
export type TWaveBackupsOverview = z.infer<typeof overviewSchema>['response']

export const WAVE_BACKUPS_KEY = ['wave', 'backups'] as const

/** Пока идёт операция — опрашиваем чаще, чтобы строка состояния жила. */
export function useGetWaveBackups() {
    return useQuery({
        queryKey: WAVE_BACKUPS_KEY,
        queryFn: async () => {
            try {
                const { data } = await instance.get('/api/wave/backups')
                return overviewSchema.parse(data).response
            } catch (error) {
                return handleRequestError(error)
            }
        },
        refetchInterval: (query) => (query.state.data?.job?.ok === null ? 1_500 : 15_000),
        retry: 1
    })
}

export const useCreateWaveBackup = createMutationHook({
    endpoint: '/api/wave/backups',
    requestMethod: 'post',
    responseSchema: z.object({ response: z.object({ started: z.boolean() }) })
})

export const useSaveWaveBackupSettings = createMutationHook({
    endpoint: '/api/wave/backups/settings',
    requestMethod: 'put',
    bodySchema: z.object({
        enabled: z.boolean(),
        frequency: z.enum(['day', 'hours', 'week']),
        everyHours: z.number(),
        time: z.string(),
        weekday: z.number(),
        keep: z.number(),
        timezone: z.string(),
        toTelegram: z.boolean(),
        chat: z.string().nullable(),
        password: z.string().optional()
    }),
    responseSchema: z.object({ response: settingsSchema })
})

export async function deleteWaveBackup(name: string): Promise<void> {
    try {
        await instance.delete(`/api/wave/backups/${encodeURIComponent(name)}`)
    } catch (error) {
        handleRequestError(error)
    }
}

/** Скачать: сервер выдаёт ссылку на минуту, браузер качает файл сам. */
export async function downloadWaveBackup(name: string): Promise<void> {
    try {
        const { data } = await instance.post(`/api/wave/backups/${encodeURIComponent(name)}/link`)
        const link = document.createElement('a')
        link.href = data.response.url
        link.download = name
        document.body.appendChild(link)
        link.click()
        link.remove()
    } catch (error) {
        handleRequestError(error)
    }
}

export async function uploadWaveBackup(
    file: File,
    onProgress: (percent: number) => void
): Promise<TWaveBackup> {
    const form = new FormData()
    form.append('file', file)
    try {
        const { data } = await instance.post('/api/wave/backups/upload', form, {
            onUploadProgress: (event) => {
                if (event.total) onProgress(Math.round((event.loaded / event.total) * 100))
            },
            timeout: 0
        })
        return backupSchema.parse(data.response)
    } catch (error) {
        return handleRequestError(error)
    }
}

export async function restoreWaveBackup(
    name: string,
    body: { adminPassword: string; confirm: string; password?: string }
): Promise<void> {
    try {
        await instance.post(`/api/wave/backups/${encodeURIComponent(name)}/restore`, body)
    } catch (error) {
        handleRequestError(error)
    }
}
