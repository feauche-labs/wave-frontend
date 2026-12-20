import { Alert, Box, Button, Group, Loader, Modal, Stack, Text, ThemeIcon } from '@mantine/core'
import { GetNodeCommand } from '@remnawave/backend-contract'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useState } from 'react'
import {
    TbAlertTriangle,
    TbArrowsExchange,
    TbCheck,
    TbCpu,
    TbInfoCircle,
    TbRoute,
    TbServer,
    TbShieldCheck,
    TbWorld,
    TbX
} from 'react-icons/tb'

import { queryClient } from '@shared/api'
import { nodesQueryKeys } from '@shared/api/hooks'
import { TWaveSwitchPlan, waveNodeReserve } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

import { needsForce, reserveError, serverState } from './wave-node-reserve.texts'

type TNode = GetNodeCommand.Response['response']
type TPhase = 'done' | 'plan' | 'running'

/**
 * Wave: переключить ноду на резервный адрес. Сначала — что поменяется и тот ли это сервер, потом — итог по шагам.
 * Не сменился адрес ноды — хосты не трогаются. Проверка показала другой сервер — кнопка «Всё равно переключить».
 */
export function WaveNodeSwitchModal({
    node,
    onClose,
    onSwitched,
    to
}: {
    node: TNode
    onClose: () => void
    onSwitched?: (address: string) => void
    to: null | string
}) {
    return (
        <Modal
            centered
            onClose={onClose}
            opened={to !== null}
            size={560}
            title={
                <BaseOverlayHeader
                    iconColor="cyan"
                    IconComponent={TbArrowsExchange}
                    iconVariant="soft"
                    title={tr('Switch to a reserve IP', 'Переключить на резервный IP')}
                />
            }
        >
            {to && (
                <SwitchBody
                    key={to}
                    node={node}
                    onClose={onClose}
                    onSwitched={onSwitched}
                    to={to}
                />
            )}
        </Modal>
    )
}

