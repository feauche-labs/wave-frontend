import { Badge, Button, Card, Group, Modal, PasswordInput, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { FormEvent, useState } from 'react'
import { TbPlugConnected, TbRefresh, TbTrash } from 'react-icons/tb'

import {
    TWaveIntegrationStatus,
    waveIntegrations
} from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsCheckerIcon } from '../integration-icons'
import { keyProblem } from '../key-check'
import { credits } from './wave-bs.texts'

/**
 * Wave: подключение BS Checker — ключ API (bsk_live…, хранится в панели зашифрованным, обратно в браузер не
 * приходит) и баланс в Cred. Для правки выходов мостов ключу нужно право «Может менять адреса точек аренды».
 */

const failText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function Body({ demo, status }: { demo: boolean; status: null | TWaveIntegrationStatus }) {
    const connected = !!status?.connected
    const [changing, setChanging] = useState(false)
    const editing = !connected || changing
    const [key, setKey] = useState('')
    const [busy, setBusy] = useState<null | string>(null)
    const problem = keyProblem(key)

    const act = async (name: string, action: () => Promise<unknown>, done?: string) => {
        if (demo) return true
        setBusy(name)
        try {
            await action()
            if (done) notifications.show({ color: 'teal', title: 'BS Checker', message: done })
            return true
        } catch (error) {
            notifications.show({ color: 'red', title: 'BS Checker', message: failText(error) })
            return false
        } finally {
            setBusy(null)
        }
    }

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (key.trim().length < 8 || problem) return
        const ok = await act(
            'connect',
            () => waveIntegrations.connect('bschecker', { apiKey: key.trim() }),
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
                    <BsCheckerIcon size={22} />
                    <Stack gap={0} miw={0}>
                        <Text c="white" fw={600}>
                            BS Checker
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {connected
                                ? `${tr('Balance', 'Баланс')} ${credits(Number(status?.balance))} · ${tr('checked', 'проверено')} ${status?.checkedAt ? when(Date.parse(status.checkedAt)) : '—'}`
                                : tr(
                                      'The bsk_live… key from bsbord.com. Paid checks run only by hand.',
                                      'Ключ bsk_live… из bsbord.com. Платные проверки запускаются только вручную.'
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
                                'To change bridge exits the key needs the «Can change rental point addresses» permission.',
                                'Чтобы менять выходы мостов, ключу нужно право «Может менять адреса точек аренды».'
                            )}
                            error={problem}
                            label={tr('BS Checker API key', 'Ключ API BS Checker')}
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
                        onClick={() =>
                            void act('refresh', () => waveIntegrations.refresh('bschecker'))
                        }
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
                                title: tr('Disconnect BS Checker?', 'Отключить BS Checker?'),
                                children: (
                                    <Text size="sm">
                                        {tr(
                                            'The key is deleted from the panel; bridge monitoring stops. The history of checks in the panel stays.',
                                            'Ключ удалится из панели, наблюдение за мостами остановится. История проверок в панели останется.'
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
                                    void act('disconnect', () =>
                                        waveIntegrations.disconnect('bschecker')
                                    )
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

export function BsConnectionModal({
    demo = false,
    onClose,
    opened,
    status
}: {
    /** Витрина: кнопки ничего не отправляют. */
    demo?: boolean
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
                    {tr('BS Checker connection', 'Подключение BS Checker')}
                </Text>
            }
        >
            {opened && <Body demo={demo} status={status} />}
        </Modal>
    )
}
