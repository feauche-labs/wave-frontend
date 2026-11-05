import {
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Group,
    Loader,
    Modal,
    Select,
    Stack,
    Text
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useState } from 'react'
import { TbFileSearch, TbRadar, TbUsersGroup } from 'react-icons/tb'

import { TDpiNoisy, TDpiRkn, waveDpi } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import { IDpiNode } from './wave-dpi-new.modal'
import { usd } from './wave-dpi.texts'

/**
 * Wave: инструменты DPI Checker для ноды — реестр РКН (бесплатно, сразу), «шумные соседи» по подсети /24
 * (бесплатно, 10 раз в сутки) и зонд подсети (платно, отменить нельзя): заблокирована вся подсеть или только адрес.
 */

const randomId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
              Math.floor(Math.random() * 16).toString(16)
          )

const failText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Ждать готовый итог: опрашивать, пока статус не «готово» или «сбой». Итог и ошибка привязаны к своему запуску —
 * после смены ноды старый итог не показывается.
 */
function usePolled<T extends { status: string }>(
    id: null | string,
    load: (id: string) => Promise<T>,
    every: number
) {
    const [state, setState] = useState<null | { error: string; id: string; value: null | T }>(null)
    useEffect(() => {
        if (!id) return
        let stop = false
        let timer: ReturnType<typeof setTimeout> | undefined
        const tick = async () => {
            try {
                const next = await load(id)
                if (stop) return
                setState({ id, value: next, error: '' })
                if (!['completed', 'failed', 'error', 'done'].includes(next.status))
                    timer = setTimeout(() => void tick(), every)
            } catch (failure) {
                if (!stop) setState({ id, value: null, error: failText(failure) })
            }
        }
        void tick()
        return () => {
            stop = true
            if (timer) clearTimeout(timer)
        }
    }, [id, load, every])
    const own = state && state.id === id ? state : null
    return { value: own?.value ?? null, error: own?.error ?? '' }
}

function Tool({
    action,
    children,
    description,
    icon,
    price,
    title
}: {
    action: React.ReactNode
    children?: React.ReactNode
    description: string
    icon: React.ReactNode
    price: string
    title: string
}) {
    return (
        <Card p="md">
            <Group align="flex-start" gap="sm" justify="space-between" wrap="nowrap">
                <Group align="flex-start" gap="sm" miw={0} wrap="nowrap">
                    <Text c="cyan.4" style={{ display: 'flex' }}>
                        {icon}
                    </Text>
                    <Stack gap={2} miw={0}>
                        <Group gap="xs">
                            <Text c="white" fw={600}>
                                {title}
                            </Text>
                            <Badge
                                color="gray"
                                radius="sm"
                                size="sm"
                                style={{ textTransform: 'none' }}
                                variant="light"
                            >
                                {price}
                            </Badge>
                        </Group>
                        <Text c="dimmed" fz={12.5}>
                            {description}
                        </Text>
                    </Stack>
                </Group>
                <Box style={{ flexShrink: 0 }}>{action}</Box>
            </Group>
            {children && (
                <Stack gap={6} mt="sm">
                    {children}
                </Stack>
            )}
        </Card>
    )
}

