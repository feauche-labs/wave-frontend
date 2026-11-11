import {
    REMNAWAVE_CLIENT_TYPE_BROWSER,
    REMNAWAVE_CLIENT_TYPE_HEADER
} from '@remnawave/backend-contract'
import { useQueries, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { logoutEvents } from '../../../emitters/emit-logout'
import { getAuthorizationToken, getBackendDomain, instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: ассистент — беседы (ответ приходит потоком), подключения провайдеров, модель по умолчанию. База знаний —
 * wave-knowledge.hooks.
 */

export const ASSISTANT_PROVIDER_KEYS = [
    'openai',
    'anthropic',
    'openrouter',
    'zveno',
    'gptunnel'
] as const
const providerKey = z.enum(ASSISTANT_PROVIDER_KEYS)
const modelRef = z.object({ provider: providerKey, model: z.string() })

/** У кого панель узнаёт остаток денег — шлюзы; у OpenAI и Anthropic баланса по ключу нет. */
export const hasBalance = (provider: string) =>
    provider === 'zveno' || provider === 'openrouter' || provider === 'gptunnel'

const providerSchema = z.object({
    key: providerKey,
    name: z.string(),
    typed: z.boolean(),
    methods: z.array(z.enum(['key', 'subscription'])),
    keysUrl: z.string(),
    modelsUrl: z.string().nullable(),
    example: z.string().nullable(),
    connected: z.boolean(),
    method: z.enum(['key', 'subscription']).nullable(),
    account: z.object({ email: z.string().nullable(), plan: z.string().nullable() }).nullable(),
    models: z.array(z.string()),
    connectedAt: z.string().nullable()
})

const statusSchema = z.object({
    connected: z.boolean(),
    defaultModel: modelRef.nullable(),
    providers: z.array(providerSchema),
    usageUrl: z.string(),
    /** Право «Открывать сайты»: ассистент читает страницы в интернете. */
    web: z.object({ enabled: z.boolean() }).optional()
})

const modelOptionSchema = modelRef.extend({
    label: z.string(),
    via: z.string(),
    price: z.string().nullable()
})

const balanceSchema = z
    .object({
        kind: z.enum(['balance', 'remaining', 'spent']),
        amount: z.number(),
        currency: z.enum(['RUB', 'USD'])
    })
    .nullable()

const testSchema = z.object({
    ok: z.boolean(),
    tools: z.boolean(),
    message: z.string(),
    balance: balanceSchema
})

const listedModelSchema = z.object({
    id: z.string(),
    name: z.string(),
    price: z.string().nullable()
})

const adviceSchema = z.object({
    check: z.enum(['tcp', 'dpi', 'bs']),
    nodeUuid: z.string(),
    nodeName: z.string(),
    address: z.string().nullable(),
    reason: z.string()
})

const rememberedSchema = z.object({ uuid: z.string(), text: z.string() })
/** Что ассистент записал в базу знаний: статью (новую или дополненную) или слова в словарь. */
const knowledgeWriteSchema = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('article'),
        uuid: z.string(),
        title: z.string(),
        updated: z.boolean()
    }),
    z.object({ kind: z.literal('terms'), words: z.array(z.string()) })
])
const contextSchema = z.object({
    kind: z.enum(['node', 'event']),
    id: z.string(),
    label: z.string()
})

/** Ход ответа по порядку: что модель сказала по пути и что посмотрела (страница в интернете — со ссылкой). */
const trailSchema = z.object({
    kind: z.enum(['look', 'say']),
    text: z.string(),
    url: z.string().optional()
})
export type TAssistantTrailItem = z.infer<typeof trailSchema>

const extraSchema = z.object({
    context: contextSchema.nullable().optional(),
    trail: z.array(trailSchema).optional(),
    interim: z.array(z.string()).optional(),
    looked: z.array(z.string()).optional(),
    advice: z.array(adviceSchema).optional(),
    remembered: z.array(rememberedSchema).optional(),
    knowledge: z.array(knowledgeWriteSchema).optional(),
    model: modelRef.extend({ label: z.string(), via: z.string() }).nullable().optional(),
    usage: z
        .object({
            input: z.number(),
            output: z.number(),
            cacheRead: z.number(),
            cacheWrite: z.number()
        })
        .nullable()
        .optional(),
    cost: z
        .object({ amount: z.number(), currency: z.enum(['RUB', 'USD']), estimate: z.boolean() })
        .nullable()
        .optional(),
    costPending: z.boolean().optional(),
    seconds: z.number().optional(),
    error: z.string().nullable().optional(),
    stopped: z.boolean().optional()
})

const messageSchema = z.object({
    uuid: z.string(),
    role: z.enum(['user', 'assistant']),
    content: z.string(),
    createdAt: z.string(),
    extra: extraSchema
})

const conversationSchema = z.object({
    uuid: z.string(),
    title: z.string(),
    model: modelRef.nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    running: z.string().nullable()
})

