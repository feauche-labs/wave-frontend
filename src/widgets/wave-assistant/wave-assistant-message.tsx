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
    Typography
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { BsCheckerIcon, DpiCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import { ReactNode, useState } from 'react'
import { SiAnthropic, SiOpenrouter } from 'react-icons/si'
import {
    TbAlertTriangle,
    TbBookmark,
    TbBrandOpenai,
    TbEye,
    TbRadar,
    TbRefresh
} from 'react-icons/tb'
import ReactMarkdown from 'react-markdown'
import { useNavigate } from 'react-router'
import remarkGfm from 'remark-gfm'

import {
    TAssistantAdvice,
    TAssistantMessage,
    TAssistantProviderKey,
    TAssistantRemembered,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { ROUTES } from '@shared/constants'

import classes from './wave-assistant.module.css'
import { costText, PROVIDER_COLOR } from './wave-assistant.texts'

/** Wave: сообщения чата ассистента — вопрос, ответ, советы, память, модель и стоимость. */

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

/** Markdown ответа: ссылки на ноды, события, домены панели открываются здесь же, чужие — в новой вкладке. */
export function AssistantMarkdown({ onNavigate, text }: { onNavigate?: () => void; text: string }) {
    const navigate = useNavigate()
    return (
        <Typography className={classes.md}>
            <ReactMarkdown
                components={{
                    a: ({ children, href }) => {
                        const target = href ?? ''
                        if (target.startsWith('/dashboard/'))
                            return (
                                <Anchor
                                    c="cyan.4"
                                    href={target}
                                    onClick={(event) => {
                                        event.preventDefault()
                                        onNavigate?.()
                                        navigate(target)
                                    }}
                                >
                                    {children}
                                </Anchor>
                            )
                        if (/^https?:\/\//.test(target))
                            return (
                                <Anchor c="cyan.4" href={target} rel="noreferrer" target="_blank">
                                    {children}
                                </Anchor>
                            )
                        return <span>{children}</span>
                    }
                }}
                remarkPlugins={[remarkGfm]}
            >
                {text}
            </ReactMarkdown>
        </Typography>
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
    const check = CHECKS[advice.check]
    const open = () => {
        onNavigate?.()
        if (advice.check === 'tcp') navigate(`/dashboard/open/node/${advice.nodeUuid}`)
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
        <Paper className={classes.advice} p="sm" radius="md" withBorder>
            <Group align="center" gap="sm" justify="space-between">
                <Group align="flex-start" gap="sm" style={{ flex: '1 1 260px' }} wrap="nowrap">
                    <ThemeIcon color="dark" radius="md" size={36} variant="filled">
                        {check.Icon}
                    </ThemeIcon>
                    <Stack gap={2} miw={0}>
                        <Text c="dimmed" fz="xs">
                            {tr('I recommend checking', 'Рекомендую проверить')}
                        </Text>
                        <Text fw={600} fz="sm">
                            {check.name} · {advice.nodeName}
                        </Text>
                        {advice.reason && (
                            <Text c="dimmed" fz="xs">
                                {advice.reason}
                            </Text>
                        )}
                        <Text c={advice.check === 'tcp' ? 'teal.4' : 'orange.4'} fz="xs">
                            {price}
                        </Text>
                        {where && (
                            <Text c="dimmed" fz="xs">
                                {where}
                            </Text>
                        )}
                    </Stack>
                </Group>
                <Button color="teal" onClick={open} size="xs" variant="light">
                    {tr('Open the check', 'Открыть проверку')}
                </Button>
            </Group>
        </Paper>
    )
}

/** «Запомнил: …» — поправить или забыть прямо под ответом. */
export function AssistantRemembered({ item }: { item: TAssistantRemembered }) {
    const [editing, setEditing] = useState(false)
    const [text, setText] = useState(item.text)
    const [current, setCurrent] = useState(item.text)
    const [forgotten, setForgotten] = useState(false)
    const [busy, setBusy] = useState(false)
    if (forgotten)
        return (
            <Text c="dimmed" fz="xs" fs="italic">
                {tr('Forgotten.', 'Забыто.')}
            </Text>
        )
    const save = async () => {
        setBusy(true)
        try {
            await waveAssistant.memoryUpdate(item.uuid, text)
            setCurrent(text)
            setEditing(false)
        } finally {
            setBusy(false)
        }
    }
    const forget = async () => {
        setBusy(true)
        try {
            await waveAssistant.memoryRemove(item.uuid)
            setForgotten(true)
            notifications.show({
                color: 'teal',
                message: tr('The assistant forgot it.', 'Ассистент это забыл.')
            })
        } catch {
            // уже удалено в настройках — просто прячем строку
            setForgotten(true)
        } finally {
            setBusy(false)
        }
    }
    return (
        <Box className={classes.remembered}>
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
                <Group align="flex-start" gap={8} wrap="nowrap">
                    <TbBookmark
                        color="var(--mantine-color-cyan-4)"
                        size={16}
                        style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <Text fz="xs" style={{ flex: 1 }}>
                        <Text c="cyan.4" fw={600} fz="xs" span>
                            {tr('Remembered:', 'Запомнил:')}
                        </Text>{' '}
                        {current}
                    </Text>
                    <Group gap={10} wrap="nowrap">
                        <Anchor c="dimmed" fz="xs" onClick={() => setEditing(true)}>
                            {tr('Edit', 'Изменить')}
                        </Anchor>
                        <Anchor c="dimmed" fz="xs" onClick={forget}>
                            {tr('Forget', 'Забыть')}
                        </Anchor>
                    </Group>
                </Group>
            )}
        </Box>
    )
}

/** «Посмотрел: …», пока пишет — «Смотрю: …». */
export function AssistantLooked({ current, items }: { current?: null | string; items: string[] }) {
    if (!items.length && !current) return null
    return (
        <Stack gap={4}>
            {items.length > 0 && (
                <Group align="flex-start" gap={6} wrap="nowrap">
                    <TbEye
                        color="var(--mantine-color-dimmed)"
                        size={14}
                        style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <Text c="dimmed" fz="xs">
                        {tr('Looked at:', 'Посмотрел:')} {items.join(' · ')}
                    </Text>
                </Group>
            )}
            {current && (
                <Box>
                    <Box className={classes.step}>
                        <Loader color="cyan" size={12} type="oval" />
                        <Text c="dimmed" fz="xs">
                            {tr('Looking at', 'Смотрю:')} {current}…
                        </Text>
                    </Box>
                </Box>
            )}
        </Stack>
    )
}

function Interim({ items }: { items: string[] }) {
    if (!items.length) return null
    return (
        <Stack gap={2}>
            {items.map((item, index) => (
                <Text c="dimmed" fs="italic" fz="xs" key={index} lineClamp={2}>
                    {item}
                </Text>
            ))}
        </Stack>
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
                    <Text fz="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {message.content}
                    </Text>
                </Box>
            </Stack>
        )
    }
    const extra = message.extra
    return (
        <Stack gap="sm">
            {extra.looked && extra.looked.length > 0 && <AssistantLooked items={extra.looked} />}
            <Interim items={extra.interim ?? []} />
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
            {extra.remembered?.map((item) => (
                <AssistantRemembered item={item} key={item.uuid} />
            ))}
            <MetaLine extra={extra} />
        </Stack>
    )
}

export function AssistantLiveView({
    live,
    onNavigate
}: {
    live: IAssistantLive
    onNavigate?: () => void
}) {
    return (
        <Stack gap="sm">
            <AssistantLooked current={live.text ? null : live.current} items={live.looked} />
            <Interim items={live.interim} />
            {live.text && <AssistantMarkdown onNavigate={onNavigate} text={live.text} />}
            {live.advice.map((advice) => (
                <AssistantAdviceCard
                    advice={advice}
                    key={`${advice.check}${advice.nodeUuid}`}
                    onNavigate={onNavigate}
                />
            ))}
            {live.remembered.map((item) => (
                <AssistantRemembered item={item} key={item.uuid} />
            ))}
            {live.model && (
                <Text c="dimmed" fz={11.5}>
                    {live.model.label} · {live.model.via}
                </Text>
            )}
        </Stack>
    )
}
