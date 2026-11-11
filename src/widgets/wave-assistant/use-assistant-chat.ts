import { notifications } from '@mantine/notifications'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
    conversationKey,
    streamAssistant,
    TAssistantAdvice,
    TAssistantKnowledgeWrite,
    TAssistantMessage,
    TAssistantModelRef,
    TAssistantRemembered,
    TAssistantTrailItem,
    TAssistantTurnEvent,
    useGetWaveAssistantConversation,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { waveKnowledge } from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { queryClient } from '@shared/api/query-client'

/** Ответ, который пишется прямо сейчас. */
export interface IAssistantLive {
    turnId: null | string
    user: null | TAssistantMessage
    model: null | { label: string; via: string }
    /** Ход ответа по порядку: что сказал по пути, что посмотрел. */
    trail: TAssistantTrailItem[]
    /** Последний шаг хода ещё идёт (смотрит прямо сейчас). */
    looking: boolean
    text: string
    advice: TAssistantAdvice[]
    remembered: TAssistantRemembered[]
    /** Что записал в базу знаний (статья, слова). */
    knowledge: TAssistantKnowledgeWrite[]
}

const empty = (user: null | TAssistantMessage = null): IAssistantLive => ({
    turnId: null,
    user,
    model: null,
    trail: [],
    looking: false,
    text: '',
    advice: [],
    remembered: [],
    knowledge: []
})

type TConversationData = { conversation: unknown; messages: TAssistantMessage[] }

/** Дописать сообщения в кэш беседы — без мигания до перезапроса. */
function appendToCache(uuid: string, items: TAssistantMessage[]) {
    queryClient.setQueryData<TConversationData>(conversationKey(uuid), (old) => {
        if (!old) return old
        const known = new Set(old.messages.map((message) => message.uuid))
        return {
            ...old,
            messages: [...old.messages, ...items.filter((item) => !known.has(item.uuid))]
        }
    })
}

/**
 * Беседа: сообщения с сервера + ответ, который пишется сейчас. Ушли со страницы — читать поток перестаём, а
 * сервер дописывает ответ; вернулись — дочитываем его (у беседы есть running).
 */
