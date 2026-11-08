import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'

import { waveDomains } from '@shared/api/hooks/wave/wave-domains.hooks'
import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { invalidReason } from './wave-domains.texts'

/** Wave: «Добавить домены» — списком, по одному в строке; «домен:порт», если не 443. Новые сразу проверяются. */

export function addedMessage(result: {
    added: number
    invalid: { reason: string; value: string }[]
    skipped: number
}) {
    return [
        result.added ? tr(`Added: ${result.added}.`, `Добавлено: ${result.added}.`) : null,
        result.skipped
            ? tr(`Already in the list: ${result.skipped}.`, `Уже были в списке: ${result.skipped}.`)
            : null,
        ...result.invalid
            .slice(0, 5)
            .map((item) => `${item.value} — ${invalidReason(item.reason)}`),
        result.invalid.length > 5
            ? tr(`…and ${result.invalid.length - 5} more`, `…и ещё ${result.invalid.length - 5}`)
            : null
    ]
        .filter(Boolean)
        .join('\n')
}

function Body({
    guard,
    onCancel,
    onClose
}: {
    guard: IGuard
    onCancel: () => void
    onClose: () => void
}) {
    const [text, setText] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<null | string>(null)
    const count = text.split(/[\s,;]+/).filter(Boolean).length
    useReportGuard(guard, !!text.trim(), busy)

    const submit = async () => {
        setBusy(true)
        setError(null)
        try {
            const result = await waveDomains.add({ text })
            if (!result.added) {
                setError(addedMessage(result) || tr('Nothing to add.', 'Добавлять нечего.'))
                return
            }
            notifications.show({
                color: result.invalid.length ? 'orange' : 'teal',
                title: tr('Domains', 'Домены'),
                message: addedMessage(result),
                style: { whiteSpace: 'pre-line' }
            })
            onClose()
        } catch (failure) {
            setError(
                failure instanceof Error && failure.message
                    ? failure.message
                    : tr('The panel did not answer.', 'Панель не ответила.')
            )
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            <Textarea
                autosize
                data-autofocus
                description={tr(
                    'One per line, you can paste a list. If the site works on a port other than 443, add it after a colon: shop.example.com:8443.',
                    'По одному в строке, можно вставить списком. Если сайт работает не на порту 443 — допишите порт через двоеточие: shop.example.com:8443.'
                )}
                error={error ? <span style={{ whiteSpace: 'pre-line' }}>{error}</span> : undefined}
                label={tr('Domains', 'Домены')}
                maxRows={14}
                minRows={4}
                onChange={(event) => setText(event.currentTarget.value)}
                placeholder={'panel.example.com\nshop.example.com'}
                value={text}
            />
            <Text c="dimmed" fz="sm">
                {tr(
                    'The panel visits each one like a browser and reads the certificate: until what date, who issued it and whether it fits the domain. The term of the domain itself comes from the public registry record.',
                    'Панель зайдёт на каждый, как браузер, и прочитает сертификат: до какого числа, кто выдал и подходит ли он к домену. Срок самого домена возьмёт из открытой справки реестра.'
                )}
            </Text>
            <Group justify="flex-end">
                <Button color="gray" disabled={busy} onClick={onCancel} variant="subtle">
                    {tr('Cancel', 'Отмена')}
                </Button>
                <Button
                    color="cyan"
                    disabled={!count}
                    loading={busy}
                    onClick={() => void submit()}
                    variant="soft"
                >
                    {count > 1
                        ? tr(`Add ${count} and check`, `Добавить ${count} и проверить`)
                        : tr('Add and check', 'Добавить и проверить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveDomainsAddModal({ onClose, opened }: { onClose: () => void; opened: boolean }) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose, {
        lostText: tr('The entered domains will be lost.', 'Введённые домены пропадут.')
    })
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={opened}
            size={520}
            title={
                <Text c="white" fw={700}>
                    {tr('Add domains', 'Добавить домены')}
                </Text>
            }
        >
            {opened && <Body guard={guard} onCancel={guard.close} onClose={onClose} />}
        </Modal>
    )
}
