import { Anchor, Drawer, Group, Text } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { TbArrowUpRight, TbMessageChatbot } from 'react-icons/tb'
import { useNavigate } from 'react-router'
import { create } from 'zustand'

import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'

import { AssistantChat, IAssistantChatContext } from './wave-assistant-chat'

/**
 * Wave: «Спросить ассистента» из окна ноды и со страницы события — беседа сбоку, вопрос уходит с данными этой
 * ноды или события. «Открыть в ассистенте» — эта же беседа на странице «Ассистент».
 */
interface IAssistantDrawerStore {
    close: () => void
    context: IAssistantChatContext | null
    conversationUuid: null | string
    open: (context: IAssistantChatContext) => void
    opened: boolean
    setConversation: (uuid: string) => void
    /** Беседу удалили — сбоку она больше не открывается (следующий вопрос начнёт новую). */
    forget: (uuid: string) => void
}

export const useAssistantDrawer = create<IAssistantDrawerStore>()((set) => ({
    opened: false,
    context: null,
    conversationUuid: null,
    // Та же нода или то же событие — продолжаем прежнюю беседу; другое место — новая, чтобы не смешивать.
    open: (context) =>
        set((state) =>
            state.context?.kind === context.kind && state.context.id === context.id
                ? { opened: true, context }
                : { opened: true, context, conversationUuid: null }
        ),
    close: () => set({ opened: false }),
    setConversation: (uuid) => set({ conversationUuid: uuid }),
    forget: (uuid) =>
        set((state) => (state.conversationUuid === uuid ? { conversationUuid: null } : state))
}))

export function WaveAssistantDrawer() {
    const isMobile = useIsMobile()
    const navigate = useNavigate()
    const { close, context, conversationUuid, opened, setConversation } = useAssistantDrawer()
    return (
        <Drawer
            onClose={close}
            opened={opened}
            padding={0}
            position="right"
            size={isMobile ? '100%' : 500}
            styles={{
                body: { display: 'flex', flexDirection: 'column', height: 'calc(100% - 60px)' },
                header: { paddingInline: 16 }
            }}
            title={
                <Group gap={8} wrap="nowrap">
                    <TbMessageChatbot color="var(--mantine-color-cyan-4)" size={20} />
                    <Text fw={700}>{tr('Assistant', 'Ассистент')}</Text>
                    {conversationUuid && (
                        <Anchor
                            c="cyan.4"
                            fz="xs"
                            ml="sm"
                            onClick={() => {
                                close()
                                navigate(
                                    `${ROUTES.DASHBOARD.ASSISTANT}?conversation=${conversationUuid}`
                                )
                            }}
                        >
                            {tr('Open in the assistant', 'Открыть в ассистенте')}{' '}
                            <TbArrowUpRight size={12} />
                        </Anchor>
                    )}
                </Group>
            }
            zIndex={400}
        >
            {opened && (
                <AssistantChat
                    context={context}
                    conversationUuid={conversationUuid}
                    onConversation={setConversation}
                    onNavigate={close}
                />
            )}
        </Drawer>
    )
}