export type TAssistantProviderKey = z.infer<typeof providerKey>
export type TAssistantModelRef = z.infer<typeof modelRef>
export type TAssistantProvider = z.infer<typeof providerSchema>
export type TAssistantStatus = z.infer<typeof statusSchema>
export type TAssistantModelOption = z.infer<typeof modelOptionSchema>
export type TAssistantBalance = z.infer<typeof balanceSchema>
export type TAssistantTest = z.infer<typeof testSchema>
export type TAssistantListedModel = z.infer<typeof listedModelSchema>
export type TAssistantAdvice = z.infer<typeof adviceSchema>
export type TAssistantRemembered = z.infer<typeof rememberedSchema>
export type TAssistantKnowledgeWrite = z.infer<typeof knowledgeWriteSchema>
export type TAssistantContext = z.infer<typeof contextSchema>
export type TAssistantMessage = z.infer<typeof messageSchema>
export type TAssistantConversation = z.infer<typeof conversationSchema>

/** События хода ответа (поток с сервера). */
export type TAssistantTurnEvent =
    | {
          conversation: TAssistantConversation
          model: (TAssistantModelRef & { label: string; via: string }) | null
          turnId: string
          type: 'start'
          user: TAssistantMessage
      }
    | { advice: TAssistantAdvice; type: 'advice' }
    | { delta: string; type: 'text' }
    | { label: string; type: 'step' }
    | { message: string; saved: null | TAssistantMessage; type: 'error' }
    | { message: TAssistantMessage; type: 'done' }
    | { knowledge: TAssistantKnowledgeWrite; type: 'knowledge' }
    | { remembered: TAssistantRemembered; type: 'remembered' }
    | { type: 'gone' }
    | { type: 'interim' }

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_ASSISTANT_KEY = ['wave', 'assistant'] as const
const BASE = '/api/wave/assistant'

export function useGetWaveAssistantStatus() {
    return useQuery({
        queryKey: [...WAVE_ASSISTANT_KEY, 'status'],
        queryFn: () => call(() => instance.get(`${BASE}/status`), statusSchema)
    })
}

/** Модели подключённых провайдеров — для выбора в чате и модели по умолчанию. */
export function useGetWaveAssistantModels(enabled = true) {
    return useQuery({
        queryKey: [...WAVE_ASSISTANT_KEY, 'models'],
        enabled,
        queryFn: async () =>
            (
                await call(
                    () => instance.get(`${BASE}/models`),
                    z.object({ items: z.array(modelOptionSchema) })
                )
            ).items,
        staleTime: 5 * 60_000
    })
}

/** Остаток денег у шлюзов — запрос на провайдера, кэш общий у чата и настроек. Не ответил — суммы нет. */
export function useGetWaveAssistantBalances(providers: TAssistantProviderKey[]) {
    return useQueries({
        queries: providers.map((provider) => ({
            queryKey: [...WAVE_ASSISTANT_KEY, 'balance', provider],
            queryFn: async () =>
                (
                    await call(
                        () => instance.get(`${BASE}/providers/${provider}/balance`),
                        z.object({ balance: balanceSchema })
                    )
                ).balance,
            staleTime: 60_000
        })),
        combine: (results) =>
            new Map(providers.map((provider, index) => [provider, results[index]?.data ?? null]))
    })
}

/** Беседы меняются на сервере сами (ответ дописывается и без открытой страницы) — при заходе всегда перечитываем. */
export function useGetWaveAssistantConversations(query: string) {
    return useQuery({
        queryKey: [...WAVE_ASSISTANT_KEY, 'conversations', query],
        staleTime: 0,
        queryFn: async () =>
            (
                await call(
                    () =>
                        instance.get(`${BASE}/conversations`, {
                            params: query ? { q: query } : undefined
                        }),
                    z.object({ items: z.array(conversationSchema) })
                )
            ).items
    })
}

export const conversationKey = (uuid: null | string) => [
    ...WAVE_ASSISTANT_KEY,
    'conversation',
    uuid
]

export function useGetWaveAssistantConversation(uuid: null | string) {
    return useQuery({
        queryKey: conversationKey(uuid),
        staleTime: 0,
        enabled: !!uuid,
        queryFn: () =>
            call(
                () => instance.get(`${BASE}/conversations/${uuid}`),
                z.object({ conversation: conversationSchema, messages: z.array(messageSchema) })
            )
    })
}

const refreshSettings = async () => {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: [...WAVE_ASSISTANT_KEY, 'status'] }),
        queryClient.invalidateQueries({ queryKey: [...WAVE_ASSISTANT_KEY, 'models'] }),
        queryClient.invalidateQueries({ queryKey: [...WAVE_ASSISTANT_KEY, 'balance'] })
    ])
}

const refreshConversations = () =>
    queryClient.invalidateQueries({ queryKey: [...WAVE_ASSISTANT_KEY, 'conversations'] })