export function useAssistantChat(
    conversationUuid: null | string,
    onConversation?: (uuid: string) => void
) {
    const { data, isLoading } = useGetWaveAssistantConversation(conversationUuid)
    const [live, setLive] = useState<IAssistantLive | null>(null)
    const controller = useRef<AbortController | null>(null)
    /** Беседа, которую создал наш же вопрос: её появление в адресе не должно обрывать поток. */
    const owned = useRef<null | string>(null)
    const liveRef = useRef<IAssistantLive | null>(null)
    useEffect(() => {
        liveRef.current = live
    }, [live])

    const finish = useCallback((uuid: null | string, items: TAssistantMessage[]) => {
        if (uuid) {
            appendToCache(uuid, items)
            void queryClient.invalidateQueries({ queryKey: conversationKey(uuid) })
        }
        void waveAssistant.refreshConversations()
        // Ответ стоит денег: баланс — сразу и ещё раз чуть позже (провайдер может списать не мгновенно).
        void waveAssistant.refreshBalances()
        setTimeout(() => void waveAssistant.refreshBalances(), 4000)
        controller.current = null
        setLive(null)
    }, [])

    const handle = useCallback(
        (event: TAssistantTurnEvent, uuidRef: { current: null | string }) => {
            switch (event.type) {
                case 'start':
                    uuidRef.current = event.conversation.uuid
                    owned.current = event.conversation.uuid
                    setLive((prev) => ({
                        ...(prev ?? empty()),
                        turnId: event.turnId,
                        user: event.user,
                        model: event.model
                            ? { label: event.model.label, via: event.model.via }
                            : null
                    }))
                    onConversation?.(event.conversation.uuid)
                    void waveAssistant.refreshConversations()
                    break
                case 'step':
                    // Ход — строго по порядку событий: реплика, что посмотрел, следующая реплика…
                    setLive(
                        (prev) =>
                            prev && {
                                ...prev,
                                looking: true,
                                trail:
                                    prev.trail.at(-1)?.text === event.label
                                        ? prev.trail
                                        : [...prev.trail, { kind: 'look', text: event.label }]
                            }
                    )
                    break
                case 'text':
                    setLive(
                        (prev) => prev && { ...prev, looking: false, text: prev.text + event.delta }
                    )
                    break
                case 'interim':
                    // Текст перед вызовом инструментов — не ответ, а реплика по пути: в ход ответа.
                    setLive(
                        (prev) =>
                            prev && {
                                ...prev,
                                looking: false,
                                trail: prev.text.trim()
                                    ? [...prev.trail, { kind: 'say', text: prev.text.trim() }]
                                    : prev.trail,
                                text: ''
                            }
                    )
                    break
                case 'advice':
                    setLive((prev) => prev && { ...prev, advice: [...prev.advice, event.advice] })
                    break
                case 'remembered':
                    setLive(
                        (prev) =>
                            prev && { ...prev, remembered: [...prev.remembered, event.remembered] }
                    )
                    void waveKnowledge.refresh()
                    break
                case 'knowledge':
                    setLive(
                        (prev) =>
                            prev && { ...prev, knowledge: [...prev.knowledge, event.knowledge] }
                    )
                    void waveKnowledge.refresh()
                    break
                case 'done':
                case 'error': {
                    const user = liveRef.current?.user
                    const saved = event.type === 'done' ? event.message : event.saved
                    finish(uuidRef.current, [
                        ...(user && user.uuid !== 'pending' ? [user] : []),
                        ...(saved ? [saved] : [])
                    ])
                    if (event.type === 'error' && !saved)
                        notifications.show({ color: 'red', message: event.message })
                    break
                }
                case 'gone':
                    finish(uuidRef.current, [])
                    break
            }
        },
        [finish, onConversation]
    )

    const run = useCallback(
        (request: Parameters<typeof streamAssistant>[0], uuid: null | string) => {
            controller.current?.abort()
            const ctrl = new AbortController()
            controller.current = ctrl
            const uuidRef = { current: uuid }
            streamAssistant(request, (event) => handle(event, uuidRef), ctrl.signal).catch(
                (error: unknown) => {
                    if (ctrl.signal.aborted) return
                    setLive(null)
                    controller.current = null
                    notifications.show({
                        color: 'red',
                        message: error instanceof Error ? error.message : String(error)
                    })
                }
            )
        },
        [handle]
    )

    const send = useCallback(
        (
            text: string,
            options: {
                context?: { id: string; kind: 'event' | 'node' }
                model?: TAssistantModelRef
            } = {}
        ) => {
            setLive(
                empty({
                    uuid: 'pending',
                    role: 'user',
                    content: text,
                    createdAt: new Date().toISOString(),
                    extra: {}
                })
            )
            run(
                {
                    kind: 'chat',
                    body: {
                        ...(conversationUuid ? { conversationUuid } : {}),
                        text,
                        ...(options.model ? { model: options.model } : {}),
                        ...(options.context ? { context: options.context } : {})
                    }
                },
                conversationUuid
            )
        },
        [conversationUuid, run]
    )

    const stop = useCallback(() => {
        const turnId = liveRef.current?.turnId
        if (turnId) void waveAssistant.stop(turnId)
    }, [])

    // Смена беседы: перестаём читать прежний поток (ответ допишется на сервере). Своя новая беседа — не трогаем.
    useEffect(() => {
        if (conversationUuid && conversationUuid === owned.current) return
        controller.current?.abort()
        controller.current = null
        setLive(null)
    }, [conversationUuid])

    // Вернулись к беседе, где ответ ещё пишется, — дочитываем.
    const running = data?.conversation.running ?? null
    useEffect(() => {
        if (!running || controller.current || !conversationUuid) return
        setLive(empty())
        run({ kind: 'turn', turnId: running }, conversationUuid)
    }, [running, conversationUuid, run])

    useEffect(
        () => () => {
            controller.current?.abort()
        },
        []
    )

    const messages = data?.messages ?? []
    const pendingUser =
        live?.user && !messages.some((message) => message.uuid === live.user?.uuid)
            ? live.user
            : null
    return {
        busy: live !== null,
        conversation: data?.conversation ?? null,
        live,
        loading: isLoading && !!conversationUuid,
        messages: pendingUser ? [...messages, pendingUser] : messages,
        send,
        stop
    }
}
