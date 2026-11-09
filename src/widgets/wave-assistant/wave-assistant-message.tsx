import type { IAssistantLive } from './use-assistant-chat'

import {
    Anchor,
    Badge,
    Box,
    Button,
    Group,
    Loader,
    Paper,
    Stack,
    Text,
    Textarea,
    ThemeIcon,
    UnstyledButton
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { BsCheckerIcon, DpiCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import clsx from 'clsx'
import { ReactNode, useContext, useState } from 'react'
import { SiAnthropic, SiOpenrouter } from 'react-icons/si'
import {
    TbAlertTriangle,
    TbBook2,
    TbBookmark,
    TbBrandOpenai,
    TbCheck,
    TbChevronDown,
    TbChevronUp,
    TbExternalLink,
    TbEye,
    TbMessageChatbot,
    TbRadar,
    TbRefresh
} from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import {
    TAssistantAdvice,
    TAssistantKnowledgeWrite,
    TAssistantMessage,
    TAssistantProviderKey,
    TAssistantRemembered,
    TAssistantTrailItem
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { waveKnowledge } from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { ROUTES } from '@shared/constants'

import {
    AssistantAnimate,
    AssistantMarkdown,
    AssistantNodeLink,
    tidyStreaming
} from './wave-assistant-markdown'
import classes from './wave-assistant.module.css'
import { costText, placesText, PROVIDER_COLOR } from './wave-assistant.texts'

/**
 * Wave: сообщения чата ассистента (подход А «как в nodeservice») — значок ассистента у ответа, ход ответа по
 * порядку (после ответа — одна строка), сам ответ, советы, записи в базу знаний, модель и стоимость.
 */

export function AssistantProviderIcon({
    provider,
    size = 18
}: {
    provider: TAssistantProviderKey
    size?: number
}) {
    const inner = Math.round(size * 0.62)
    const glyph =
        provider === 'openai' ? (
            <TbBrandOpenai size={inner} />
        ) : provider === 'anthropic' ? (
            <SiAnthropic size={inner} />
        ) : provider === 'openrouter' ? (
            <SiOpenrouter size={inner} />
        ) : (
            <Text fw={800} fz={Math.round(size * 0.5)} lh={1}>
                {provider === 'zveno' ? 'Z' : 'G'}
            </Text>
        )
    return (
        <ThemeIcon color={PROVIDER_COLOR[provider]} radius="sm" size={size} variant="light">
            {glyph}
        </ThemeIcon>
    )
}

function AssistantAvatar() {
    return (
        <div className={classes.avatar}>
            <TbMessageChatbot size={18} />
        </div>
    )
}

/** Прежние ответы (до хода по порядку): сначала что посмотрел, потом реплики. */
const trailOf = (extra: TAssistantMessage['extra']): TAssistantTrailItem[] =>
    extra.trail ?? [
        ...(extra.looked ?? []).map((text) => ({ kind: 'look' as const, text })),
        ...(extra.interim ?? []).map((text) => ({ kind: 'say' as const, text }))
    ]

/**
 * Ход ответа по порядку: реплика → что посмотрел → следующая реплика… Пока ищет — развёрнут, последний шаг с
 * кружком; когда пишется ответ и после — одна строка «Как искал ответ», по нажатию раскрывается.
 */
function AssistantTrail({
    collapsed,
    items,
    looking,
    onNavigate
}: {
    collapsed: boolean
    items: TAssistantTrailItem[]
    looking: boolean
    onNavigate?: () => void
}) {
    const [open, setOpen] = useState(false)
    const animate = useContext(AssistantAnimate)
    if (!items.length) return null
    const looks = items.filter((item) => item.kind === 'look').length
    if (collapsed && !open)
        return (
            <UnstyledButton className={classes.trailToggle} onClick={() => setOpen(true)}>
                <TbEye size={14} />
                <span>
                    {tr('How I searched', 'Как искал ответ')}
                    {looks ? ` · ${placesText(looks)}` : ''}
                </span>
                <TbChevronDown size={13} />
            </UnstyledButton>
        )
    return (
        <Stack gap={6}>
            <div className={classes.trail}>
                {items.map((item, index) =>
                    item.kind === 'say' ? (
                        <div className={clsx(classes.trailSay, animate && classes.in)} key={index}>
                            <AssistantMarkdown compact onNavigate={onNavigate} text={item.text} />
                        </div>
                    ) : (
                        <div className={clsx(classes.trailLook, animate && classes.in)} key={index}>
                            {looking && index === items.length - 1 ? (
                                <Loader color="cyan" size={11} />
                            ) : (
                                <TbCheck color="var(--mantine-color-teal-5)" size={13} />
                            )}
                            {item.url && /^https?:\/\//i.test(item.url) ? (
                                <Anchor
                                    className={classes.trailLink}
                                    href={item.url}
                                    rel="noopener noreferrer"
                                    target="_blank"
                                    underline="hover"
                                >
                                    {item.text}{' '}
                                    <TbExternalLink size={11} style={{ verticalAlign: -1 }} />
                                </Anchor>
                            ) : (
                                item.text
                            )}
                        </div>
                    )
                )}
            </div>
            {collapsed && (
                <UnstyledButton className={classes.trailToggle} onClick={() => setOpen(false)}>
                    <TbChevronUp size={13} />
                    <span>{tr('Collapse', 'Свернуть')}</span>
                </UnstyledButton>
            )}
        </Stack>
    )
}

function Thinking() {
    return (
        <Group className={classes.in} gap={8}>
            <Loader color="cyan" size={12} type="dots" />
            <Text c="dimmed" fz={12.5}>
                {tr('Thinking…', 'Думаю…')}
            </Text>
        </Group>
    )
}

const CHECKS: Record<TAssistantAdvice['check'], { Icon: ReactNode; name: string }> = {
    bs: { name: 'BS Checker', Icon: <BsCheckerIcon size={20} /> },
    dpi: { name: 'DPI Checker', Icon: <DpiCheckerIcon size={20} /> },
    tcp: { name: 'Check-Host', Icon: <TbRadar color="var(--mantine-color-cyan-4)" size={20} /> }
}

/** Карточка «Рекомендую проверить»: проверку запускает владелец — кнопка открывает нужное место. */
export function AssistantAdviceCard({
    advice,
    onNavigate
}: {
    advice: TAssistantAdvice
    onNavigate?: () => void
}) {
    const navigate = useNavigate()
    const animate = useContext(AssistantAnimate)
    const check = CHECKS[advice.check]
    const open = () => {
        onNavigate?.()
        if (advice.check === 'tcp') showModal('nodes_editNodeModal', { nodeUuid: advice.nodeUuid })
        else if (advice.check === 'dpi')
            navigate(`${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?node=${advice.nodeUuid}`)
        else navigate(`${ROUTES.DASHBOARD.INTEGRATIONS.BS}?node=${advice.nodeUuid}`)
    }
    const price =
        advice.check === 'tcp'
            ? tr('Free · up to half a minute', 'Бесплатно · до полуминуты')
            : tr('Paid · the price is shown before the start', 'Платно · цена видна до запуска')
    const where =
        advice.check === 'tcp'
            ? tr(
                  'Opens the node window — there «Check» → «Check-Host».',
                  'Откроется окно ноды — там «Проверить» → «Check-Host».'
              )
            : null
    return (
        <div className={clsx(classes.advice, animate && classes.in)}>
            <Group align="center" gap="sm" justify="space-between">
                <Group align="flex-start" gap="sm" style={{ flex: '1 1 260px' }} wrap="nowrap">
                    <ThemeIcon color="dark" radius="md" size={34} variant="filled">
                        {check.Icon}
                    </ThemeIcon>
                    <Stack gap={1} miw={0}>
                        <Text c="dimmed" fz={12}>
                            {tr('I recommend checking', 'Рекомендую проверить')}
                        </Text>
                        <Text c="white" fw={600} fz={13.5}>
                            {check.name} ·{' '}
                            <AssistantNodeLink onNavigate={onNavigate} uuid={advice.nodeUuid}>
                                {advice.nodeName}
                            </AssistantNodeLink>
                        </Text>
                        {advice.reason && (
                            <Text c="dimmed" fz={12}>
                                {advice.reason}
                            </Text>
                        )}
                        <Text c={advice.check === 'tcp' ? 'teal.4' : 'orange.4'} fz={12}>
                            {price}
                        </Text>
                        {where && (
                            <Text c="dimmed" fz={12}>
                                {where}
                            </Text>
                        )}
                    </Stack>
                </Group>
                <Button color="teal" onClick={open} size="xs" variant="light">
                    {tr('Open the check', 'Открыть проверку')}
                </Button>
            </Group>
        </div>
    )
}

/** «Запомнил: …» — строка в «О вашей панели»: поправить или забыть прямо под ответом. */
export function AssistantRemembered({
    item,
    onNavigate
}: {
    item: TAssistantRemembered
    onNavigate?: () => void
}) {
    const navigate = useNavigate()
    const [editing, setEditing] = useState(false)
    const [text, setText] = useState(item.text)
    const [current, setCurrent] = useState(item.text)
    const [forgotten, setForgotten] = useState(false)
    const [busy, setBusy] = useState(false)
    const animate = useContext(AssistantAnimate)
    if (forgotten)
        return (
            <Text c="dimmed" fs="italic" fz="xs">
                {tr('Forgotten.', 'Забыто.')}
            </Text>
        )
    const fail = (error: unknown) =>
        notifications.show({
            color: 'red',
            message: error instanceof Error ? error.message : String(error)
        })
    const save = async () => {
        setBusy(true)
        try {
            await waveKnowledge.remember(text, current)
            setCurrent(text)
            setEditing(false)
        } catch (error) {
            fail(error)
        } finally {
            setBusy(false)
        }
    }
    const forget = async () => {
        setBusy(true)
        try {
            const result = await waveKnowledge.forget(current)
            setForgotten(true)
            notifications.show({
                color: 'teal',
                message: result.removed
                    ? tr('The assistant forgot it.', 'Ассистент это забыл.')
                    : tr(
                          'This line is no longer in «About your panel».',
                          'Этой строки в «О вашей панели» уже нет.'
                      )
            })
        } catch (error) {
            fail(error)
        } finally {
            setBusy(false)
        }
    }
    return (
        <Box className={clsx(classes.remembered, animate && classes.in)}>
            {editing ? (
                <Stack gap={6}>
                    <Textarea
                        autosize
                        maxRows={4}
                        minRows={1}
                        onChange={(event) => setText(event.currentTarget.value)}
                        size="xs"
                        value={text}
                    />
                    <Group gap="xs" justify="flex-end">
                        <Button
                            color="gray"
                            onClick={() => setEditing(false)}
                            size="compact-xs"
                            variant="subtle"
                        >
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="cyan"
                            disabled={!text.trim()}
                            loading={busy}
                            onClick={save}
                            size="compact-xs"
                            variant="light"
                        >
                            {tr('Save', 'Сохранить')}
                        </Button>
                    </Group>
                </Stack>
            ) : (
                <div className={classes.rememberedRow}>
                    <TbBookmark
                        color="var(--mantine-color-cyan-4)"
                        size={15}
                        style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <Text fz={12.5} style={{ flex: '1 1 220px' }}>
                        <Text c="cyan.4" fw={600} fz={12.5} span>
                            {tr('Remembered:', 'Запомнил:')}
                        </Text>{' '}
                        {current}
                    </Text>
                    <Group gap={10} wrap="nowrap">
                        <Anchor
                            c="dimmed"
                            fz="xs"
                            onClick={() => {
                                onNavigate?.()
                                navigate(ROUTES.DASHBOARD.KNOWLEDGE)
                            }}
                        >
                            {tr('About your panel', 'О вашей панели')}
                        </Anchor>
                        <Anchor c="dimmed" fz="xs" onClick={() => setEditing(true)}>
                            {tr('Edit', 'Изменить')}
                        </Anchor>
                        <Anchor c="dimmed" fz="xs" onClick={busy ? undefined : forget}>
                            {tr('Forget', 'Забыть')}
                        </Anchor>
                    </Group>
                </div>
            )}
        </Box>
    )
}

/** «Записал в базу знаний: «…»» / «Добавил в словарь: …» — со ссылкой открыть. */
export function AssistantKnowledgeWritten({
    item,
    onNavigate
}: {
    item: TAssistantKnowledgeWrite
    onNavigate?: () => void
}) {
    const navigate = useNavigate()
    const animate = useContext(AssistantAnimate)
    const open = (target: string) => {
        onNavigate?.()
        navigate(target)
    }
    return (
        <Box className={clsx(classes.remembered, animate && classes.in)}>
            <div className={classes.rememberedRow}>
                <TbBook2
                    color="var(--mantine-color-cyan-4)"
                    size={15}
                    style={{ flexShrink: 0, marginTop: 2 }}
                />
                <Text fz={12.5} style={{ flex: '1 1 220px' }}>
                    <Text c="cyan.4" fw={600} fz={12.5} span>
                        {item.kind === 'terms'
                            ? tr('Added to the dictionary:', 'Добавил в словарь:')
                            : item.updated
                              ? tr('Added to the article:', 'Дополнил статью:')
                              : tr('Saved to the knowledge base:', 'Записал в базу знаний:')}
                    </Text>{' '}
                    {item.kind === 'terms' ? item.words.join(', ') : `«${item.title}»`}
                </Text>
                <Anchor
                    c="dimmed"
                    fz="xs"
                    onClick={() =>
                        open(
                            item.kind === 'terms'
                                ? `${ROUTES.DASHBOARD.KNOWLEDGE}?view=dictionary&q=${encodeURIComponent(item.words[0] ?? '')}`
                                : `${ROUTES.DASHBOARD.KNOWLEDGE}?article=${item.uuid}`
                        )
                    }
                >
                    {item.kind === 'terms'
                        ? tr('Open the dictionary', 'Открыть словарь')
                        : tr('Open', 'Открыть')}
                </Anchor>
            </div>
        </Box>
    )
}

function MetaLine({ extra }: { extra: TAssistantMessage['extra'] }) {
    if (!extra.model) return null
    const cost = costText(extra)
    return (
        <Group gap={6} wrap="nowrap">
            <AssistantProviderIcon provider={extra.model.provider} size={16} />
            <Text c="dimmed" fz={11.5}>
                {[
                    extra.model.label,
                    extra.model.via,
                    cost,
                    extra.seconds ? `${extra.seconds} ${tr('s', 'с')}` : null
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </Text>
        </Group>
    )
}

export function AssistantMessageView({
    message,
    onNavigate,
    onRetry
}: {
    message: TAssistantMessage
    onNavigate?: () => void
    onRetry?: () => void
}) {
    if (message.role === 'user') {
        return (
            <Stack align="flex-end" gap={4}>
                {message.extra.context && (
                    <Badge color="gray" radius="sm" size="sm" tt="none" variant="light">
                        {message.extra.context.label}
                    </Badge>
                )}
                <Box className={classes.userBubble} maw="85%">
                    {message.content}
                </Box>
            </Stack>
        )
    }
    const extra = message.extra
    return (
        <Group align="flex-start" gap={12} wrap="nowrap">
            <AssistantAvatar />
            <Stack gap={10} pt={5} style={{ flex: 1, minWidth: 0 }}>
                <AssistantTrail
                    collapsed
                    items={trailOf(extra)}
                    looking={false}
                    onNavigate={onNavigate}
                />
                {message.content && (
                    <AssistantMarkdown onNavigate={onNavigate} text={message.content} />
                )}
                {extra.stopped && (
                    <Text c="dimmed" fs="italic" fz="xs">
                        {tr('Stopped.', 'Остановлено.')}
                    </Text>
                )}
                {extra.error && !extra.stopped && (
                    <Paper className={classes.error} p="sm" radius="md" withBorder>
                        <Group gap="sm" justify="space-between" wrap="nowrap">
                            <Group align="flex-start" gap={8} wrap="nowrap">
                                <TbAlertTriangle
                                    color="var(--mantine-color-red-4)"
                                    size={18}
                                    style={{ flexShrink: 0 }}
                                />
                                <Text fz="sm">{extra.error}</Text>
                            </Group>
                            {onRetry && (
                                <Button
                                    color="gray"
                                    leftSection={<TbRefresh size={14} />}
                                    onClick={onRetry}
                                    size="xs"
                                    variant="default"
                                >
                                    {tr('Retry', 'Повторить')}
                                </Button>
                            )}
                        </Group>
                    </Paper>
                )}
                {extra.advice?.map((advice) => (
                    <AssistantAdviceCard
                        advice={advice}
                        key={`${advice.check}${advice.nodeUuid}`}
                        onNavigate={onNavigate}
                    />
                ))}
                {extra.remembered?.map((item, index) => (
                    <AssistantRemembered
                        item={item}
                        key={`${index}-${item.text}`}
                        onNavigate={onNavigate}
                    />
                ))}
                {extra.knowledge?.map((item, index) => (
                    <AssistantKnowledgeWritten item={item} key={index} onNavigate={onNavigate} />
                ))}
                <MetaLine extra={extra} />
            </Stack>
        </Group>
    )
}

/** Сколько знаков ответа уже пришло, чтобы свернуть ход: короткий текст бывает репликой перед новым шагом. */
const ANSWER_STARTED = 160

export function AssistantLiveView({
    live,
    onNavigate
}: {
    live: IAssistantLive
    onNavigate?: () => void
}) {
    // Короткий текст печатается строкой хода: чаще всего это реплика перед новым шагом («уточню оплаты»), и так
    // она не прыгает из ответа в ход. Длиннее — это уже ответ: ход сворачивается в одну строку.
    const answering = live.text.length > ANSWER_STARTED
    const saying = !answering && live.text.trim() ? tidyStreaming(live.text) : ''
    const idle = !live.looking && !live.text.trim()
    return (
        <AssistantAnimate.Provider value>
            <Group align="flex-start" gap={12} wrap="nowrap">
                <AssistantAvatar />
                <Stack gap={10} pt={5} style={{ flex: 1, minWidth: 0 }}>
                    <AssistantTrail
                        collapsed={answering}
                        items={saying ? [...live.trail, { kind: 'say', text: saying }] : live.trail}
                        looking={live.looking}
                        onNavigate={onNavigate}
                    />
                    {idle && <Thinking />}
                    {answering && (
                        <AssistantMarkdown
                            onNavigate={onNavigate}
                            text={tidyStreaming(live.text)}
                        />
                    )}
                    {live.advice.map((advice) => (
                        <AssistantAdviceCard
                            advice={advice}
                            key={`${advice.check}${advice.nodeUuid}`}
                            onNavigate={onNavigate}
                        />
                    ))}
                    {live.remembered.map((item, index) => (
                        <AssistantRemembered
                            item={item}
                            key={`${index}-${item.text}`}
                            onNavigate={onNavigate}
                        />
                    ))}
                    {live.knowledge.map((item, index) => (
                        <AssistantKnowledgeWritten
                            item={item}
                            key={index}
                            onNavigate={onNavigate}
                        />
                    ))}
                </Stack>
            </Group>
        </AssistantAnimate.Provider>
    )
}
