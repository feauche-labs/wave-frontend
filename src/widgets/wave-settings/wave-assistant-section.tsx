import {
    Anchor,
    Badge,
    Button,
    Collapse,
    Group,
    Loader,
    Select,
    Stack,
    Switch,
    Text
} from '@mantine/core'
import { AssistantConnectModal } from '@widgets/wave-assistant/wave-assistant-connect.modal'
import { AssistantProviderIcon } from '@widgets/wave-assistant/wave-assistant-message'
import classes from '@widgets/wave-assistant/wave-assistant.module.css'
import {
    balanceHint,
    balanceLow,
    balanceText,
    builtinKnowledge,
    providerNote
} from '@widgets/wave-assistant/wave-assistant.texts'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { articlesCount, wordsCount } from '@widgets/wave-knowledge/wave-knowledge.texts'
import { useState } from 'react'
import {
    TbBook2,
    TbChevronDown,
    TbCpu,
    TbExternalLink,
    TbPlugConnected,
    TbShieldCheck
} from 'react-icons/tb'
import { useNavigate } from 'react-router'

import {
    hasBalance,
    TAssistantBalance,
    TAssistantProvider,
    TAssistantProviderKey,
    TAssistantStatus,
    useGetWaveAssistantBalances,
    useGetWaveAssistantModels,
    useGetWaveAssistantStatus,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { useGetKbArticles, useGetKbTerms } from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { ROUTES } from '@shared/constants'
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
    const balances = useGetWaveAssistantBalances(
        status.providers
            .filter((provider) => provider.connected && hasBalance(provider.key))
            .map((provider) => provider.key)
    )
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
                                    <ProviderBalance balance={balances.get(provider.key) ?? null} />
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

/** Остаток денег у шлюза — под строкой подключения; мало денег — оранжевым. */
function ProviderBalance({ balance }: { balance: null | TAssistantBalance }) {
    if (!balance) return null
    return (
        <Text c={balanceLow(balance) ? 'orange.4' : 'dimmed'} fz="xs" title={balanceHint(balance)}>
            {balanceText(balance)}
        </Text>
    )
}

function ModelCard({ status }: { status: TAssistantStatus }) {
    const models = useGetWaveAssistantModels(status.connected)
    const current = status.defaultModel
    const provider = status.providers.find((item) => item.key === current?.provider) ?? null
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
                </Stack>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}

function RightsCard({ status }: { status: TAssistantStatus }) {
    const [saving, setSaving] = useState(false)
    const web = status.web?.enabled ?? true
    const setWeb = async (enabled: boolean) => {
        setSaving(true)
        try {
            await waveAssistant.setWeb(enabled)
        } finally {
            setSaving(false)
        }
    }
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
                    <Group align="flex-start" justify="space-between" wrap="nowrap">
                        <Stack gap={2}>
                            <Text fw={500} fz="sm">
                                {tr('Write to the knowledge base', 'Записывать в базу знаний')}
                            </Text>
                            <Text c="dimmed" fz="xs">
                                {tr(
                                    'Lines in «About your panel» from your words, words in the dictionary, articles when you ask. Everything is visible under the answer and in «Knowledge base»; old versions are kept.',
                                    'Строки в «О вашей панели» с ваших слов, слова в словарь, статьи — по вашей просьбе. Всё видно под ответом и в «Базе знаний»; прежние версии сохраняются.'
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
                    <Group align="flex-start" justify="space-between" wrap="nowrap">
                        <Stack gap={2}>
                            <Text fw={500} fz="sm">
                                {tr('Open websites', 'Открывать сайты')}
                            </Text>
                            <Text c="dimmed" fz="xs">
                                {tr(
                                    'Only reads: pages by your links, documentation (Xray, Remnawave, sing-box, Mihomo) and pages of the same sites. Sends nothing and does not make up addresses. What it opened is shown under the answer.',
                                    'Только читает: страницы по вашим ссылкам, документацию (Xray, Remnawave, sing-box, Mihomo) и страницы тех же сайтов. Ничего не отправляет и адреса не придумывает. Что открыл — видно под ответом.'
                                )}
                            </Text>
                        </Stack>
                        <Switch
                            aria-label={tr('Open websites', 'Открывать сайты')}
                            checked={web}
                            color="teal.8"
                            disabled={saving}
                            onChange={(event) => void setWeb(event.currentTarget.checked)}
                            size="md"
                            style={{ flexShrink: 0 }}
                        />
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

/** База знаний: что ассистент знает о вашей панели — сколько статей и слов, переход на страницу. */
function KnowledgeCard() {
    const navigate = useNavigate()
    const articles = useGetKbArticles('', false)
    const terms = useGetKbTerms()
    const [builtinOpen, setBuiltinOpen] = useState(false)
    const known = builtinKnowledge()
    const count = (articles.data ?? []).filter((item) => item.kind === 'article').length
    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={tr(
                    'What the assistant knows about your panel: articles, «About your panel» and the dictionary. You write them; the assistant adds what it learns from your words',
                    'Что ассистент знает о вашей панели: статьи, «О вашей панели» и словарь. Пишете вы, ассистент дописывает то, что узнал с ваших слов'
                )}
                icon={<TbBook2 size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={tr('Knowledge base', 'База знаний')}
            />
            <SettingsCardShared.Content>
                <Stack gap="sm">
                    {articles.isLoading || terms.isLoading ? (
                        <Loader color="cyan" size="sm" />
                    ) : (
                        <Text fz="sm">
                            {articlesCount(count)} · {wordsCount(terms.data?.length ?? 0)}{' '}
                            {tr('in the dictionary', 'в словаре')}
                        </Text>
                    )}
                    <Group justify="space-between">
                        <Button
                            color="cyan"
                            leftSection={<TbBook2 size={16} />}
                            onClick={() => navigate(ROUTES.DASHBOARD.KNOWLEDGE)}
                            size="xs"
                            variant="light"
                        >
                            {tr('Open the knowledge base', 'Открыть базу знаний')}
                        </Button>
                        <Anchor c="dimmed" fz="xs" onClick={() => setBuiltinOpen(!builtinOpen)}>
                            {tr('Knows right away', 'Знает сразу')}: {known.length}{' '}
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

/** Wave: настройки → «Ассистент» — подключения (как в opencode), модель по умолчанию, права, база знаний. */
export function WaveAssistantSection() {
    const { data: status } = useGetWaveAssistantStatus()
    const [open, setOpen] = useState<null | TAssistantProviderKey>(null)
    if (!status) return <LoadingScreen height="40vh" />
    const provider = open ? (status.providers.find((item) => item.key === open) ?? null) : null
    return (
        <Stack gap="md">
            <Text c="dimmed" size="sm">
                {tr(
                    'Who answers, what the assistant knows and what it may do',
                    'Кто отвечает, что ассистент знает и что ему можно'
                )}
            </Text>
            <WaveSettingsGrid split={2}>
                <ProvidersCard onOpen={setOpen} status={status} />
                <ModelCard status={status} />
                <RightsCard status={status} />
                <KnowledgeCard />
            </WaveSettingsGrid>
            <AssistantConnectModal
                defaultModel={status.defaultModel}
                onClose={() => setOpen(null)}
                provider={provider}
            />
        </Stack>
    )
}
