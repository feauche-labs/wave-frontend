import { Box, Button, Card, Drawer, Group } from '@mantine/core'
import { AssistantChat } from '@widgets/wave-assistant/wave-assistant-chat'
import { AssistantConversations } from '@widgets/wave-assistant/wave-assistant-conversations'
import classes from '@widgets/wave-assistant/wave-assistant.module.css'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbList, TbMessageChatbot, TbSettings } from 'react-icons/tb'
import { useNavigate, useSearchParams } from 'react-router'

import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'
import { useViewportFillHeight } from '@shared/hooks/use-viewport-fill-height'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: страница «Ассистент» (подход А) — слева беседы, справа чат. ?conversation=<uuid> — открытая беседа.
 */
export function WaveAssistantPage() {
    const isMobile = useIsMobile()
    const navigate = useNavigate()
    const [params, setParams] = useSearchParams()
    const [listOpen, setListOpen] = useState(false)
    const { containerRef } = useViewportFillHeight({ bottomGap: 24, minHeight: 420 })
    const active = params.get('conversation')

    const pick = (uuid: null | string) => {
        setParams(uuid ? { conversation: uuid } : {}, { replace: !uuid })
        setListOpen(false)
    }
    const list = <AssistantConversations active={active} onNew={() => pick(null)} onPick={pick} />

    return (
        <Page title={tr('Assistant', 'Ассистент')}>
            <PageHeaderShared
                actions={
                    <Group gap="xs" wrap="nowrap">
                        {isMobile && (
                            <Button
                                color="gray"
                                leftSection={<TbList size={16} />}
                                onClick={() => setListOpen(true)}
                                variant="light"
                            >
                                {tr('Conversations', 'Беседы')}
                            </Button>
                        )}
                        <Button
                            color="gray"
                            leftSection={<TbSettings size={16} />}
                            onClick={() =>
                                navigate(
                                    `${ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS}?section=assistant`
                                )
                            }
                            variant="light"
                        >
                            {isMobile
                                ? tr('Settings', 'Настройки')
                                : tr('Assistant settings', 'Настройки ассистента')}
                        </Button>
                    </Group>
                }
                description={tr(
                    'Answers from the panel data in simple words. Changes nothing',
                    'Отвечает по данным панели простыми словами. Ничего не меняет'
                )}
                icon={<TbMessageChatbot size={24} />}
                title={tr('Assistant', 'Ассистент')}
            />

            <Card p={0} ref={containerRef} withBorder>
                <Group align="stretch" gap={0} h="100%" wrap="nowrap">
                    {!isMobile && (
                        <Box className={classes.convList} p="md">
                            {list}
                        </Box>
                    )}
                    <Box h="100%" style={{ flex: 1, minWidth: 0 }}>
                        <AssistantChat
                            conversationUuid={active}
                            onConversation={(uuid) => {
                                if (uuid !== active)
                                    setParams({ conversation: uuid }, { replace: true })
                            }}
                        />
                    </Box>
                </Group>
            </Card>

            <Drawer
                onClose={() => setListOpen(false)}
                opened={listOpen}
                position="left"
                size={300}
                title={tr('Conversations', 'Беседы')}
            >
                <Box h="calc(100dvh - 90px)">{list}</Box>
            </Drawer>
        </Page>
    )
}
