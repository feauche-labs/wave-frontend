import { Box, Button, Checkbox, Group, Modal, Skeleton, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbInfoCircle } from 'react-icons/tb'

import {
    TWaveDomainCandidate,
    TWaveDomainCandidateGroup,
    useGetWaveDomainCandidates,
    waveDomains
} from '@shared/api/hooks/wave/wave-domains.hooks'
import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { providerName } from '../dns/wave-dns.texts'
import { addedMessage } from './wave-domains-add.modal'
import { nameWithPort } from './wave-domains.texts'

/**
 * Wave: «Найти в панели» — домены, которые панель уже знает: адрес панели и подписки, TLS-хосты, записи DNS-аккаунтов,
 * «Оплаты». Уже добавленные отмечены и неактивны. Хосты на Reality не предлагаем — своего сертификата у них нет.
 */

const keyOf = (item: TWaveDomainCandidate) => `${item.name}:${item.port}`

function groupTitle(group: TWaveDomainCandidateGroup) {
    switch (group.kind) {
        case 'panel':
            return tr('Panel and subscription', 'Панель и подписка')
        case 'hosts':
            return tr('Hosts', 'Хосты')
        case 'dns':
            return `${providerName(group.provider ?? '')} · ${group.zone ?? ''}`
        default:
            return tr('Payments', '«Оплаты»')
    }
}

