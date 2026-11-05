import {
    Badge,
    Button,
    Card,
    Group,
    Modal,
    PasswordInput,
    ScrollArea,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { FormEvent, useState } from 'react'
import { TbPlugConnected, TbRefresh, TbTrash } from 'react-icons/tb'

import { useGetWaveDpiKeyUser, waveDpi } from '@shared/api/hooks/wave/wave-dpi.hooks'
import {
    TWaveIntegrationStatus,
    waveIntegrations
} from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { DpiCheckerIcon } from '../integration-icons'
import { keyProblem } from '../key-check'
import { usd } from './wave-dpi.texts'

/**
 * Wave: подключение DPI Checker — ключ API (хранится в панели зашифрованным, обратно в браузер не приходит), баланс,
 * и служебный пользователь, из подписки которого панель берёт ключ VLESS для проверки по ключу.
 */

const failText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function KeyCard({ status }: { status: null | TWaveIntegrationStatus }) {
    const connected = !!status?.connected
    // Форма ключа: не подключено — всегда; подключено — по кнопке «Сменить ключ».
    const [changing, setChanging] = useState(false)
    const editing = !connected || changing
    const [key, setKey] = useState('')
    const [busy, setBusy] = useState<null | string>(null)

    const act = async (name: string, action: () => Promise<unknown>, done?: string) => {
        setBusy(name)
        try {
            await action()
            if (done) notifications.show({ color: 'teal', title: 'DPI Checker', message: done })
            return true
        } catch (error) {
            notifications.show({ color: 'red', title: 'DPI Checker', message: failText(error) })
            return false
        } finally {
            setBusy(null)
        }
    }

    const problem = keyProblem(key)

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (key.trim().length < 8 || problem) return
        const ok = await act(
            'connect',
            () => waveIntegrations.connect('dpi', { apiKey: key.trim() }),
            tr('Connected.', 'Подключено.')
        )
        if (ok) {
            setKey('')
            setChanging(false)
        }
    }

    return (
        <Card p="md">
            <Group gap="sm" justify="space-between" mb="sm" wrap="nowrap">
                <Group gap="sm" miw={0} wrap="nowrap">
                    <DpiCheckerIcon size={22} />
                    <Stack gap={0} miw={0}>
                        <Text c="white" fw={600}>
                            DPI Checker
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {connected
                                ? `${tr('Balance', 'Баланс')} ${usd(Number(status?.balance))} · ${tr('checked', 'проверено')} ${status?.checkedAt ? when(Date.parse(status.checkedAt)) : '—'}`
                                : tr(
                                      'The API key from the DPI Checker account (API section).',
                                      'Ключ API из личного кабинета DPI Checker (раздел API).'
                                  )}
                        </Text>
                    </Stack>
                </Group>
                <Badge
                    color={connected ? 'teal' : 'gray'}
                    radius="sm"
                    style={{ textTransform: 'none', flexShrink: 0 }}
                    variant="light"
                >
                    {connected ? tr('Connected', 'Подключён') : tr('Not connected', 'Не подключён')}
                </Badge>
            </Group>
            {editing ? (
                <form onSubmit={submit}>
                    <Stack gap="sm">
                        <PasswordInput
                            description={tr(
                                'The API opens after a top-up of 1 dollar or more.',
                                'API открывается после пополнения баланса от 1 доллара.'
                            )}
                            error={problem}
                            label={tr('API key', 'Ключ API')}
                            onChange={(event) => setKey(event.currentTarget.value)}
                            placeholder={tr('Paste the key', 'Вставьте ключ')}
                            value={key}
                        />
                        <Group gap="sm" justify="flex-end">
                            {connected && (
                                <Button
                                    color="gray"
                                    onClick={() => setChanging(false)}
                                    variant="subtle"
                                >
                                    {tr('Cancel', 'Отмена')}
                                </Button>
                            )}
                            <Button
                                color="cyan"
                                disabled={key.trim().length < 8 || !!problem}
                                leftSection={<TbPlugConnected size={16} />}
                                loading={busy === 'connect'}
                                type="submit"
                                variant="soft"
                            >
                                {busy === 'connect'
                                    ? tr('Checking…', 'Проверяю…')
                                    : connected
                                      ? tr('Save the key', 'Сохранить ключ')
                                      : tr('Connect', 'Подключить')}
                            </Button>
                        </Group>
                        <Text c="dimmed" fz={12}>
                            {tr(
                                'The key is kept in the panel encrypted.',
                                'Ключ хранится в панели в зашифрованном виде.'
                            )}
                        </Text>
                    </Stack>
                </form>
            ) : (
                <Group gap="xs" justify="flex-end" wrap="wrap">
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={15} />}
                        loading={busy === 'refresh'}
                        onClick={() => void act('refresh', () => waveIntegrations.refresh('dpi'))}
                        size="xs"
                        variant="light"
                    >
                        {tr('Update the balance', 'Обновить баланс')}
                    </Button>
                    <Button
                        color="gray"
                        onClick={() => setChanging(true)}
                        size="xs"
                        variant="light"
                    >
                        {tr('Change the key', 'Сменить ключ')}
                    </Button>
                    <Button
                        color="red"
                        leftSection={<TbTrash size={15} />}
                        onClick={() =>
                            modals.openConfirmModal({
                                title: tr('Disconnect DPI Checker?', 'Отключить DPI Checker?'),
                                children: (
                                    <Text size="sm">
                                        {tr(
                                            'The key is deleted from the panel and the schedule stops. The history of checks in DPI Checker stays.',
                                            'Ключ удалится из панели, расписание остановится. История проверок в самом DPI Checker останется.'
                                        )}
                                    </Text>
                                ),
                                labels: {
                                    confirm: tr('Disconnect', 'Отключить'),
                                    cancel: tr('Cancel', 'Отмена')
                                },
                                centered: true,
                                cancelProps: { variant: 'subtle' },
                                confirmProps: { color: 'red', variant: 'soft' },
                                onConfirm: () =>
                                    void act('disconnect', () => waveIntegrations.disconnect('dpi'))
                            })
                        }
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

function KeyUserCard({ enabled }: { enabled: boolean }) {
    const query = useGetWaveDpiKeyUser(enabled)
    const data = query.data ?? null
    const [username, setUsername] = useState<null | string>(null)
    const [busy, setBusy] = useState(false)
    const value = username ?? data?.username ?? ''

    const save = async (next: null | string) => {
        setBusy(true)
        try {
            await waveDpi.setKeyUser(next)
            setUsername(null)
        } catch (error) {
            notifications.show({ color: 'red', title: 'DPI Checker', message: failText(error) })
        } finally {
            setBusy(false)
        }
    }

    return (
        <Card p="md">
            <Text c="white" fw={600}>
                {tr('User for VLESS keys', 'Пользователь для ключей VLESS')}
            </Text>
            <Text c="dimmed" fz={12.5} mb="sm">
                {tr(
                    'For a check by key the panel takes the node key from the subscription of this user — the same key a client gets. Convenient: a separate service user with a squad of all nodes. Empty — paste the key by hand.',
                    'Для проверки по ключу панель берёт ключ ноды из подписки этого пользователя — тот же, что получит клиент. Удобно завести отдельного служебного пользователя со сквадом всех нод. Пусто — ключ вставляется вручную.'
                )}
            </Text>
            <Group align="flex-end" gap="sm" wrap="wrap">
                <TextInput
                    disabled={!enabled}
                    label={tr('Username', 'Имя пользователя')}
                    miw={200}
                    onChange={(event) => setUsername(event.currentTarget.value)}
                    placeholder="dpi-keys"
                    style={{ flex: 1 }}
                    value={value}
                />
                <Button
                    color="cyan"
                    disabled={!enabled || value.trim() === (data?.username ?? '')}
                    loading={busy}
                    onClick={() => void save(value.trim() || null)}
                    variant="soft"
                >
                    {tr('Save', 'Сохранить')}
                </Button>
            </Group>
            {data?.error && (
                <Text c="red.4" fz="sm" mt="xs">
                    {data.error}
                </Text>
            )}
            {data && data.nodes.length > 0 && (
                <ScrollArea.Autosize mah={220} mt="sm">
                    <Stack gap={8}>
                        {data.nodes.map((node) => (
                            <Stack gap={0} key={node.uuid}>
                                <Group gap="sm" justify="space-between" wrap="nowrap">
                                    <Text c="white" fz="sm" miw={0} truncate="end">
                                        {node.name}
                                    </Text>
                                    <Text
                                        c={
                                            node.host
                                                ? 'teal.4'
                                                : node.ipOnly
                                                  ? 'dimmed'
                                                  : 'orange.4'
                                        }
                                        fz={12.5}
                                        style={{ flexShrink: 0 }}
                                    >
                                        {node.host
                                            ? tr('key found', 'ключ есть')
                                            : node.ipOnly
                                              ? tr('by IP only', 'только по IP')
                                              : tr('no key', 'ключа нет')}
                                    </Text>
                                </Group>
                                <Text c="dimmed" fz={12}>
                                    {node.host
                                        ? `${tr('host', 'хост')} «${node.host}»`
                                        : node.reason}
                                </Text>
                            </Stack>
                        ))}
                    </Stack>
                </ScrollArea.Autosize>
            )}
        </Card>
    )
}

export function WaveDpiConnectionModal({
    onClose,
    opened,
    status
}: {
    onClose: () => void
    opened: boolean
    status: null | TWaveIntegrationStatus
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={600}
            title={
                <Text c="white" fw={700}>
                    {tr('DPI Checker connection', 'Подключение DPI Checker')}
                </Text>
            }
        >
            {opened && (
                <Stack gap="sm">
                    <KeyCard status={status} />
                    <KeyUserCard enabled={!!status?.connected} />
                </Stack>
            )}
        </Modal>
    )
}
