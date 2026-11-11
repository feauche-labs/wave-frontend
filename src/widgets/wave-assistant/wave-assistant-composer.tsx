import {
    ActionIcon,
    Badge,
    Box,
    Button,
    CloseButton,
    Group,
    Menu,
    Paper,
    Text,
    Textarea,
    Tooltip
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbArrowUp, TbCheck, TbChevronDown, TbPlayerStopFilled, TbSettings } from 'react-icons/tb'
import { useNavigate } from 'react-router'

import {
    hasBalance,
    TAssistantModelOption,
    TAssistantModelRef,
    useGetWaveAssistantBalances,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { ROUTES } from '@shared/constants'

import { AssistantProviderIcon } from './wave-assistant-message'
import classes from './wave-assistant.module.css'
import { balanceHint, balanceLow, balanceShort } from './wave-assistant.texts'

const QUESTION_MAX = 100_000

/** Слой меню и подсказок поля — выше беседы сбоку (её слой 400), иначе они прячутся под ней. */
const POPOVER_Z = 500

/** Модель, которая отвечает: видна у поля ввода, меняется для этой беседы. */
export function AssistantModelChip({
    onChange,
    options,
    value
}: {
    onChange: (ref: TAssistantModelRef) => void
    options: TAssistantModelOption[]
    value: null | TAssistantModelRef
}) {
    const navigate = useNavigate()
    const current = options.find(
        (item) => item.provider === value?.provider && item.model === value?.model
    )
    const groups = [...new Set(options.map((item) => item.via))]
    const balances = useGetWaveAssistantBalances(
        [...new Set(options.map((item) => item.provider))].filter(hasBalance)
    )
    return (
        <Menu
            onOpen={() => void waveAssistant.refreshBalances(30_000)}
            position="top-start"
            shadow="md"
            width={330}
            withinPortal
            zIndex={POPOVER_Z}
        >
            <Menu.Target>
                <Button
                    color="gray"
                    leftSection={
                        value ? <AssistantProviderIcon provider={value.provider} size={18} /> : null
                    }
                    maw="100%"
                    rightSection={<TbChevronDown size={14} />}
                    size="compact-sm"
                    variant="subtle"
                >
                    <Text fz="sm" span truncate>
                        {current?.label ?? value?.model ?? tr('Pick a model', 'Выберите модель')}
                        {current && (
                            <Text c="dimmed" fz="xs" span>
                                {' '}
                                · {current.via}
                            </Text>
                        )}
                    </Text>
                </Button>
            </Menu.Target>
            <Menu.Dropdown mah={420} style={{ overflowY: 'auto' }}>
                {groups.map((via) => {
                    const provider = options.find((item) => item.via === via)?.provider
                    const balance = provider ? balances.get(provider) : null
                    return (
                        <Box key={via}>
                            <Menu.Label>
                                <Group gap="xs" justify="space-between" wrap="nowrap">
                                    <span>{via}</span>
                                    {balance && (
                                        <Text
                                            c={balanceLow(balance) ? 'orange.4' : 'dimmed'}
                                            fz="xs"
                                            span
                                            style={{ whiteSpace: 'nowrap' }}
                                            title={balanceHint(balance)}
                                        >
                                            {balanceShort(balance)}
                                        </Text>
                                    )}
                                </Group>
                            </Menu.Label>
                            {options
                                .filter((item) => item.via === via)
                                .map((item) => (
                                    <Menu.Item
                                        key={`${item.provider}:${item.model}`}
                                        leftSection={
                                            <AssistantProviderIcon
                                                provider={item.provider}
                                                size={18}
                                            />
                                        }
                                        onClick={() =>
                                            onChange({ provider: item.provider, model: item.model })
                                        }
                                        rightSection={
                                            item.provider === value?.provider &&
                                            item.model === value?.model ? (
                                                <TbCheck
                                                    color="var(--mantine-color-cyan-4)"
                                                    size={16}
                                                />
                                            ) : null
                                        }
                                    >
                                        <Text fz="sm">{item.label}</Text>
                                        {item.price && (
                                            <Text c="dimmed" fz={11}>
                                                {tr('per million tokens:', 'за миллион токенов:')}{' '}
                                                {item.price}
                                            </Text>
                                        )}
                                    </Menu.Item>
                                ))}
                        </Box>
                    )
                })}
                <Menu.Divider />
                <Menu.Item
                    c="dimmed"
                    leftSection={<TbSettings size={16} />}
                    onClick={() =>
                        navigate(
                            `${ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS}?section=assistant`
                        )
                    }
                >
                    {tr(
                        'Other providers — in the assistant settings',
                        'Другие провайдеры — в настройках ассистента'
                    )}
                </Menu.Item>
            </Menu.Dropdown>
        </Menu>
    )
}

/** Поле вопроса: Enter — отправить, Shift+Enter — новая строка; пока ассистент пишет — «Остановить». */
export function AssistantComposer({
    busy,
    context,
    model,
    onClearContext,
    onModel,
    onSend,
    onStop,
    options,
    placeholder
}: {
    busy: boolean
    context?: null | string
    model: null | TAssistantModelRef
    onClearContext?: () => void
    onModel: (ref: TAssistantModelRef) => void
    onSend: (text: string) => void
    onStop: () => void
    options: TAssistantModelOption[]
    placeholder?: string
}) {
    const [value, setValue] = useState('')
    const tooLong = value.length > QUESTION_MAX
    const send = () => {
        const text = value.trim()
        if (!text || busy || tooLong) return
        onSend(text)
        setValue('')
    }
    return (
        <Paper className={classes.composer} p={8} radius="lg" withBorder>
            {context && (
                <Badge
                    color="gray"
                    mb={4}
                    ml={4}
                    radius="sm"
                    rightSection={
                        onClearContext ? <CloseButton onClick={onClearContext} size={14} /> : null
                    }
                    size="md"
                    tt="none"
                    variant="light"
                >
                    {context}
                </Badge>
            )}
            <Textarea
                aria-label={tr('Message to the assistant', 'Сообщение ассистенту')}
                autosize
                maxRows={8}
                minRows={1}
                onChange={(event) => setValue(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                    ) {
                        event.preventDefault()
                        send()
                    }
                }}
                placeholder={
                    placeholder ??
                    tr(
                        'Ask about the panel or paste a text…',
                        'Спросите о панели или вставьте текст…'
                    )
                }
                px={6}
                value={value}
                variant="unstyled"
            />
            {tooLong && (
                <Text c="red.4" fz="xs" px={6}>
                    {tr(
                        `The text is too long: ${value.length} of ${QUESTION_MAX} characters. Split it into parts.`,
                        `Слишком длинный текст: ${value.length} из ${QUESTION_MAX} знаков. Разбейте его на части.`
                    )}
                </Text>
            )}
            <Group gap="xs" justify="space-between" wrap="nowrap">
                <Box miw={0} style={{ flex: 1 }}>
                    <AssistantModelChip onChange={onModel} options={options} value={model} />
                </Box>
                {busy ? (
                    <Tooltip label={tr('Stop', 'Остановить')} zIndex={POPOVER_Z}>
                        <ActionIcon
                            aria-label={tr('Stop', 'Остановить')}
                            color="gray"
                            onClick={onStop}
                            radius="xl"
                            size="lg"
                            variant="filled"
                        >
                            <TbPlayerStopFilled size={16} />
                        </ActionIcon>
                    </Tooltip>
                ) : (
                    <ActionIcon
                        aria-label={tr('Send', 'Отправить')}
                        color="cyan"
                        disabled={!value.trim() || tooLong || !model}
                        onClick={send}
                        radius="xl"
                        size="lg"
                        variant="filled"
                    >
                        <TbArrowUp size={18} />
                    </ActionIcon>
                )}
            </Group>
        </Paper>
    )
}
