import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: «База знаний» ассистента — статьи (с историей версий и архивом), закреплённая «О вашей панели», словарь,
 * перенос словаря nodeservice.
 */

const sourceSchema = z.enum(['owner', 'assistant', 'import'])

const articleSummarySchema = z.object({
    uuid: z.string(),
    kind: z.enum(['about', 'article']),
    title: z.string(),
    tags: z.array(z.string()),
    source: sourceSchema,
    editedBy: sourceSchema,
    archived: z.boolean(),
    excerpt: z.string(),
    conversationUuid: z.string().nullable(),
    conversationTitle: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string()
})

const articleSchema = articleSummarySchema.extend({ content: z.string() })

const versionSchema = z.object({
    uuid: z.string(),
    title: z.string(),
    editedBy: sourceSchema,
    savedAt: z.string(),
    createdAt: z.string()
})

const termSchema = z.object({
    uuid: z.string(),
    title: z.string(),
    aliases: z.array(z.string()),
    text: z.string(),
    source: sourceSchema,
    conversationUuid: z.string().nullable(),
    conversationTitle: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string()
})

const importSchema = z.object({
    importedAt: z.string().nullable(),
    rows: z.number(),
    words: z.number(),
    article: z.string(),
    merged: z.array(z.object({ title: z.string(), from: z.array(z.string()) })),
    removed: z.array(z.object({ title: z.string(), text: z.string() }))
})

export type TKbSource = z.infer<typeof sourceSchema>
export type TKbArticleSummary = z.infer<typeof articleSummarySchema>
export type TKbArticle = z.infer<typeof articleSchema>
export type TKbVersion = z.infer<typeof versionSchema>
export type TKbTerm = z.infer<typeof termSchema>
export type TKbImportReport = z.infer<typeof importSchema>
export interface IKbArticleInput {
    content: string
    tags: string[]
    title: string
}
export interface IKbTermInput {
    aliases: string[]
    text: string
    title: string
}

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_KB_KEY = ['wave', 'knowledge'] as const
const BASE = '/api/wave/assistant/knowledge'

/** Статьи: ассистент мог только что записать новую — при заходе всегда перечитываем; при наборе в поиске держим прежний список. */
export function useGetKbArticles(query: string, archived: boolean) {
    return useQuery({
        queryKey: [...WAVE_KB_KEY, 'articles', query, archived],
        staleTime: 0,
        placeholderData: keepPreviousData,
        queryFn: async () =>
            (
                await call(
                    () =>
                        instance.get(`${BASE}/articles`, {
                            params: { ...(query ? { q: query } : {}), archived }
                        }),
                    z.object({ items: z.array(articleSummarySchema) })
                )
            ).items
    })
}

export const kbArticleKey = (uuid: null | string) => [...WAVE_KB_KEY, 'article', uuid]

export function useGetKbArticle(uuid: null | string) {
    return useQuery({
        queryKey: kbArticleKey(uuid),
        enabled: !!uuid,
        staleTime: 0,
        queryFn: () => call(() => instance.get(`${BASE}/articles/${uuid}`), articleSchema)
    })
}

export function useGetKbVersions(uuid: null | string, enabled: boolean) {
    return useQuery({
        queryKey: [...WAVE_KB_KEY, 'versions', uuid],
        enabled: !!uuid && enabled,
        staleTime: 0,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/articles/${uuid}/versions`),
                    z.object({ items: z.array(versionSchema) })
                )
            ).items
    })
}

export function useGetKbTerms() {
    return useQuery({
        queryKey: [...WAVE_KB_KEY, 'terms'],
        staleTime: 0,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/terms`),
                    z.object({ items: z.array(termSchema) })
                )
            ).items
    })
}

export function useGetKbImport(enabled = true) {
    return useQuery({
        queryKey: [...WAVE_KB_KEY, 'import'],
        enabled,
        queryFn: () => call(() => instance.get(`${BASE}/import`), importSchema)
    })
}

/** После любой правки — перечитать базу знаний (список, статью, словарь). */
const refresh = () => queryClient.invalidateQueries({ queryKey: WAVE_KB_KEY })

export const waveKnowledge = {
    create: async (input: IKbArticleInput) => {
        const article = await call(() => instance.post(`${BASE}/articles`, input), articleSchema)
        await refresh()
        return article
    },
    update: async (
        uuid: string,
        patch: Partial<IKbArticleInput> & { archived?: boolean }
    ): Promise<TKbArticle> => {
        const article = await call(
            () => instance.put(`${BASE}/articles/${uuid}`, patch),
            articleSchema
        )
        await refresh()
        return article
    },
    remove: async (uuid: string) => {
        await call(
            () => instance.delete(`${BASE}/articles/${uuid}`),
            z.object({ removed: z.boolean() })
        )
        queryClient.removeQueries({ queryKey: kbArticleKey(uuid) })
        await refresh()
    },
    revert: async (uuid: string, version: string) => {
        const article = await call(
            () => instance.post(`${BASE}/articles/${uuid}/versions/${version}/revert`),
            articleSchema
        )
        await refresh()
        return article
    },
    createTerm: async (input: IKbTermInput) => {
        const term = await call(() => instance.post(`${BASE}/terms`, input), termSchema)
        await refresh()
        return term
    },
    updateTerm: async (uuid: string, input: IKbTermInput) => {
        const term = await call(() => instance.put(`${BASE}/terms/${uuid}`, input), termSchema)
        await refresh()
        return term
    },
    removeTerm: async (uuid: string) => {
        await call(
            () => instance.delete(`${BASE}/terms/${uuid}`),
            z.object({ removed: z.boolean() })
        )
        await refresh()
    },
    /** Поправить запомненную строку «О вашей панели» прямо под ответом (replace — прежний текст). */
    remember: async (text: string, replace?: string) => {
        const result = await call(
            () => instance.post(`${BASE}/about/remember`, { text, replace }),
            z.object({ changed: z.boolean(), text: z.string() })
        )
        await refresh()
        return result
    },
    /** Убрать запомненную строку; removed: false — её уже нет в статье. */
    forget: async (text: string) => {
        const result = await call(
            () => instance.post(`${BASE}/about/forget`, { text }),
            z.object({ removed: z.boolean() })
        )
        await refresh()
        return result
    },
    importDictionary: async () => {
        const result = await call(
            () => instance.post(`${BASE}/import`),
            z.object({ added: z.number(), skipped: z.number(), article: z.boolean() })
        )
        await refresh()
        return result
    },
    refresh
}
