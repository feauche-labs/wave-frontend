import { Box, Button, Card, Drawer, Group } from '@mantine/core'
import { AssistantChat } from '@widgets/wave-assistant/wave-assistant-chat'
import { AssistantConversations } from '@widgets/wave-assistant/wave-assistant-conversations'
import classes from '@widgets/wave-assistant/wave-assistant.module.css'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TbList, TbMessageChatbot, TbSettings } from 'react-icons/tb'
import { useNavigate, useSearchParams } from 'react-router'

import { useGetWaveAssistantConversations } from '@shared/api/hooks/wave/wave-assistant.hooks'
import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'
import { useRemembered } from '@shared/hooks/use-remembered'
import { Page, PageHeaderShared } from '@shared/ui'

const isConversationId = (value: unknown): value is null | string =>
    value === null || (typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value))

/** Ниже этой высоты чат не ужимается — на совсем низком окне страница листается. */
const MIN_CHAT_HEIGHT = 300

/**
 * Страница ровно по высоте окна: снизу то же поле, что даёт оболочка панели (как слева и справа), ничего не
 * листается. Шапка и карточка стоят колонкой — карточка берёт остаток, поэтому высота шапки ей не мешает.
 */
function useFitWindow() {
    const pageRef = useRef<HTMLDivElement>(null)
    const cardRef = useRef<HTMLDivElement>(null)

    useLayoutEffect(() => {
        const page = pageRef.current
        const card = cardRef.current
        if (!page || !card) return undefined
        const main = page.closest('main')
        const update = () => {
            const top = page.getBoundingClientRect().top + window.scrollY
            const gap = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0
            const header = card.getBoundingClientRect().top - page.getBoundingClientRect().top
            page.style.height = `${Math.max(window.innerHeight - top - gap, header + MIN_CHAT_HEIGHT)}px`
        }
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])

    return { cardRef, pageRef }
}

/**
 * Wave: страница «Ассистент» (подход А) — слева беседы, справа чат. ?conversation=<uuid> — открытая беседа.
 */
export function WaveAssistantPage() {
    const isMobile = useIsMobile()
    const navigate = useNavigate()
    const [params, setParams] = useSearchParams()
    const [listOpen, setListOpen] = useState(false)
    const { cardRef, pageRef } = useFitWindow()
    const active = params.get('conversation')
    const [remembered, setRemembered] = useRemembered<null | string>(
        'wave-assistant-conversation',
        null,
        isConversationId
    )
    const conversations = useGetWaveAssistantConversations('')

    // Открытая беседа запоминается; вернулись на страницу без неё в адресе — открываем ту же (если её не удалили).
    useEffect(() => {
        if (active) setRemembered(active)
    }, [active, setRemembered])
    useEffect(() => {
        if (active || !remembered || !conversations.isFetchedAfterMount) return
        if (conversations.data?.some((item) => item.uuid === remembered))
            setParams({ conversation: remembered }, { replace: true })
        else setRemembered(null)
    }, [
        active,
        remembered,
        conversations.isFetchedAfterMount,
        conversations.data,
        setParams,
        setRemembered
    ])

    const pick = (uuid: null | string) => {
        if (!uuid) setRemembered(null)
        setParams(uuid ? { conversation: uuid } : {}, { replace: !uuid })
        setListOpen(false)
    }
    const list = <AssistantConversations active={active} onNew={() => pick(null)} onPick={pick} />

    return (
        <Page
            ref={pageRef}
            style={{ display: 'flex', flexDirection: 'column' }}
            title={tr('Assistant', 'Ассистент')}
        >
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

            <Card p={0} ref={cardRef} style={{ flex: 1, minHeight: 0 }} withBorder>
                <Group align="stretch" gap={0} style={{ flex: 1, minHeight: 0 }} wrap="nowrap">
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
