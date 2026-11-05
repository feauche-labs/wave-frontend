import { Alert, Button, Group, Loader, Modal, Progress, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbX } from 'react-icons/tb'

import { TDpiCheck, useGetWaveDpiCheck, waveDpi } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import { DpiPointRow, DpiVerdictBadge, RegionBar } from './wave-dpi-parts'
import {
    duration,
    isRunning,
    locationName,
    modeName,
    sourceLabel,
    usd,
    verdictHint
} from './wave-dpi.texts'

/**
 * Wave: окно итога проверки DPI Checker — итог словами, полоса регионов и каждая точка (город и оператор, открылась
 * ли, почему нет, задержка, TLS). Пока проверка идёт, окно обновляется само; не начатую можно отменить.
 */
function Body({ check, onClose }: { check: TDpiCheck; onClose: () => void }) {
    const [cancelling, setCancelling] = useState(false)
    const hint = verdictHint(check)
    const ok = check.results.filter((point) => point.state === 'ok')
    const fail = check.results.filter((point) => point.state === 'fail')
    const unknown = check.results.filter((point) => point.state === 'unknown')

    const cancel = async () => {
        setCancelling(true)
        try {
            const result = await waveDpi.cancel(check.id)
            notifications.show({
                color: 'teal',
                title: tr('The check is cancelled', 'Проверка отменена'),
                message: tr(`Returned ${usd(result.refunded)}.`, `Вернули ${usd(result.refunded)}.`)
            })
            onClose()
        } catch (error) {
            notifications.show({
                color: 'red',
                title: 'DPI Checker',
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setCancelling(false)
        }
    }

    return (
        <Stack gap="md">
            <Stack gap={6}>
                <Group gap="sm" justify="space-between" wrap="wrap">
                    <Group gap="xs" wrap="nowrap">
                        <DpiVerdictBadge check={check} />
                        <Text c="dimmed" fz={13}>
                            {modeName(check.mode)} · {locationName(check.location)} ·{' '}
                            {sourceLabel(check)}
                        </Text>
                    </Group>
                    <Text c="dimmed" fz={12.5}>
                        {when(Date.parse(check.createdAt))}
                        {duration(check) ? ` · ${duration(check)}` : ''}
                        {check.cost !== null
                            ? ` · ${check.refunded ? tr('returned', 'вернули') : ''} ${usd(check.cost)}`
                            : ''}
                    </Text>
                </Group>
                {hint && (
                    <Text c="gray.3" fz="sm">
                        {hint}
                    </Text>
                )}
                {check.progress && (
                    <Progress color="cyan" size="sm" value={check.progress.percent} />
                )}
                {check.results.length > 0 && <RegionBar check={check} width="100%" />}
            </Stack>

            {isRunning(check) && !check.results.length && (
                <Group gap="sm">
                    <Loader color="cyan" size="sm" />
                    <Text c="dimmed" fz="sm">
                        {check.status === 'pending'
                            ? tr('The check is queued.', 'Проверка в очереди.')
                            : tr('The check is running.', 'Проверка идёт.')}
                    </Text>
                </Group>
            )}

            {[
                { title: tr('Does not open', 'Не открывается'), list: fail },
                { title: tr('Opens', 'Открывается'), list: ok },
                {
                    title: tr('Not counted — the point had no link', 'Не в счёт — точка без связи'),
                    list: unknown
                }
            ]
                .filter((group) => group.list.length)
                .map((group) => (
                    <Stack gap={0} key={group.title}>
                        <Text c="dimmed" fw={600} fz={12} mb={2} tt="uppercase">
                            {group.title} · {group.list.length}
                        </Text>
                        {group.list.map((point, index) => (
                            <DpiPointRow key={`${point.location}-${index}`} point={point} />
                        ))}
                    </Stack>
                ))}

            {check.results.some((point) => point.port80 === true) && (
                <Alert color="gray" p="xs" variant="light">
                    {tr(
                        'Port 80 hijacking — the provider substitutes site answers; for VPN on 443 it does not matter.',
                        'Перехват порта 80 — провайдер подменяет ответы сайта; для VPN на 443 это не мешает.'
                    )}
                </Alert>
            )}

            <Group gap="sm" justify="flex-end">
                {check.status === 'pending' && check.panel && (
                    <Button
                        color="red"
                        leftSection={<TbX size={16} />}
                        loading={cancelling}
                        onClick={() => void cancel()}
                        variant="subtle"
                    >
                        {tr('Cancel and return the money', 'Отменить и вернуть деньги')}
                    </Button>
                )}
                <Button color="gray" onClick={onClose} variant="light">
                    {tr('Close', 'Закрыть')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveDpiResultModal({
    checkId,
    onClose
}: {
    checkId: null | string
    onClose: () => void
}) {
    const isMobile = useIsMobile()
    const query = useGetWaveDpiCheck(checkId)
    const check = query.data ?? null
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={!!checkId}
            size={680}
            title={
                <Text c="white" fw={700}>
                    {check?.node?.name ?? tr('DPI Checker check', 'Проверка DPI Checker')}
                    {check ? ` · №${check.id}` : ''}
                </Text>
            }
        >
            {check ? (
                <>
                    {query.isError && (
                        <Text c="red.4" fz={12.5} mb="xs">
                            {tr(
                                'The last update failed — trying again in a few seconds.',
                                'Последнее обновление не удалось — пробую снова через несколько секунд.'
                            )}
                        </Text>
                    )}
                    <Body check={check} onClose={onClose} />
                </>
            ) : query.isError ? (
                <Text c="red.4">{(query.error as Error).message}</Text>
            ) : (
                <Group justify="center" py="xl">
                    <Loader color="cyan" size="sm" />
                </Group>
            )}
        </Modal>
    )
}
