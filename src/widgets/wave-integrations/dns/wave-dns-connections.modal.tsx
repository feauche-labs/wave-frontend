import {
    Badge,
    Button,
    Card,
    Group,
    Modal,
    PasswordInput,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { FormEvent, useState } from 'react'
import { TbPlugConnected, TbRefresh, TbTrash } from 'react-icons/tb'

import { TWaveIntegrationStatus } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { DnsProviderIcon } from '../integration-icons'
import { keyProblem } from '../key-check'
import { plural } from './wave-dns-parts'

/**
 * Wave: подключения DNS — аккаунты Cloudflare и REG.RU, через которые панель читает и меняет записи. Доступы
 * хранятся в панели зашифрованными и в браузер обратно не приходят.
 */

export interface IDnsAccountActions {
    busy: null | string
    onConnect: (
        provider: 'cloudflare' | 'regru',
        credentials: { apiKey?: string; password?: string; username?: string }
    ) => Promise<boolean>
    onDisconnect: (provider: 'cloudflare' | 'regru') => Promise<void>
    onRefresh: (provider: 'cloudflare' | 'regru') => Promise<void>
}

function Account({
    actions,
    status
}: {
    actions: IDnsAccountActions
    status: TWaveIntegrationStatus
}) {
    const provider = status.provider as 'cloudflare' | 'regru'
    const [token, setToken] = useState('')
    const [login, setLogin] = useState('')
    const [password, setPassword] = useState('')
    const [editing, setEditing] = useState(!status.connected)
    const tokenProblem = provider === 'cloudflare' ? keyProblem(token) : null
    const filled =
        provider === 'cloudflare'
            ? token.trim().length >= 8 && !tokenProblem
            : !!login.trim() && !!password
    const busy = actions.busy === `connect:${provider}`

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!filled) return
        const ok = await actions.onConnect(
            provider,
            provider === 'cloudflare'
                ? { apiKey: token.trim() }
                : { username: login.trim(), password }
        )
        if (ok) {
            setToken('')
            setPassword('')
            setEditing(false)
        }
    }

    const confirmDisconnect = () =>
        modals.openConfirmModal({
            title: tr(
                `Disconnect ${provider === 'cloudflare' ? 'Cloudflare' : 'REG.RU'}?`,
                `Отключить ${provider === 'cloudflare' ? 'Cloudflare' : 'REG.RU'}?`
            ),
            children: (
                <Text size="sm">
                    {tr(
                        'The saved access is deleted from the panel, the records of this account leave the page, and their automatic replacement stops.',
                        'Сохранённые доступы удалятся из панели, записи этого аккаунта пропадут со страницы, и их автозамена остановится.'
                    )}
                </Text>
            ),
            labels: { confirm: tr('Disconnect', 'Отключить'), cancel: tr('Cancel', 'Отмена') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: () => void actions.onDisconnect(provider)
        })

    return (
        <Card p="md">
            <Group gap="sm" justify="space-between" mb="sm" wrap="nowrap">
                <Group gap="sm" miw={0} wrap="nowrap">
                    <DnsProviderIcon provider={provider} size={22} />
                    <Stack gap={0} miw={0}>
                        <Text c="white" fw={600}>
                            {provider === 'cloudflare' ? 'Cloudflare' : 'REG.RU'}
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {status.connected
                                ? `${tr('Checked', 'Проверено')} ${status.checkedAt ? when(Date.parse(status.checkedAt)) : '—'} · ${tr(
                                      `${status.domains.length} domains`,
                                      `${status.domains.length} ${plural(status.domains.length, 'домен', 'домена', 'доменов')}`
                                  )}`
                                : provider === 'cloudflare'
                                  ? tr(
                                        'An API token with Zone Read and DNS Read; for replacing records — DNS Edit.',
                                        'API-токен с правами Zone Read и DNS Read, для замены записей — DNS Edit.'
                                    )
                                  : tr(
                                        'The account login and the API password from the REG.RU account.',
                                        'Логин аккаунта и пароль API из личного кабинета REG.RU.'
                                    )}
                        </Text>
                    </Stack>
                </Group>
                <Badge
                    color={status.connected ? 'teal' : 'gray'}
                    radius="sm"
                    style={{ textTransform: 'none', flexShrink: 0 }}
                    variant="light"
                >
                    {status.connected
                        ? tr('Connected', 'Подключён')
                        : tr('Not connected', 'Не подключён')}
                </Badge>
            </Group>

            {editing ? (
                <form onSubmit={submit}>
                    <Stack gap="sm">
                        {provider === 'cloudflare' ? (
                            <PasswordInput
                                description={tr(
                                    'Exactly an API token is needed — the Global API Key will not do.',
                                    'Нужен именно API-токен — глобальный ключ Cloudflare не подойдёт.'
                                )}
                                error={tokenProblem}
                                label={tr('API token', 'API-токен')}
                                onChange={(event) => setToken(event.currentTarget.value)}
                                placeholder={tr('Paste the token', 'Вставьте токен')}
                                value={token}
                            />
                        ) : (
                            <>
                                <TextInput
                                    label={tr('Account login', 'Логин аккаунта')}
                                    onChange={(event) => setLogin(event.currentTarget.value)}
                                    value={login}
                                />
                                <PasswordInput
                                    description={tr(
                                        'Not the account password — the separate API password from the REG.RU settings.',
                                        'Не пароль от аккаунта, а отдельный пароль API из настроек REG.RU.'
                                    )}
                                    label={tr('API password', 'Пароль API')}
                                    onChange={(event) => setPassword(event.currentTarget.value)}
                                    value={password}
                                />
                            </>
                        )}
                        <Group gap="sm" justify="flex-end">
                            {status.connected && (
                                <Button
                                    color="gray"
                                    onClick={() => setEditing(false)}
                                    variant="subtle"
                                >
                                    {tr('Cancel', 'Отмена')}
                                </Button>
                            )}
                            <Button
                                color="cyan"
                                disabled={!filled}
                                leftSection={<TbPlugConnected size={16} />}
                                loading={busy}
                                type="submit"
                                variant="soft"
                            >
                                {busy
                                    ? tr('Checking…', 'Проверяю…')
                                    : status.connected
                                      ? tr('Save access', 'Сохранить доступы')
                                      : tr('Connect', 'Подключить')}
                            </Button>
                        </Group>
                        <Text c="dimmed" fz={12}>
                            {tr(
                                'The panel checks the access at once and loads the domains. The access is kept in the panel encrypted.',
                                'Панель сразу проверит доступ и загрузит домены. Доступы хранятся в панели в зашифрованном виде.'
                            )}
                        </Text>
                    </Stack>
                </form>
            ) : (
                <Group gap="xs" justify="flex-end" wrap="wrap">
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={15} />}
                        loading={actions.busy === `refresh:${provider}`}
                        onClick={() => void actions.onRefresh(provider)}
                        size="xs"
                        variant="light"
                    >
                        {tr('Check again', 'Проверить снова')}
                    </Button>
                    <Button color="gray" onClick={() => setEditing(true)} size="xs" variant="light">
                        {tr('Change access', 'Сменить доступы')}
                    </Button>
                    <Button
                        color="red"
                        leftSection={<TbTrash size={15} />}
                        onClick={confirmDisconnect}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('Disconnect', 'Отключить')}
                    </Button>
                </Group>
            )}
        </Card>
    )
}

export function WaveDnsConnectionsModal({
    accounts,
    actions,
    onClose,
    opened
}: {
    accounts: TWaveIntegrationStatus[]
    actions: IDnsAccountActions
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={600}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('DNS connections', 'Подключения DNS')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Accounts through which the panel reads and changes records.',
                            'Аккаунты, через которые панель читает и меняет записи.'
                        )}
                    </Text>
                </Stack>
            }
        >
            <Stack gap="sm">
                {accounts.map((status) => (
                    <Account actions={actions} key={status.provider} status={status} />
                ))}
            </Stack>
        </Modal>
    )
}