function note(item: TWaveDomainCandidate) {
    const base =
        item.source === 'panel'
            ? tr('Panel address', 'Адрес панели')
            : item.source === 'sub'
              ? tr('Subscription page address', 'Адрес страницы подписки')
              : item.source === 'dns'
                ? tr(`Record ${item.label}`, `Запись ${item.label}`)
                : item.reality
                  ? tr(
                        `${item.label} · disguise site on the node (Reality)`,
                        `${item.label} · свой сайт маскировки на ноде (Reality)`
                    )
                  : item.label
    const parts = [
        base,
        item.serverAddress
            ? tr(`check at ${item.serverAddress}`, `проверять по адресу ${item.serverAddress}`)
            : null,
        item.added ? tr('already in the list', 'уже в списке') : null
    ]
    return parts.filter(Boolean).join(' · ')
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
    const candidates = useGetWaveDomainCandidates(true)
    const [picked, setPicked] = useState<string[]>([])
    const [busy, setBusy] = useState(false)
    useReportGuard(guard, picked.length > 0, busy)
    const groups = candidates.data ?? []
    const all = groups.flatMap((group) => group.items)
    const toggle = (key: string) =>
        setPicked((prev) =>
            prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
        )

    const submit = async () => {
        setBusy(true)
        try {
            const items = all
                .filter((item) => picked.includes(keyOf(item)))
                .filter(
                    (item, index, list) => list.findIndex((x) => keyOf(x) === keyOf(item)) === index
                )
                .map((item) => ({
                    name: item.name,
                    port: item.port,
                    serverAddress: item.serverAddress,
                    source: item.source
                }))
            const result = await waveDomains.add({ items })
            notifications.show({
                color: result.invalid.length ? 'orange' : 'teal',
                title: tr('Domains', 'Домены'),
                message: addedMessage(result),
                style: { whiteSpace: 'pre-line' }
            })
            onClose()
        } catch (failure) {
            notifications.show({
                color: 'red',
                title: tr('Domains', 'Домены'),
                message:
                    failure instanceof Error && failure.message
                        ? failure.message
                        : tr('The panel did not answer.', 'Панель не ответила.')
            })
        } finally {
            setBusy(false)
        }
    }

    if (candidates.isLoading)
        return (
            <Stack gap="sm">
                <Skeleton h={18} w={240} />
                <Skeleton h={120} radius="md" />
                <Skeleton h={80} radius="md" />
            </Stack>
        )

    return (
        <Stack gap="md">
            <Text c="dimmed" fz="sm">
                {groups.length
                    ? tr(
                          'Domains the panel already knows. Tick the ones to add.',
                          'Домены, которые панель уже знает. Отметьте, какие добавить.'
                      )
                    : tr(
                          'The panel does not know your domains yet — add them by hand.',
                          'Панель пока не знает ваших доменов — добавьте их вручную.'
                      )}
            </Text>
            {groups.map((group) => {
                const fresh = group.items.filter((item) => !item.added)
                const allPicked =
                    fresh.length > 0 && fresh.every((item) => picked.includes(keyOf(item)))
                return (
                    <Stack
                        gap={6}
                        key={`${group.kind}:${group.provider ?? ''}:${group.zone ?? ''}`}
                    >
                        <Group gap="xs" justify="space-between" wrap="nowrap">
                            <Text c="white" fw={700} fz="sm" truncate="end">
                                {groupTitle(group)}
                            </Text>
                            {fresh.length > 2 && (
                                <Button
                                    color="gray"
                                    onClick={() =>
                                        setPicked((prev) =>
                                            allPicked
                                                ? prev.filter(
                                                      (key) =>
                                                          !fresh.some((item) => keyOf(item) === key)
                                                  )
                                                : [...new Set([...prev, ...fresh.map(keyOf)])]
                                        )
                                    }
                                    size="compact-xs"
                                    variant="subtle"
                                >
                                    {allPicked
                                        ? tr('Clear', 'Снять все')
                                        : tr('Pick all', 'Выбрать все')}
                                </Button>
                            )}
                        </Group>
                        {group.kind === 'dns' && (
                            <Text c="dimmed" fz={12.5}>
                                {tr(
                                    'Records lead anywhere — take the ones with a site or a TLS service. VPN-only addresses have no certificate to check.',
                                    'Записи ведут куда угодно — берите те, где есть сайт или сервис с сертификатом. У адресов только для VPN проверять нечего.'
                                )}
                            </Text>
                        )}
                        {group.items.map((item) => (
                            <Checkbox
                                checked={item.added || picked.includes(keyOf(item))}
                                description={note(item)}
                                disabled={item.added}
                                key={keyOf(item)}
                                label={nameWithPort(item.name, item.port)}
                                onChange={() => toggle(keyOf(item))}
                            />
                        ))}
                        {!!group.skipped?.length && (
                            <Group align="flex-start" gap={6} wrap="nowrap">
                                <Box c="dimmed" mt={2}>
                                    <TbInfoCircle size={15} />
                                </Box>
                                <Text c="dimmed" fz={12.5}>
                                    {group.kind === 'hosts'
                                        ? tr(
                                              `Addresses of hosts on Reality are not offered: ${group.skipped.join(', ')}. There is no own certificate at them — the check would see the disguise site.`,
                                              `Адреса хостов на Reality не предлагаем: ${group.skipped.join(', ')}. Своего сертификата по ним нет — проверка увидит сайт маскировки.`
                                          )
                                        : tr(
                                              `Not offered — they lead to hosts on Reality: ${group.skipped.join(', ')}.`,
                                              `Не предлагаем — ведут на хосты на Reality: ${group.skipped.join(', ')}.`
                                          )}
                                </Text>
                            </Group>
                        )}
                    </Stack>
                )
            })}
            <Group justify="flex-end">
                <Button color="gray" disabled={busy} onClick={onCancel} variant="subtle">
                    {tr('Cancel', 'Отмена')}
                </Button>
                <Button
                    color="cyan"
                    disabled={!picked.length}
                    loading={busy}
                    onClick={() => void submit()}
                    variant="soft"
                >
                    {picked.length
                        ? tr(
                              `Add ${picked.length} and check`,
                              `Добавить ${picked.length} и проверить`
                          )
                        : tr('Add', 'Добавить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveDomainsFindModal({
    onClose,
    opened
}: {
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose, {
        lostText: tr('The ticked domains will not be added.', 'Отмеченные домены не добавятся.')
    })
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={opened}
            size={580}
            title={
                <Text c="white" fw={700}>
                    {tr('Find in the panel', 'Найти в панели')}
                </Text>
            }
        >
            {opened && <Body guard={guard} onCancel={guard.close} onClose={onClose} />}
        </Modal>
    )
}