function Body({
    initialNode,
    nodes,
    probePrice
}: {
    initialNode: null | string
    nodes: IDpiNode[]
    probePrice: null | { fixed: number; perGb: number }
}) {
    const [nodeUuid, setNodeUuid] = useState<null | string>(initialNode)
    const [rkn, setRkn] = useState<null | TDpiRkn>(null)
    const [rknBusy, setRknBusy] = useState(false)
    const [noisyId, setNoisyId] = useState<null | string>(null)
    const [probeId, setProbeId] = useState<null | string>(null)
    // Один номер запуска на попытку: повтор после обрыва не оплатит зонд второй раз; новый — после итога.
    const [probeRequest, setProbeRequest] = useState(randomId)
    const [probeBusy, setProbeBusy] = useState(false)
    const [error, setError] = useState('')
    const [quota, setQuota] = useState<null | {
        left: null | number
        limit: null | number
        unlimited: boolean
    }>(null)

    useEffect(() => {
        void waveDpi.noisyQuota().then(setQuota, () => undefined)
    }, [noisyId])

    const noisy = usePolled(noisyId, waveDpi.noisy, 3_000)
    const probe = usePolled(probeId, waveDpi.probe, 5_000)
    const noisyValue = noisy.value
    const probeValue = probe.value

    const run = async (action: () => Promise<void>) => {
        setError('')
        try {
            await action()
        } catch (failure) {
            setError(failText(failure))
        }
    }

    const checkRkn = () =>
        run(async () => {
            if (!nodeUuid) return
            setRknBusy(true)
            try {
                setRkn(await waveDpi.rkn(nodeUuid))
            } finally {
                setRknBusy(false)
            }
        })

    const findNoisy = () =>
        run(async () => {
            if (!nodeUuid) return
            setNoisyId((await waveDpi.noisyStart(nodeUuid)).id)
        })

    const startProbe = () =>
        modals.openConfirmModal({
            title: tr('Run a subnet probe?', 'Запустить зонд подсети?'),
            children: (
                <Text size="sm">
                    {probePrice
                        ? tr(
                              `${usd(probePrice.fixed)} at once and ${usd(probePrice.perGb)} per GB of traffic by the result. The probe cannot be cancelled.`,
                              `${usd(probePrice.fixed)} сразу и ${usd(probePrice.perGb)} за ГБ трафика по итогу. Отменить зонд нельзя.`
                          )
                        : tr(
                              'The probe is paid and cannot be cancelled.',
                              'Зонд платный, отменить его нельзя.'
                          )}
                </Text>
            ),
            labels: { confirm: tr('Run', 'Запустить'), cancel: tr('Cancel', 'Отмена') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'orange', variant: 'soft' },
            onConfirm: () =>
                void run(async () => {
                    if (!nodeUuid || probeBusy) return
                    setProbeBusy(true)
                    try {
                        setProbeId((await waveDpi.probeStart(nodeUuid, probeRequest)).id)
                        setProbeRequest(randomId())
                    } finally {
                        setProbeBusy(false)
                    }
                })
        })

    const hosts = (title: string, list: TDpiNoisy['bad']) =>
        list.length ? (
            <Stack gap={2}>
                <Text c="dimmed" fw={600} fz={12}>
                    {title} · {list.length}
                </Text>
                {list.slice(0, 8).map((host) => (
                    <Text c="gray.3" fz={12.5} key={host.ip}>
                        <Text c="white" component="span" ff="monospace" fz={12.5}>
                            {host.ip}
                        </Text>
                        {host.domain ? ` · ${host.domain}` : ''}
                        {host.note ? ` · ${host.note}` : ''}
                    </Text>
                ))}
            </Stack>
        ) : null

    return (
        <Stack gap="md">
            <Select
                data={nodes.map((node) => ({
                    value: node.uuid,
                    label: `${node.name} · ${node.address}`
                }))}
                label={tr('Node', 'Нода')}
                onChange={(value) => {
                    setNodeUuid(value)
                    setRkn(null)
                    setNoisyId(null)
                    setProbeId(null)
                }}
                placeholder={tr('Choose a node', 'Выберите ноду')}
                searchable
                value={nodeUuid}
            />
            {error && (
                <Alert color="red" variant="light">
                    {error}
                </Alert>
            )}

            <Tool
                action={
                    <Button
                        color="gray"
                        disabled={!nodeUuid}
                        loading={rknBusy}
                        onClick={() => void checkRkn()}
                        size="xs"
                        variant="light"
                    >
                        {tr('Check', 'Проверить')}
                    </Button>
                }
                description={tr(
                    'Whether the node address or its subnet is in the blocking registry.',
                    'Есть ли адрес ноды или её подсеть в реестре блокировок.'
                )}
                icon={<TbFileSearch size={20} />}
                price={tr('free', 'бесплатно')}
                title={tr('RKN registry', 'Реестр РКН')}
            >
                {rkn && (
                    <Text c={rkn.blocked || rkn.subnet ? 'red.4' : 'teal.4'} fz="sm">
                        {rkn.blocked
                            ? tr(`${rkn.address} is in the registry.`, `${rkn.address} в реестре.`)
                            : rkn.subnet
                              ? tr(
                                    `The subnet ${rkn.subnet} is in the registry.`,
                                    `В реестре подсеть ${rkn.subnet}.`
                                )
                              : tr(
                                    `${rkn.address} is not in the registry.`,
                                    `${rkn.address} в реестре нет.`
                                )}
                        {rkn.network ? (
                            <Text c="dimmed" component="span" fz="sm">
                                {' '}
                                · {rkn.network}
                            </Text>
                        ) : null}
                    </Text>
                )}
            </Tool>

            <Tool
                action={
                    <Button
                        color="gray"
                        disabled={!nodeUuid || (quota?.left === 0 && !quota.unlimited)}
                        loading={!!noisyId && !noisyValue && !noisy.error}
                        onClick={() => void findNoisy()}
                        size="xs"
                        variant="light"
                    >
                        {tr('Find', 'Найти')}
                    </Button>
                }
                description={tr(
                    'Who else is in the /24 subnet of the node and spoils its reputation.',
                    'Кто ещё в подсети /24 ноды и портит ей репутацию.'
                )}
                icon={<TbUsersGroup size={20} />}
                price={
                    quota && !quota.unlimited && quota.left !== null
                        ? tr(
                              `free · ${quota.left} of ${quota.limit} today`,
                              `бесплатно · ${quota.left} из ${quota.limit} сегодня`
                          )
                        : tr('free', 'бесплатно')
                }
                title={tr('Noisy neighbours', 'Шумные соседи')}
            >
                {noisy.error && (
                    <Text c="red.4" fz="sm">
                        {noisy.error}
                    </Text>
                )}
                {noisyId && !noisyValue && !noisy.error && (
                    <Group gap="xs">
                        <Loader size="xs" />
                        <Text c="dimmed" fz="sm">
                            {tr('Searching…', 'Ищу…')}
                        </Text>
                    </Group>
                )}
                {noisyValue && noisyValue.status === 'completed' && (
                    <>
                        <Text c="gray.3" fz="sm">
                            {noisyValue.cidr} · {tr('found', 'найдено')} {noisyValue.count}
                            {noisyValue.groups.length
                                ? ` · ${noisyValue.groups.map((group) => `${group.label} ${group.count}`).join(', ')}`
                                : ''}
                        </Text>
                        {hosts(
                            tr('Bad reputation in Russia', 'Плохая репутация в России'),
                            noisyValue.bad
                        )}
                        {hosts(
                            tr('Bad reputation abroad', 'Плохая репутация за рубежом'),
                            noisyValue.foreign
                        )}
                        {hosts(tr('Look like VPN', 'Похожи на VPN'), noisyValue.vpn)}
                    </>
                )}
            </Tool>

            <Tool
                action={
                    <Button
                        color="orange"
                        disabled={!nodeUuid || !!probeId}
                        loading={probeBusy}
                        onClick={startProbe}
                        size="xs"
                        variant="light"
                    >
                        {tr('Run', 'Запустить')}
                    </Button>
                }
                description={tr(
                    'Whether the whole /24 subnet is blocked or only the node address — helps decide whether a new IP from the same provider will help.',
                    'Заблокирована вся подсеть /24 или только адрес ноды — поможет ли новый IP у того же провайдера.'
                )}
                icon={<TbRadar size={20} />}
                price={
                    probePrice
                        ? tr(
                              `${usd(probePrice.fixed)} + ${usd(probePrice.perGb)}/GB`,
                              `${usd(probePrice.fixed)} + ${usd(probePrice.perGb)}/ГБ`
                          )
                        : tr('paid', 'платно')
                }
                title={tr('Subnet probe', 'Зонд подсети')}
            >
                {probe.error && (
                    <Text c="red.4" fz="sm">
                        {probe.error}
                    </Text>
                )}
                {probeId &&
                    (!probeValue || !['completed', 'failed'].includes(probeValue.status)) &&
                    !probe.error && (
                        <Group gap="xs">
                            <Loader size="xs" />
                            <Text c="dimmed" fz="sm">
                                {tr(
                                    'The probe is running — up to several minutes.',
                                    'Зонд идёт — до нескольких минут.'
                                )}
                            </Text>
                        </Group>
                    )}
                {probeValue && probeValue.status === 'completed' && (
                    <>
                        <Text
                            c={
                                probeValue.blocked &&
                                probeValue.tested &&
                                probeValue.blocked >= probeValue.tested / 2
                                    ? 'red.4'
                                    : 'gray.3'
                            }
                            fz="sm"
                        >
                            {probeValue.verdict === 'only_target'
                                ? tr(
                                      'Only the node address is blocked — a new IP will help.',
                                      'Закрыт только адрес ноды — новый IP поможет.'
                                  )
                                : probeValue.verdict === 'subnet' ||
                                    probeValue.verdict === 'whole_subnet'
                                  ? tr(
                                        'The whole subnet is blocked — an address from another subnet is needed.',
                                        'Закрыта вся подсеть — нужен адрес из другой подсети.'
                                    )
                                  : tr(
                                        `Closed ${probeValue.blocked ?? '—'} of ${probeValue.tested ?? '—'} addresses.`,
                                        `Закрыто ${probeValue.blocked ?? '—'} из ${probeValue.tested ?? '—'} адресов.`
                                    )}
                            <Text c="dimmed" component="span" fz="sm">
                                {' '}
                                · {probeValue.cidr} · {usd(probeValue.cost)}
                            </Text>
                        </Text>
                    </>
                )}
            </Tool>
        </Stack>
    )
}

export function WaveDpiToolsModal({
    initialNode = null,
    nodes,
    onClose,
    opened,
    probePrice
}: {
    initialNode?: null | string
    nodes: IDpiNode[]
    onClose: () => void
    opened: boolean
    probePrice: null | { fixed: number; perGb: number }
}) {
    const isMobile = useIsMobile()
    return (
        // Окно не теряет итоги при закрытии: зонд идёт минутами и платный — открыли снова, а итог на месте.
        <Modal
            fullScreen={isMobile}
            keepMounted
            onClose={onClose}
            opened={opened}
            size={640}
            title={
                <Text c="white" fw={700}>
                    {tr('DPI Checker tools', 'Инструменты DPI Checker')}
                </Text>
            }
        >
            <Body initialNode={initialNode} nodes={nodes} probePrice={probePrice} />
        </Modal>
    )
}
