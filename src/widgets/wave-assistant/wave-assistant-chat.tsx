import {
    Box,
    Button,
    Center,
    Group,
    Loader,
    ScrollArea,
    Stack,
    Text,
    ThemeIcon
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useRef, useState } from 'react'
import { TbMessageChatbot, TbPlugConnected } from 'react-icons/tb'
import { useNavigate } from 'react-router'

import {
    conversationKey,
    TAssistantModelRef,
    useGetWaveAssistantModels,
    useGetWaveAssistantStatus,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { queryClient } from '@shared/api/query-client'
import { ROUTES } from '@shared/constants'

import { useAssistantChat } from './use-assistant-chat'
import { AssistantComposer } from './wave-assistant-composer'
import { AssistantNodesProvider } from './wave-assistant-markdown'
import { AssistantLiveView, AssistantMessageView } from './wave-assistant-message'
import { contextSuggestions, generalSuggestions } from './wave-assistant.texts'

export interface IAssistantChatContext {
    kind: 'event' | 'node'
    id: string
    label: string
}

/** Ничего не подключено — сразу, куда идти. */
function NotConnected({ onNavigate }: { onNavigate?: () => void }) {
    const navigate = useNavigate()
    return (
        <Center h="100%" p="xl">
            <Stack align="center" gap="sm" maw={420}>
                <ThemeIcon color="cyan" radius="xl" size={48} variant="light">
                    <TbPlugConnected size={26} />
                </ThemeIcon>
                <Text fw={600} ta="center">
                    {tr('Connect a provider', 'Подключите провайдера')}
                </Text>
                <Text c="dimmed" fz="sm" ta="center">
                    {tr(
                        'The assistant answers through a model of your choice: ChatGPT subscription, OpenAI, Anthropic, OpenRouter, zveno.ai or GPTunnel.',
                        'Ассистент отвечает через выбранную вами модель: подписку ChatGPT, OpenAI, Anthropic, OpenRouter, zveno.ai или GPTunnel.'
                    )}
                </Text>
                <Button
                    color="cyan"
                    onClick={() => {
                        onNavigate?.()
                        navigate(
                            `${ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS}?section=assistant`
                        )
                    }}
                    variant="light"
                >
                    {tr('Open the assistant settings', 'Открыть настройки ассистента')}
                </Button>
            </Stack>
        </Center>
    )
}

/**
 * Чат ассистента — на странице «Ассистент» и в беседе сбоку (из окна ноды и со страницы события). Сообщения,
 * ответ по мере написания, готовые вопросы, поле с выбором модели.
 */
export function AssistantChat({
    context,
    conversationUuid,
    onConversation,
    onNavigate
}: {
    context?: IAssistantChatContext | null
    conversationUuid: null | string
    onConversation?: (uuid: string) => void
    onNavigate?: () => void
}) {
    const status = useGetWaveAssistantStatus()
    const connected = !!status.data?.connected
    const options = useGetWaveAssistantModels(connected)
    const chat = useAssistantChat(conversationUuid, onConversation)
    const [pendingModel, setPendingModel] = useState<null | TAssistantModelRef>(null)
    const [contextOn, setContextOn] = useState(true)
    const viewport = useRef<HTMLDivElement>(null)
    const stick = useRef(true)

    const model = chat.conversation?.model ?? pendingModel ?? status.data?.defaultModel ?? null
    const firstQuestion = !chat.conversation && chat.messages.length === 0
    const activeContext = context && contextOn && firstQuestion ? context : null

    const onModel = (ref: TAssistantModelRef) => {
        if (chat.conversation) void waveAssistant.setConversationModel(chat.conversation.uuid, ref)
        else setPendingModel(ref)
    }
    const send = (text: string) =>
        chat.send(text, {
            ...(chat.conversation ? {} : pendingModel ? { model: pendingModel } : {}),
            ...(activeContext
                ? { context: { kind: activeContext.kind, id: activeContext.id } }
                : {})
        })

    // Держимся низа, пока владелец сам не прокрутил вверх.
    const contentKey = `${chat.messages.length}:${chat.live?.text.length ?? 0}:${chat.live?.trail.length ?? 0}`
    useEffect(() => {
        const element = viewport.current
        if (element && stick.current) element.scrollTo({ top: element.scrollHeight })
    }, [contentKey])
    useEffect(() => {
        stick.current = true
    }, [conversationUuid])

    // zveno считает точную сумму после ответа — перечитываем беседу в те же сроки, что сервер её спрашивает.
    const costPending = chat.messages.some((message) => message.extra.costPending)
    useEffect(() => {
        if (!costPending || !conversationUuid) return undefined
        const timers = [3000, 7000, 17_000, 48_000].map((ms) =>
            window.setTimeout(
                () =>
                    void queryClient.invalidateQueries({
                        queryKey: conversationKey(conversationUuid)
                    }),
                ms
            )
        )
        return () => timers.forEach((timer) => window.clearTimeout(timer))
    }, [costPending, conversationUuid])

    if (status.isLoading)
        return (
            <Center h="100%">
                <Loader color="cyan" size="sm" />
            </Center>
        )
    if (!connected) return <NotConnected onNavigate={onNavigate} />

    const retryOf = (index: number) => {
        const question = chat.messages
            .slice(0, index)
            .reverse()
            .find((message) => message.role === 'user')
        return question && !chat.busy ? () => chat.send(question.content) : undefined
    }
    const suggestions = activeContext
        ? contextSuggestions(activeContext.kind)
        : generalSuggestions()

    return (
        <Stack gap={0} h="100%" style={{ minHeight: 0 }}>
            <ScrollArea
                offsetScrollbars
                onScrollPositionChange={({ y }) => {
                    const element = viewport.current
                    if (element)
                        stick.current = element.scrollHeight - y - element.clientHeight < 80
                }}
                px="md"
                style={{ flex: 1, minHeight: 0 }}
                viewportRef={viewport}
            >
                {chat.loading ? (
                    <Center py={60}>
                        <Loader color="cyan" size="sm" />
                    </Center>
                ) : chat.messages.length === 0 && !chat.live ? (
                    <Stack align="center" gap="md" py={48}>
                        <ThemeIcon color="cyan" radius="xl" size={44} variant="light">
                            <TbMessageChatbot size={24} />
                        </ThemeIcon>
                        <Text c="dimmed" fz="sm" maw={420} ta="center">
                            {activeContext
                                ? activeContext.kind === 'node'
                                    ? tr(
                                          'Ask about this node — the assistant sees its data.',
                                          'Спросите про эту ноду — ассистент видит её данные.'
                                      )
                                    : tr(
                                          'Ask about this event — the assistant sees its data.',
                                          'Спросите про это событие — ассистент видит его данные.'
                                      )
                                : tr(
                                      'Ask about nodes, events, payments — anything in the panel. The assistant explains in simple words and changes nothing.',
                                      'Спросите о нодах, событиях, оплатах — о чём угодно в панели. Ассистент объясняет простыми словами и ничего не меняет.'
                                  )}
                        </Text>
                        <Group gap={8} justify="center">
                            {suggestions.map((item) => (
                                <Button
                                    color="gray"
                                    key={item}
                                    onClick={() => send(item)}
                                    radius="xl"
                                    size="xs"
                                    variant="default"
                                >
                                    {item}
                                </Button>
                            ))}
                        </Group>
                    </Stack>
                ) : (
                    <AssistantNodesProvider>
                        <Stack gap="xl" py="md">
                            {chat.messages.map((message, index) => (
                                <AssistantMessageView
                                    key={message.uuid}
                                    message={message}
                                    onNavigate={onNavigate}
                                    onRetry={message.extra.error ? retryOf(index) : undefined}
                                />
                            ))}
                            {chat.live && (
                                <AssistantLiveView live={chat.live} onNavigate={onNavigate} />
                            )}
                        </Stack>
                    </AssistantNodesProvider>
                )}
            </ScrollArea>
            <Box p="sm" pt={4}>
                <AssistantComposer
                    busy={chat.busy}
                    context={activeContext?.label ?? null}
                    model={model}
                    onClearContext={activeContext ? () => setContextOn(false) : undefined}
                    onModel={onModel}
                    onSend={send}
                    onStop={chat.stop}
                    options={options.data ?? []}
                />
            </Box>
        </Stack>
    )
}