function SwitchBody({
    node,
    onClose,
    onSwitched,
    to
}: {
    node: TNode
    onClose: () => void
    onSwitched?: (address: string) => void
    to: string
}) {
    const [plan, setPlan] = useState<null | TWaveSwitchPlan>(null)
    const [error, setError] = useState<null | string>(null)
    const [phase, setPhase] = useState<TPhase>('plan')

    useEffect(() => {
        let alive = true
        waveNodeReserve
            .plan(node.uuid, to)
            .then((value) => alive && setPlan(value))
            .catch((reason: unknown) => alive && setError(reserveError(reason)))
        return () => {
            alive = false
        }
    }, [node.uuid, to])

    const run = async (force = false) => {
        setPhase('running')
        try {
            const result = await waveNodeReserve.switchTo(node.uuid, to, force)
            setPlan(result)
            if (result.steps[0]?.ok) onSwitched?.(result.to)
            await queryClient.invalidateQueries({
                queryKey: nodesQueryKeys.getNode({ uuid: node.uuid }).queryKey
            })
            void queryClient.invalidateQueries({ queryKey: nodesQueryKeys.getAllNodes.queryKey })
        } catch (reason) {
            setError(reserveError(reason))
        } finally {
            setPhase('done')
        }
    }

    if (error) {
        return (
            <Stack gap="md">
                <Alert color="red" icon={<TbX size={18} />} variant="light">
                    {error}
                </Alert>
                <Group justify="flex-end">
                    <Button onClick={onClose} variant="subtle">
                        {tr('Close', 'Закрыть')}
                    </Button>
                </Group>
            </Stack>
        )
    }

    if (!plan) {
        return (
            <Group justify="center" py="xl">
                <Loader size="sm" />
            </Group>
        )
    }

    const done = phase === 'done'
    const failed = done && plan.steps.some((step) => step.ok === false)
    const server = plan.server ? serverState(plan.server) : null
    const force = needsForce(plan.server)

    return (
        <Stack gap="md">
            <Text size="sm">
                {done
                    ? failed
                        ? tr(
                              'Not everything worked out — see below.',
                              'Получилось не всё — смотрите ниже.'
                          )
                        : tr(
                              `«${node.name}» now works on ${plan.to}.`,
                              `«${node.name}» теперь работает на ${plan.to}.`
                          )
                    : tr(
                          `«${node.name}» will move from ${plan.from} to ${plan.to}. The node reconnects to the new address, hosts with the old address get the new one.`,
                          `«${node.name}» переедет с ${plan.from} на ${plan.to}. Нода переподключится по новому адресу, хосты со старым адресом получат новый.`
                      )}
            </Text>

            {server && plan.server && !done && (
                <Alert
                    color={
                        plan.server.verdict === 'same'
                            ? 'teal'
                            : plan.server.verdict === 'unknown'
                              ? 'yellow'
                              : 'red'
                    }
                    icon={
                        plan.server.verdict === 'same' ? (
                            <TbShieldCheck size={18} />
                        ) : (
                            <TbAlertTriangle size={18} />
                        )
                    }
                    p="xs"
                    title={server.label}
                    variant="light"
                >
                    {server.text}
                    {force &&
                        ` ${tr(
                            'Switching may leave users without connection. Switch only if you are sure the address belongs to this server.',
                            'Переключение может оставить пользователей без связи. Переключайте, только если уверены, что адрес принадлежит этому серверу.'
                        )}`}
                    {plan.server.verdict === 'unknown' &&
                        ` ${tr('You can switch — decide yourself.', 'Переключить можно — решайте сами.')}`}
                </Alert>
            )}

            <Stack gap={6}>
                {plan.steps.map((step, index) => {
                    const Icon =
                        step.kind === 'node'
                            ? TbCpu
                            : step.kind === 'dns'
                              ? TbWorld
                              : step.kind === 'bs'
                                ? TbRoute
                                : TbServer
                    const status =
                        step.ok === true
                            ? { color: 'teal', text: tr('Done', 'Готово') }
                            : step.ok === false
                              ? {
                                    color: 'red',
                                    text:
                                        step.error === 'skipped' ||
                                        step.error === 'node_not_updated'
                                            ? tr(
                                                  'Not done — the node address did not change',
                                                  'Не выполнялось — адрес ноды не сменился'
                                              )
                                            : tr('Failed', 'Не вышло')
                                }
                              : phase === 'running'
                                ? { color: 'cyan', text: tr('Changing…', 'Меняю…') }
                                : { color: 'gray', text: tr('Will change', 'Поменяется') }
                    return (
                        <Group gap="sm" key={`${step.kind}-${index}`} wrap="nowrap">
                            <ThemeIcon
                                color={
                                    step.kind === 'node'
                                        ? 'teal'
                                        : step.kind === 'dns'
                                          ? 'violet'
                                          : step.kind === 'bs'
                                            ? 'grape'
                                            : 'indigo'
                                }
                                size="md"
                                variant="soft"
                            >
                                <Icon size={15} />
                            </ThemeIcon>
                            <Box miw={0} style={{ flex: 1 }}>
                                <Text c="white" fw={500} size="sm" truncate="end">
                                    {step.kind === 'node'
                                        ? tr('Node', 'Нода')
                                        : step.kind === 'dns'
                                          ? tr('DNS record', 'DNS-запись')
                                          : step.kind === 'bs'
                                            ? tr('Bridge', 'Мост')
                                            : tr('Host', 'Хост')}{' '}
                                    «{step.title}»
                                </Text>
                                <Text c="dimmed" ff="monospace" size="xs">
                                    {step.detail}
                                </Text>
                                {step.ok === false &&
                                    (step.kind === 'dns' || step.kind === 'bs') &&
                                    step.error &&
                                    step.error !== 'skipped' &&
                                    step.error !== 'node_not_updated' && (
                                        <Text c="red.4" size="xs">
                                            {step.error}
                                        </Text>
                                    )}
                            </Box>
                            <Group gap={4} wrap="nowrap">
                                {step.ok === true && (
                                    <TbCheck color="var(--mantine-color-teal-5)" size={16} />
                                )}
                                {step.ok === false && (
                                    <TbX color="var(--mantine-color-red-5)" size={16} />
                                )}
                                <Text c={status.color} size="xs">
                                    {status.text}
                                </Text>
                            </Group>
                        </Group>
                    )
                })}
                {!plan.steps.some((step) => step.kind === 'host') && (
                    <Text c="dimmed" size="xs">
                        {tr('No hosts use the old address.', 'Хостов со старым адресом нет.')}
                    </Text>
                )}
            </Stack>

            <Alert
                color={plan.dns.note ? 'orange' : 'gray'}
                icon={<TbInfoCircle size={18} />}
                p="xs"
                variant="light"
            >
                {plan.dns.note
                    ? plan.dns.note
                    : plan.dns.connected
                      ? plan.steps.some((step) => step.kind === 'dns')
                          ? tr(
                                'DNS records with the old address change together with the node.',
                                'DNS-записи со старым адресом поменяются вместе с нодой.'
                            )
                          : tr(
                                'The connected DNS accounts have no records with the old address.',
                                'В подключённых DNS-аккаунтах нет записей со старым адресом.'
                            )
                      : tr(
                            'DNS services are not connected: if subscriptions go through a domain, change its A record yourself or connect Cloudflare / REG.RU in Integrations.',
                            'DNS-сервисы не подключены: если подписки идут через домен, поменяйте его A-запись сами или подключите Cloudflare / REG.RU в «Интеграциях».'
                        )}{' '}
                {tr(
                    'The old address stays among the reserves, marked «Was the working address until…».',
                    'Прежний адрес останется в резервных с пометкой «Был рабочим до …».'
                )}
            </Alert>
            {(plan.bs.note || plan.steps.some((step) => step.kind === 'bs')) && (
                <Alert
                    color={plan.bs.note ? 'orange' : 'gray'}
                    icon={<TbRoute size={18} />}
                    p="xs"
                    variant="light"
                >
                    {plan.bs.note
                        ? tr(
                              `BS Checker bridges could not be read: ${plan.bs.note} The bridges keep the old address — change their exits on the BS Checker page.`,
                              `Мосты BS Checker не прочитались: ${plan.bs.note} Мосты останутся на старом адресе — поменяйте выходы на странице BS Checker.`
                          )
                        : tr(
                              'Bridge exits with the old address get the new one (the same port, weight and role) — one change of 48 a day per point; after that the point checks the servers itself.',
                              'Выходы мостов со старым адресом получат новый (тот же порт, вес и роль) — одно изменение из 48 в сутки на точку; после этого точка сама проверит серверы.'
                          )}
                </Alert>
            )}

            <Group gap="sm" justify="flex-end">
                {done ? (
                    <Button onClick={onClose} variant="subtle">
                        {tr('Close', 'Закрыть')}
                    </Button>
                ) : (
                    <>
                        <Button disabled={phase === 'running'} onClick={onClose} variant="subtle">
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color={force ? 'red' : 'cyan'}
                            disabled={!!plan.blocked}
                            leftSection={<TbArrowsExchange size={16} />}
                            loading={phase === 'running'}
                            onClick={() => void run(force)}
                            variant="soft"
                        >
                            {force
                                ? tr('Switch anyway', 'Всё равно переключить')
                                : tr('Switch', 'Переключить')}
                        </Button>
                    </>
                )}
            </Group>
        </Stack>
    )
}
