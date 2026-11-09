import {
    ActionIcon,
    Anchor,
    Badge,
    Button,
    Collapse,
    Group,
    Loader,
    Select,
    Stack,
    Text,
    Textarea
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { AssistantConnectModal } from '@widgets/wave-assistant/wave-assistant-connect.modal'
import { AssistantProviderIcon } from '@widgets/wave-assistant/wave-assistant-message'
import classes from '@widgets/wave-assistant/wave-assistant.module.css'
import {
    balanceText,
    builtinKnowledge,
    providerNote
} from '@widgets/wave-assistant/wave-assistant.texts'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import {
    TbBookmark,
    TbChevronDown,
    TbCpu,
    TbExternalLink,
    TbPencil,
    TbPlugConnected,
    TbPlus,
    TbShieldCheck,
    TbTrash
} from 'react-icons/tb'

import {
    TAssistantMemory,
    TAssistantProvider,
    TAssistantProviderKey,
    TAssistantStatus,
    useGetWaveAssistantBalance,
    useGetWaveAssistantMemory,
    useGetWaveAssistantModels,
    useGetWaveAssistantStatus,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { LoadingScreen } from '@shared/ui'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { WaveSettingsGrid } from './wave-settings-parts'

/** Что подключено — одной строкой под именем провайдера. */
function connectedLine(provider: TAssistantProvider): string {
    if (provider.method === 'subscription')
        return `${tr('ChatGPT subscription', 'Подписка ChatGPT')}${provider.account?.email ? ` · ${provider.account.email}` : ''}`
    if (provider.typed) return `${tr('Models', 'Модели')}: ${provider.models.join(', ')}`
    return tr('Connected by key', 'Подключён по ключу')
}

function ProvidersCard({
    onOpen,
    status
}: {
    onOpen: (key: TAssistantProviderKey) => void
    status: TAssistantStatus
}) {
    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={tr(
                    'Through whom the assistant answers. You can connect several and switch the model right in the chat',
                    'Через кого отвечает ассистент. Можно подключить несколько и менять модель прямо в чате'
                )}
                icon={<TbPlugConnected size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={tr('Connections', 'Подключения')}
            />
            <SettingsCardShared.Content>
                <Stack gap={0}>
                    {status.providers.map((provider) => (
                        <Group
                            className={classes.row}
                            gap="md"
                            justify="space-between"
                            key={provider.key}
                            wrap="nowrap"
                        >
                            <Group gap="sm" style={{ minWidth: 0 }} wrap="nowrap">
                                <AssistantProviderIcon provider={provider.key} size={34} />
                                <Stack gap={2} miw={0}>
                                    <Group gap={8}>
                                        <Text fw={600} fz="sm">
                                            {provider.name}
                                        </Text>
                                        {provider.connected && (
                                            <Badge
                                                color="teal"
                                                radius="sm"
                                                size="sm"
                                                tt="none"
                                                variant="light"
                                            >
                                                {tr('Connected', 'Подключён')}
                                            </Badge>
                                        )}
                                    </Group>
                                    <Text c="dimmed" fz="xs" lineClamp={2}>
                                        {provider.connected
                                            ? connectedLine(provider)
                                            : providerNote(provider.key)}
                                    </Text>
                                </Stack>
                            </Group>
                            <Button
                                color={provider.connected ? 'gray' : 'cyan'}
                                onClick={() => onOpen(provider.key)}
                                size="xs"
                                style={{ flexShrink: 0 }}
                                variant={provider.connected ? 'default' : 'light'}
                            >
                                {provider.connected
                                    ? tr('Change', 'Изменить')
                                    : tr('Connect', 'Подключить')}
                            </Button>
                        </Group>
                    ))}
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}

function ModelCard({ status }: { status: TAssistantStatus }) {
    const models = useGetWaveAssistantModels(status.connected)
    const current = status.defaultModel
    const provider = status.providers.find((item) => item.key === current?.provider) ?? null
    const balance = useGetWaveAssistantBalance(
        provider?.typed && provider.connected ? provider.key : null
    )
    const [saving, setSaving] = useState(false)
    const groups = [...new Set((models.data ?? []).map((item) => item.via))]
    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={tr(
                    'New conversations start with it. In the chat the model can be changed for a conversation',
                    'С неё начинается новая беседа. В чате модель меняется для беседы'
                )}
                icon={<TbCpu size={24} />}
                iconColor="violet"
                iconVariant="soft"
                title={tr('Default model', 'Модель по умолчанию')}
            />
            <SettingsCardShared.Content>
                <Stack gap="sm">
                    <Select
                        allowDeselect={false}
                        data={groups.map((via) => ({
                            group: via,
                            items: (models.data ?? [])
                                .filter((item) => item.via === via)
                                .map((item) => ({
                                    value: `${item.provider}::${item.model}`,
                                    label: item.label
                                }))
                        }))}
                        disabled={!status.connected || saving}
                        nothingFoundMessage={tr('Nothing found', 'Ничего не нашлось')}
                        onChange={async (value) => {
                            if (!value) return
                            const [key, ...rest] = value.split('::')
                            setSaving(true)
                            try {
                                await waveAssistant.setDefault({
                                    provider: key as TAssistantProviderKey,
                                    model: rest.join('::')
                                })
                            } finally {
                                setSaving(false)
                            }
                        }}
                        placeholder={
                            status.connected
                                ? tr('Pick a model', 'Выберите модель')
                                : tr('Connect a provider first', 'Сначала подключите провайдера')
                        }
                        rightSection={models.isLoading || saving ? <Loader size={14} /> : undefined}
                        searchable
                        value={current ? `${current.provider}::${current.model}` : null}
                    />
                    {provider?.method === 'subscription' && (
                        <Anchor
                            c="cyan.4"
                            fz="xs"
                            href={status.usageUrl}
                            rel="noreferrer"
                            target="_blank"
                        >
                            {tr(
                                'Subscription limit left — on the ChatGPT page',
                                'Остаток лимита подписки — на странице ChatGPT'
                            )}{' '}
                            <TbExternalLink size={12} style={{ verticalAlign: -1 }} />
                        </Anchor>
                    )}
                    {balance.data && (
                        <Text c="dimmed" fz="xs">
                            {provider?.name}: {balanceText(balance.data)}
                        </Text>
                    )}
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}

function RightsCard() {
    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={tr(
                    'What the assistant may do in the panel',
                    'Что ассистенту можно в панели'
                )}
                icon={<TbShieldCheck size={24} />}
                iconColor="teal"
                iconVariant="soft"
                title={tr('Rights', 'Права')}
            />
            <SettingsCardShared.Content>
                <Stack gap="md">
                    <Group align="flex-start" justify="space-between" wrap="nowrap">
                        <Stack gap={2}>
                            <Text fw={500} fz="sm">
                                {tr('See the whole panel', 'Смотреть всю панель')}
                            </Text>
                            <Text c="dimmed" fz="xs">
                                {tr(
                                    'Nodes, events, users, payments, settings, the log. It does not see secrets: subscription keys and links, passwords, tokens. Usernames that look like Telegram IDs are masked.',
                                    'Ноды, события, пользователи, оплаты, настройки, журнал. Секретов не видит: ключей и ссылок подписок, паролей, токенов. Имена пользователей вида Telegram ID скрыты.'
                                )}
                            </Text>
                        </Stack>
                        <Badge
                            color="teal"
                            radius="sm"
                            style={{ flexShrink: 0 }}
                            tt="none"
                            variant="light"
                        >
                            {tr('On', 'Включено')}
                        </Badge>
                    </Group>
                    <Group
                        align="flex-start"
                        className={classes.muted}
                        justify="space-between"
                        wrap="nowrap"
                    >
                        <Stack gap={2}>
                            <Text fw={500} fz="sm">
                                {tr('Actions in the panel', 'Действия в панели')}
                            </Text>
                            <Text c="dimmed" fz="xs">
                                {tr(
                                    'Not yet — the assistant changes nothing. Later, for example: install a node on a server.',
                                    'Пока нет — ассистент ничего не меняет. Позже, например: установить ноду на сервер.'
                                )}
                            </Text>
                        </Stack>
                        <Badge
                            color="gray"
                            radius="sm"
                            style={{ flexShrink: 0 }}
                            tt="none"
                            variant="light"
                        >
                            {tr('Not yet', 'Пока нет')}
                        </Badge>
                    </Group>
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}

/** Правка заметки: окно с полем; пустую не сохраняем. */
function editNote(initial: string, title: string, onSave: (text: string) => Promise<void>) {
    let text = initial
    modals.openConfirmModal({
        title,
        centered: true,
        children: (
            <Textarea
                autosize
                data-autofocus
                defaultValue={initial}
                maxLength={500}
                minRows={2}
                onChange={(event) => {
                    text = event.currentTarget.value
                }}
                placeholder={tr(
                    'For example: «Dacha» is what I call the node Finland-1',
                    'Например: «Дача» — так я называю ноду «Финляндия-1»'
                )}
            />
        ),
        labels: { confirm: tr('Save', 'Сохранить'), cancel: tr('Cancel', 'Отмена') },
        confirmProps: { color: 'cyan' },
        onConfirm: () => {
            if (text.trim()) void onSave(text.trim())
        }
    })
}

function MemoryRow({ item }: { item: TAssistantMemory }) {
    const when = new Date(item.updatedAt).toLocaleDateString(tr('en-US', 'ru-RU'), {
        day: 'numeric',
        month: 'long'
    })
    return (
        <Group
            align="flex-start"
            className={classes.row}
            gap="md"
            justify="space-between"
            wrap="nowrap"
        >
            <Stack gap={2} miw={0}>
                <Text fz="sm" style={{ overflowWrap: 'anywhere' }}>
                    {item.text}
                </Text>
                <Text c="dimmed" fz="xs">
                    {item.author === 'assistant'
                        ? tr('Written by the assistant', 'Записал ассистент')
                        : tr('Written by you', 'Записали вы')}{' '}
                    · {when}
                    {item.conversationTitle
                        ? ` · ${tr('from', 'из беседы')} «${item.conversationTitle}»`
                        : ''}
                </Text>
            </Stack>
            <Group gap={4} wrap="nowrap">
                <ActionIcon
                    aria-label={tr('Edit', 'Изменить')}
                    color="gray"
                    onClick={() =>
                        editNote(item.text, tr('Edit the note', 'Изменить заметку'), (text) =>
                            waveAssistant.memoryUpdate(item.uuid, text)
                        )
                    }
                    variant="subtle"
                >
                    <TbPencil size={16} />
                </ActionIcon>
                <ActionIcon
                    aria-label={tr('Delete', 'Удалить')}
                    color="red"
                    onClick={() =>
                        modals.openConfirmModal({
                            title: tr('Delete the note?', 'Удалить заметку?'),
                            centered: true,
                            children: <Text fz="sm">{item.text}</Text>,
                            labels: {
                                confirm: tr('Delete', 'Удалить'),
                                cancel: tr('Cancel', 'Отмена')
                            },
                            confirmProps: { color: 'red', variant: 'soft' },
                            onConfirm: () => void waveAssistant.memoryRemove(item.uuid)
                        })
                    }
                    variant="subtle"
                >
                    <TbTrash size={16} />
                </ActionIcon>
            </Group>
        </Group>
    )
}

function MemoryCard() {
    const { data, isLoading } = useGetWaveAssistantMemory()
    const [builtinOpen, setBuiltinOpen] = useState(false)
    const known = builtinKnowledge()
    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={tr(
                    'The assistant writes down explanations and notes about your panel itself, to understand you at a glance. You can edit or delete them',
                    'Ассистент сам записывает пояснения и заметки о вашей панели, чтобы понимать вас с полуслова. Можно поправить или удалить'
                )}
                icon={<TbBookmark size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={tr('Memory', 'Память')}
            />
            <SettingsCardShared.Content>
                <Stack gap="sm">
                    {isLoading ? (
                        <Loader color="cyan" size="sm" />
                    ) : (data ?? []).length === 0 ? (
                        <Text c="dimmed" fz="sm">
                            {tr(
                                'Empty for now. Explain your words in the chat — for example, «BS is a whitelist server» — and the assistant will remember.',
                                'Пока пусто. Объясните в чате свои слова — например, «Дача — это нода Финляндия-1», — и ассистент запомнит.'
                            )}
                        </Text>
                    ) : (
                        <Stack gap={0}>
                            {(data ?? []).map((item) => (
                                <MemoryRow item={item} key={item.uuid} />
                            ))}
                        </Stack>
                    )}
                    <Group justify="space-between">
                        <Button
                            color="cyan"
                            leftSection={<TbPlus size={16} />}
                            onClick={() =>
                                editNote(
                                    '',
                                    tr('Add a note', 'Добавить заметку'),
                                    waveAssistant.memoryAdd
                                )
                            }
                            size="xs"
                            variant="light"
                        >
                            {tr('Add a note', 'Добавить заметку')}
                        </Button>
                        <Anchor c="dimmed" fz="xs" onClick={() => setBuiltinOpen(!builtinOpen)}>
                            {tr('Knows right away, without memory', 'Знает сразу, без памяти')}:{' '}
                            {known.length}{' '}
                            <TbChevronDown
                                size={12}
                                style={{
                                    transform: builtinOpen ? 'rotate(180deg)' : undefined,
                                    verticalAlign: -1
                                }}
                            />
                        </Anchor>
                    </Group>
                    <Collapse expanded={builtinOpen}>
                        <Stack gap={4} pt={4}>
                            {known.map((item) => (
                                <Text c="dimmed" fz="xs" key={item}>
                                    • {item}
                                </Text>
                            ))}
                        </Stack>
                    </Collapse>
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}

/** Wave: настройки → «Ассистент» — подключения (как в opencode), модель по умолчанию, права, память. */
export function WaveAssistantSection() {
    const { data: status } = useGetWaveAssistantStatus()
    const [open, setOpen] = useState<null | TAssistantProviderKey>(null)
    if (!status) return <LoadingScreen height="40vh" />
    const provider = open ? (status.providers.find((item) => item.key === open) ?? null) : null
    return (
        <Stack gap="md">
            <Text c="dimmed" size="sm">
                {tr(
                    'Who answers, what the assistant remembers and what it may do',
                    'Кто отвечает, что ассистент помнит и что ему можно'
                )}
            </Text>
            <WaveSettingsGrid split={2}>
                <ProvidersCard onOpen={setOpen} status={status} />
                <ModelCard status={status} />
                <RightsCard />
                <MemoryCard />
            </WaveSettingsGrid>
            <AssistantConnectModal
                defaultModel={status.defaultModel}
                onClose={() => setOpen(null)}
                provider={provider}
            />
        </Stack>
    )
}