export const waveAssistant = {
    setDefault: async (ref: TAssistantModelRef) => {
        await call(() => instance.put(`${BASE}/default-model`, ref), z.object({ name: z.string() }))
        await refreshSettings()
    },
    /** Право «Открывать сайты». */
    setWeb: async (enabled: boolean) => {
        await call(
            () => instance.put(`${BASE}/web`, { enabled }),
            z.object({ enabled: z.boolean() })
        )
        await refreshSettings()
    },
    /** Подключить по ключу или сохранить правку (ключ можно не присылать — останется прежний). */
    connect: async (provider: TAssistantProviderKey, body: { key?: string; models?: string[] }) => {
        const result = await call(
            () => instance.post(`${BASE}/providers/${provider}`, body),
            statusSchema.partial()
        )
        await refreshSettings()
        return result
    },
    disconnect: async (provider: TAssistantProviderKey) => {
        await call(() => instance.delete(`${BASE}/providers/${provider}`), statusSchema.partial())
        await refreshSettings()
    },
    test: (provider: TAssistantProviderKey, body: { key?: string; model: string }) =>
        call(() => instance.post(`${BASE}/providers/${provider}/test`, body), testSchema),
    /** Модели провайдера по ключу из окна (до сохранения) или по сохранённому. */
    providerModels: async (provider: TAssistantProviderKey, key?: string) =>
        (
            await call(
                () => instance.post(`${BASE}/providers/${provider}/models`, { key }),
                z.object({ items: z.array(listedModelSchema) })
            )
        ).items,
    chatgptStart: () =>
        call(
            () => instance.post(`${BASE}/chatgpt/start`),
            z.object({ loginId: z.string(), url: z.string(), expiresAt: z.string() })
        ),
    chatgptFinish: async (loginId: string, url: string) => {
        await call(
            () => instance.post(`${BASE}/chatgpt/finish`, { loginId, url }),
            statusSchema.partial()
        )
        await refreshSettings()
    },
    renameConversation: async (uuid: string, title: string) => {
        await call(
            () => instance.patch(`${BASE}/conversations/${uuid}/meta`, { title }),
            conversationSchema
        )
        await refreshConversations()
    },
    setConversationModel: async (uuid: string, model: TAssistantModelRef) => {
        await call(
            () => instance.patch(`${BASE}/conversations/${uuid}/meta`, { model }),
            conversationSchema
        )
        await queryClient.invalidateQueries({ queryKey: conversationKey(uuid) })
    },
    removeConversation: async (uuid: string) => {
        await call(
            () => instance.delete(`${BASE}/conversations/${uuid}`),
            z.object({ removed: z.boolean() })
        )
        queryClient.removeQueries({ queryKey: conversationKey(uuid) })
        await refreshConversations()
    },
    stop: (turnId: string) =>
        call(
            () => instance.post(`${BASE}/turns/${turnId}/stop`),
            z.object({ stopped: z.boolean() })
        ),
    refreshConversations,
    /** Балансы заново: после ответа — сразу, при открытии меню моделей — если старше olderThanMs. */
    refreshBalances: (olderThanMs = 0) =>
        queryClient.invalidateQueries({
            queryKey: [...WAVE_ASSISTANT_KEY, 'balance'],
            predicate: (query) => Date.now() - query.state.dataUpdatedAt >= olderThanMs
        })
}

/**
 * Поток событий ответа: POST chat (новый вопрос) или GET turns/:id (дочитать идущий). Ответ сервера — SSE
 * поверх fetch: EventSource не умеет POST и заголовок входа.
 */
export async function streamAssistant(
    request: { body: unknown; kind: 'chat' } | { kind: 'turn'; turnId: string },
    onEvent: (event: TAssistantTurnEvent) => void,
    signal: AbortSignal
): Promise<void> {
    const url =
        request.kind === 'chat'
            ? `${getBackendDomain()}${BASE}/chat`
            : `${getBackendDomain()}${BASE}/turns/${request.turnId}`
    const response = await fetch(url, {
        method: request.kind === 'chat' ? 'POST' : 'GET',
        headers: {
            authorization: `Bearer ${getAuthorizationToken()}`,
            'content-type': 'application/json',
            accept: 'text/event-stream',
            [REMNAWAVE_CLIENT_TYPE_HEADER]: REMNAWAVE_CLIENT_TYPE_BROWSER
        },
        ...(request.kind === 'chat' ? { body: JSON.stringify(request.body) } : {}),
        signal
    })
    if (response.status === 401 || response.status === 403) {
        logoutEvents.emit()
        throw new Error('unauthorized')
    }
    if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => null)) as null | { message?: unknown }
        const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message
        throw new Error(
            typeof message === 'string' && message ? message : `HTTP ${response.status}`
        )
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let boundary = buffer.indexOf('\n\n')
        while (boundary >= 0) {
            const chunk = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)
            const line = chunk.split('\n').find((item) => item.startsWith('data: '))
            if (line) {
                try {
                    onEvent(JSON.parse(line.slice(6)) as TAssistantTurnEvent)
                } catch {
                    // не JSON — пропускаем
                }
            }
            boundary = buffer.indexOf('\n\n')
        }
    }
}
