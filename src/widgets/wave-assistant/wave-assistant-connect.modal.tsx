import {
    ActionIcon,
    Anchor,
    Button,
    Group,
    Loader,
    Modal,
    PasswordInput,
    SegmentedControl,
    Select,
    Stack,
    Text,
    TextInput,
    ThemeIcon
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useState } from 'react'
import { TbCheck, TbExternalLink, TbPlus, TbX } from 'react-icons/tb'

import {
    TAssistantListedModel,
    TAssistantModelRef,
    TAssistantProvider,
    TAssistantTest,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'
import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { AssistantProviderIcon } from './wave-assistant-message'
import { balanceText } from './wave-assistant.texts'

const TYPED_MODELS_MAX = 10

/** Шаг входа: номер в кружке и что сделать. */
function Step({ children, n, title }: { children?: React.ReactNode; n: number; title: string }) {
    return (
        <Group align="flex-start" gap="sm" wrap="nowrap">
            <ThemeIcon color="cyan" radius="xl" size={24} variant="light">
                <Text fw={700} fz="xs">
                    {n}
                </Text>
            </ThemeIcon>
            <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
                <Text fz="sm">{title}</Text>
                {children}
            </Stack>
        </Group>
    )
}

const ExternalLink = ({ href, label }: { href: string; label: string }) => (
    <Anchor c="cyan.4" fz="xs" href={href} rel="noreferrer" target="_blank">
        {label} <TbExternalLink size={12} style={{ verticalAlign: -1 }} />
    </Anchor>
)

/** Вход подпиской ChatGPT: ссылка → вход у OpenAI → адрес из строки браузера → панель меняет его на доступ. */
function SubscriptionBody({
    guard,
    onDone,
    provider
}: {
    guard: IGuard
    onDone: () => void
    provider: TAssistantProvider
}) {
    const [login, setLogin] = useState<null | { expiresAt: string; loginId: string; url: string }>(
        null
    )
    const [loadingLink, setLoadingLink] = useState(true)
    const [pasted, setPasted] = useState('')
    const [busy, setBusy] = useState(false)
    useReportGuard(guard, !!pasted.trim(), busy)

    const fresh = async () => {
        setLoadingLink(true)
        try {
            setLogin(await waveAssistant.chatgptStart())
        } finally {
            setLoadingLink(false)
        }
    }
    // Ссылка для входа — сразу при открытии: настоящая ссылка в кнопке, без всплывающих окон.
    useEffect(() => {
        let alive = true
        waveAssistant
            .chatgptStart()
            .then((value) => {
                if (alive) setLogin(value)
            })
            .catch(() => undefined)
            .finally(() => {
                if (alive) setLoadingLink(false)
            })
        return () => {
            alive = false
        }
    }, [])

    const finish = async () => {
        if (!login) return
        setBusy(true)
        try {
            await waveAssistant.chatgptFinish(login.loginId, pasted.trim())
            notifications.show({
                color: 'teal',
                message: tr('ChatGPT subscription connected.', 'Подписка ChatGPT подключена.')
            })
            setPasted('')
            onDone()
        } catch {
            // текст ошибки показало общее уведомление; ссылка одноразовая — берём новую
            void fresh()
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            {provider.method === 'subscription' && provider.account && (
                <Group gap={8}>
                    <TbCheck color="var(--mantine-color-teal-4)" size={18} />
                    <Text fz="sm">
                        {tr('Connected:', 'Подключено:')} {provider.account.email ?? 'ChatGPT'}
                    </Text>
                </Group>
            )}
            <Text c="dimmed" fz="sm">
                {tr(
                    'Sign in with your ChatGPT Plus or Pro account. Answers are not paid separately — they use the subscription limit (the same as in ChatGPT).',
                    'Вход вашей учётной записью ChatGPT Plus или Pro. За ответы отдельно не платите — тратится лимит подписки (тот же, что в ChatGPT).'
                )}
            </Text>
            <Step
                n={1}
                title={tr('Open the ChatGPT sign-in page', 'Откройте страницу входа ChatGPT')}
            >
                <Group gap="sm">
                    <Button
                        color="gray"
                        component="a"
                        disabled={!login}
                        href={login?.url}
                        leftSection={
                            loadingLink ? <Loader size={14} /> : <TbExternalLink size={16} />
                        }
                        target="_blank"
                        variant="default"
                        w="fit-content"
                    >
                        {tr('Open the sign-in page', 'Открыть страницу входа')}
                    </Button>
                    <Anchor c="dimmed" fz="xs" onClick={fresh}>
                        {tr('New link', 'Новая ссылка')}
                    </Anchor>
                </Group>
                <Text c="dimmed" fz="xs">
                    {tr('The link works for 10 minutes.', 'Ссылка действует 10 минут.')}
                </Text>
            </Step>
            <Step
                n={2}
                title={tr(
                    'Sign in and allow access. Then the browser opens a page at 127.0.0.1 and shows «This site can’t be reached» — that is expected.',
                    'Войдите и разрешите доступ. После этого браузер откроет страницу с адресом 127.0.0.1 и покажет «Не удаётся подключиться» — так и должно быть.'
                )}
            />
            <Step
                n={3}
                title={tr(
                    'Copy the address of that page from the browser bar and paste it here',
                    'Скопируйте адрес этой страницы из строки браузера и вставьте сюда'
                )}
            >
                <TextInput
                    onChange={(event) => setPasted(event.currentTarget.value)}
                    placeholder="http://127.0.0.1:1455/auth/callback?code=…"
                    value={pasted}
                />
                <Button
                    color="cyan"
                    disabled={!pasted.trim() || !login}
                    loading={busy}
                    onClick={finish}
                    w="fit-content"
                >
                    {tr('Connect', 'Подключить')}
                </Button>
            </Step>
        </Stack>
    )
}

/** OpenAI по ключу и Anthropic: ключ проверяется списком моделей, модель по умолчанию — из него. */
function KeyListBody({
    defaultModel,
    guard,
    onDone,
    provider
}: {
    defaultModel: null | TAssistantModelRef
    guard: IGuard
    onDone: () => void
    provider: TAssistantProvider
}) {
    const saved = provider.method === 'key'
    // Подключение второго провайдера не перебивает уже выбранную модель по умолчанию.
    const offerDefault = !defaultModel || defaultModel.provider === provider.key
    const [key, setKey] = useState('')
    const [models, setModels] = useState<null | TAssistantListedModel[]>(null)
    const [model, setModel] = useState<null | string>(null)
    const [busy, setBusy] = useState(false)
    useReportGuard(guard, !!key.trim() || !!model, busy)

    const check = async () => {
        setBusy(true)
        try {
            const list = await waveAssistant.providerModels(provider.key, key.trim() || undefined)
            setModels(list)
            if (!model && list[0]) setModel(list[0].id)
        } catch {
            setModels(null)
        } finally {
            setBusy(false)
        }
    }
    const save = async () => {
        setBusy(true)
        try {
            await waveAssistant.connect(provider.key, key.trim() ? { key: key.trim() } : {})
            if (model && offerDefault)
                await waveAssistant.setDefault({ provider: provider.key, model })
            notifications.show({
                color: 'teal',
                message: tr(`${provider.name} connected.`, `${provider.name} подключён.`)
            })
            onDone()
        } finally {
            setBusy(false)
        }
    }
    return (
        <Stack gap="md">
            <PasswordInput
                description={
                    <ExternalLink
                        href={provider.keysUrl}
                        label={tr('Where to get a key', 'Где взять ключ')}
                    />
                }
                label={tr('Key', 'Ключ')}
                onChange={(event) => {
                    setKey(event.currentTarget.value)
                    setModels(null)
                }}
                placeholder={
                    saved
                        ? tr(
                              'The key is saved — leave empty or paste a new one',
                              'Ключ сохранён — оставьте пустым или вставьте новый'
                          )
                        : provider.key === 'anthropic'
                          ? 'sk-ant-…'
                          : 'sk-…'
                }
                value={key}
            />
            {!models ? (
                <Button
                    color="cyan"
                    disabled={!key.trim() && !saved}
                    loading={busy}
                    onClick={check}
                    variant="light"
                    w="fit-content"
                >
                    {tr('Check the key', 'Проверить ключ')}
                </Button>
            ) : (
                <>
                    <Group gap={8}>
                        <TbCheck color="var(--mantine-color-teal-4)" size={18} />
                        <Text fz="sm">
                            {tr(
                                `The key works · ${models.length} models`,
                                `Ключ работает · моделей: ${models.length}`
                            )}
                        </Text>
                    </Group>
                    {offerDefault && (
                        <Select
                            allowDeselect={false}
                            data={models.map((item) => ({
                                value: item.id,
                                label: item.price
                                    ? `${item.name} — ${item.price} ${tr('per million', 'за миллион')}`
                                    : item.name
                            }))}
                            description={tr(
                                'Only models that can look at the panel (call tools) are shown',
                                'Показаны только модели, которые умеют смотреть панель (вызывать инструменты)'
                            )}
                            label={tr('Default model', 'Модель по умолчанию')}
                            onChange={setModel}
                            searchable
                            value={model}
                        />
                    )}
                </>
            )}
            <Group justify="flex-end">
                <Button color="cyan" disabled={!saved && !key.trim()} loading={busy} onClick={save}>
                    {tr('Save', 'Сохранить')}
                </Button>
            </Group>
        </Stack>
    )
}

function TestLine({ result }: { result: TAssistantTest }) {
    const color = !result.ok ? 'red.4' : result.tools ? 'teal.4' : 'orange.4'
    return (
        <Stack gap={2}>
            <Text c={color} fz="xs">
                {result.message}
            </Text>
            {result.balance && (
                <Text c="dimmed" fz="xs">
                    {balanceText(result.balance)}
                </Text>
            )}
        </Stack>
    )
}

/** Шлюзы: ключ и модели — вписывают сами; каждую можно проверить пробным вопросом. */
function GatewayBody({
    guard,
    onDone,
    provider
}: {
    guard: IGuard
    onDone: () => void
    provider: TAssistantProvider
}) {
    const saved = provider.method === 'key'
    const [key, setKey] = useState('')
    const [models, setModels] = useState<string[]>(provider.models.length ? provider.models : [''])
    const [tests, setTests] = useState<Record<number, null | TAssistantTest | 'busy'>>({})
    const [busy, setBusy] = useState(false)
    const changed =
        !!key.trim() ||
        models.join('\n') !== (provider.models.length ? provider.models : ['']).join('\n')
    useReportGuard(guard, changed, busy)

    const test = async (index: number) => {
        setTests((prev) => ({ ...prev, [index]: 'busy' }))
        try {
            const result = await waveAssistant.test(provider.key, {
                ...(key.trim() ? { key: key.trim() } : {}),
                model: models[index].trim()
            })
            setTests((prev) => ({ ...prev, [index]: result }))
        } catch {
            setTests((prev) => ({ ...prev, [index]: null }))
        }
    }
    const save = async () => {
        setBusy(true)
        try {
            await waveAssistant.connect(provider.key, {
                ...(key.trim() ? { key: key.trim() } : {}),
                models: models.map((item) => item.trim()).filter(Boolean)
            })
            notifications.show({
                color: 'teal',
                message: tr(`${provider.name} saved.`, `${provider.name}: сохранено.`)
            })
            onDone()
        } finally {
            setBusy(false)
        }
    }
    const filled = models.some((item) => item.trim())
    return (
        <Stack gap="md">
            <PasswordInput
                description={
                    <ExternalLink
                        href={provider.keysUrl}
                        label={tr('Where to get a key', 'Где взять ключ')}
                    />
                }
                label={tr('Key', 'Ключ')}
                onChange={(event) => setKey(event.currentTarget.value)}
                placeholder={
                    saved
                        ? tr(
                              'The key is saved — leave empty or paste a new one',
                              'Ключ сохранён — оставьте пустым или вставьте новый'
                          )
                        : tr(
                              'A key from the provider account',
                              'Ключ из личного кабинета провайдера'
                          )
                }
                value={key}
            />
            <Stack gap={6}>
                <Text fw={500} fz="sm">
                    {tr('Models', 'Модели')}
                </Text>
                <Text c="dimmed" fz="xs">
                    {tr(
                        `Enter the name as on the provider website, e.g. «${provider.example ?? ''}». The model must be able to call tools — otherwise the assistant cannot look at the panel.`,
                        `Впишите название, как на сайте провайдера, например «${provider.example ?? ''}». Нужна модель, которая умеет вызывать инструменты, — иначе ассистент не сможет смотреть панель.`
                    )}
                </Text>
                {models.map((item, index) => {
                    const result = tests[index]
                    return (
                        <Stack gap={4} key={index}>
                            <Group gap={6} wrap="nowrap">
                                <TextInput
                                    onChange={(event) => {
                                        const value = event.currentTarget.value
                                        setModels((prev) =>
                                            prev.map((old, at) => (at === index ? value : old))
                                        )
                                        setTests((prev) => ({ ...prev, [index]: null }))
                                    }}
                                    placeholder={provider.example ?? ''}
                                    style={{ flex: 1 }}
                                    value={item}
                                />
                                <Button
                                    color="gray"
                                    disabled={!item.trim() || (!saved && !key.trim())}
                                    loading={result === 'busy'}
                                    onClick={() => test(index)}
                                    variant="default"
                                >
                                    {tr('Check', 'Проверить')}
                                </Button>
                                {models.length > 1 && (
                                    <ActionIcon
                                        aria-label={tr('Remove', 'Убрать')}
                                        color="gray"
                                        onClick={() => {
                                            setModels((prev) =>
                                                prev.filter((_, at) => at !== index)
                                            )
                                            setTests({})
                                        }}
                                        variant="subtle"
                                    >
                                        <TbX size={16} />
                                    </ActionIcon>
                                )}
                            </Group>
                            {result && result !== 'busy' && <TestLine result={result} />}
                        </Stack>
                    )
                })}
                <Group gap="md">
                    {models.length < TYPED_MODELS_MAX && (
                        <Anchor
                            c="dimmed"
                            fz="xs"
                            onClick={() => setModels((prev) => [...prev, ''])}
                        >
                            <TbPlus size={12} style={{ verticalAlign: -1 }} />{' '}
                            {tr('one more model', 'ещё модель')}
                        </Anchor>
                    )}
                    {provider.modelsUrl && (
                        <ExternalLink
                            href={provider.modelsUrl}
                            label={tr(
                                `Models on the ${provider.name} website`,
                                `Список моделей на сайте ${provider.name}`
                            )}
                        />
                    )}
                </Group>
            </Stack>
            <Group justify="flex-end">
                <Button
                    color="cyan"
                    disabled={!filled || (!saved && !key.trim())}
                    loading={busy}
                    onClick={save}
                >
                    {tr('Save', 'Сохранить')}
                </Button>
            </Group>
        </Stack>
    )
}

/** Содержимое окна: способ входа (у OpenAI — подписка или ключ) и форма. */
function ConnectContent({
    defaultModel,
    guard,
    onClose,
    onDisconnect,
    provider
}: {
    defaultModel: null | TAssistantModelRef
    guard: IGuard
    onClose: () => void
    onDisconnect: () => void
    provider: TAssistantProvider
}) {
    const [method, setMethod] = useState<'key' | 'subscription'>(
        () => provider.method ?? (provider.methods[0] === 'subscription' ? 'subscription' : 'key')
    )
    const disconnect = onDisconnect
    return (
        <Stack gap="lg">
            {provider.methods.length > 1 && (
                <SegmentedControl
                    data={[
                        {
                            value: 'subscription',
                            label: tr('ChatGPT subscription', 'Подписка ChatGPT')
                        },
                        { value: 'key', label: tr('Key', 'Ключ') }
                    ]}
                    fullWidth
                    onChange={(value) => setMethod(value === 'key' ? 'key' : 'subscription')}
                    value={method}
                />
            )}
            {provider.methods.length > 1 && method === 'subscription' ? (
                <SubscriptionBody
                    guard={guard}
                    key={`${provider.key}-sub`}
                    onDone={onClose}
                    provider={provider}
                />
            ) : provider.typed ? (
                <GatewayBody
                    guard={guard}
                    key={provider.key}
                    onDone={onClose}
                    provider={provider}
                />
            ) : (
                <KeyListBody
                    defaultModel={defaultModel}
                    guard={guard}
                    key={`${provider.key}-key`}
                    onDone={onClose}
                    provider={provider}
                />
            )}
            {provider.connected && (
                <Group justify="flex-start">
                    <Button color="red" onClick={disconnect} size="xs" variant="subtle">
                        {tr('Disconnect', 'Отключить')}
                    </Button>
                </Group>
            )}
        </Stack>
    )
}

/** Окно подключения провайдера: как в opencode — способ входа, ключ, модели; «Отключить» — у подключённого. */
export function AssistantConnectModal({
    defaultModel,
    onClose,
    provider
}: {
    defaultModel: null | TAssistantModelRef
    onClose: () => void
    provider: null | TAssistantProvider
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)

    const disconnect = () => {
        if (!provider) return
        guard.ask({
            title: tr(`Disconnect ${provider.name}?`, `Отключить ${provider.name}?`),
            centered: true,
            children: (
                <Text fz="sm">
                    {tr(
                        'The assistant will stop answering through it. The key or the sign-in is deleted from the panel.',
                        'Ассистент перестанет отвечать через него. Ключ или вход удаляются из панели.'
                    )}
                </Text>
            ),
            labels: { confirm: tr('Disconnect', 'Отключить'), cancel: tr('Cancel', 'Отмена') },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: async () => {
                await waveAssistant.disconnect(provider.key)
                notifications.show({
                    color: 'teal',
                    message: tr(`${provider.name} disconnected.`, `${provider.name} отключён.`)
                })
                onClose()
            }
        })
    }

    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={!!provider}
            size={580}
            title={
                provider && (
                    <Group gap={10}>
                        <AssistantProviderIcon provider={provider.key} size={28} />
                        <Text fw={700}>
                            {provider.connected
                                ? provider.name
                                : tr(`Connect ${provider.name}`, `Подключить ${provider.name}`)}
                        </Text>
                    </Group>
                )
            }
        >
            {provider && (
                <ConnectContent
                    defaultModel={defaultModel}
                    guard={guard}
                    key={provider.key}
                    onClose={onClose}
                    onDisconnect={disconnect}
                    provider={provider}
                />
            )}
        </Modal>
    )
}
