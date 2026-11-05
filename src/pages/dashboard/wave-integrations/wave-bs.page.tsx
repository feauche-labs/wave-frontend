import { Button, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { IBsBridgeActions } from '@widgets/wave-integrations/bs/wave-bs-bridges'
import {
    BsCheckForm,
    BsCheckModal,
    IBsCheckApi,
    IBsCheckInitial
} from '@widgets/wave-integrations/bs/wave-bs-check-form'
import { BsConnectionModal } from '@widgets/wave-integrations/bs/wave-bs-connection.modal'
import {
    BsExitsModal,
    BsTargetsModal,
    IBsEditApi
} from '@widgets/wave-integrations/bs/wave-bs-edit.modals'
import {
    BsConnectModal,
    BsHistoryModal,
    BsRentalCheckModal,
    IBsPointApi
} from '@widgets/wave-integrations/bs/wave-bs-point.modals'
import { BsResultModal } from '@widgets/wave-integrations/bs/wave-bs-result.modal'
import { BsView } from '@widgets/wave-integrations/bs/wave-bs-views'
import { failText } from '@widgets/wave-integrations/bs/wave-bs.texts'
import { BsCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import { useState } from 'react'
import { TbPlugConnected } from 'react-icons/tb'
import { useSearchParams } from 'react-router'
import { z } from 'zod'

import { instance } from '@shared/api/axios'
import { handleRequestError } from '@shared/api/helpers'
import { useGetNodes } from '@shared/api/hooks'
import {
    TBsConnect,
    TBsConnections,
    TBsHistoryItem,
    TBsRental,
    TBsRun,
    TBsWs,
    useGetWaveBs,
    useGetWaveBsHistory,
    useGetWaveBsPoints,
    useGetWaveBsRun,
    waveBs
} from '@shared/api/hooks/wave/wave-bs.hooks'
import { useGetWaveIntegrations } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { useGetWaveWhitelist } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Интеграции» → BS Checker. Слева — проходит ли нода белые списки мобильных операторов (форма, цена до
 * запуска, история), справа — мосты: аренда TCP/UDP и точки WebSocket. ?run=… — сразу открыть итог проверки (ссылка
 * из события ноды); ?node=… — форма с этой нодой (меню «Проверить» окна ноды).
 */

const BASE = '/api/wave/integrations/bschecker'

/** Ответы, которые форма и окна читают напрямую (без кэша запросов). */
const get = async <T,>(path: string, schema: z.ZodType<T>): Promise<T> => {
    try {
        const { data } = await instance.get(`${BASE}${path}`)
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

const CHECK_API: IBsCheckApi = {
    connections: (uuid) => get(`/nodes/${uuid}/connections`, z.custom<TBsConnections>()),
    preview: (body) => waveBs.preview(body),
    execute: (id) => waveBs.execute(id),
    refresh: () => waveBs.refreshWorkspace(),
    run: (id) => waveBs.run(id)
}

const EDIT_API: IBsEditApi = {
    prepareExits: (id, body) => waveBs.prepareExits(id, body),
    prepareTargets: (id, targets) => waveBs.prepareTargets(id, targets),
    executeChange: (id) => waveBs.executeChange(id),
    verify: (id, changeId) => waveBs.verify(id, changeId)
}

const POINT_API: IBsPointApi = {
    connect: (id) => get(`/ws/${id}/connect`, z.custom<TBsConnect>()),
    history: async (kind, id) =>
        (
            await get(
                `/${kind === 'ws' ? 'ws' : 'rentals'}/${id}/history`,
                z.object({ items: z.custom<TBsHistoryItem[]>() })
            )
        ).items,
    rentalCheck: (id) => waveBs.rentalCheck(id),
    rentalCheckResult: (id, checkId) => waveBs.rentalCheckResult(id, checkId)
}

export function WaveBsPage() {
    const integrations = useGetWaveIntegrations()
    const status = (integrations.data ?? []).find((item) => item.provider === 'bschecker') ?? null
    const connected = !!status?.connected
    const workspace = useGetWaveBs(connected)
    const history = useGetWaveBsHistory(connected)
    const points = useGetWaveBsPoints(connected)
    const { data: nodesData } = useGetNodes()
    const { data: whitelist } = useGetWaveWhitelist()
    const nodes = (nodesData ?? []).map((node) => ({
        uuid: node.uuid,
        name: node.name,
        address: node.address,
        whitelist: !!whitelist?.has(node.uuid)
    }))

    const [params, setParams] = useSearchParams()
    const [connection, setConnection] = useState(false)
    const [repeat, setRepeat] = useState<false | IBsCheckInitial>(false)
    const [opened, setOpened] = useState<null | TBsRun>(null)
    const [retrying, setRetrying] = useState(false)
    const [exits, setExits] = useState<null | TBsWs>(null)
    const [targets, setTargets] = useState<null | TBsRental>(null)
    const [connect, setConnect] = useState<null | TBsWs>(null)
    const [pointHistory, setPointHistory] = useState<null | {
        id: string
        kind: 'rental' | 'ws'
        title: string
    }>(null)
    const [rentalCheck, setRentalCheck] = useState<null | TBsRental>(null)
    const [refreshing, setRefreshing] = useState(false)

    // Итог из ссылки события (?run=…) — пока не открыли другой; форма с нодой из окна ноды (?node=…).
    const runParam = params.get('run')
    const nodeParam = params.get('node')
    const linked = useGetWaveBsRun(connected && !opened ? runParam : null)
    // Открытая проверка — свежая из истории (она обновляется, пока проверка идёт), иначе как открыли.
    const fresh = (run: null | TBsRun) =>
        run ? ((history.data ?? []).find((item) => item.id === run.id) ?? run) : null
    const shownRun = fresh(opened) ?? fresh(linked.data ?? null)
    const closeRun = () => {
        setOpened(null)
        if (runParam)
            setParams(
                (prev) => {
                    const next = new URLSearchParams(prev)
                    next.delete('run')
                    return next
                },
                { replace: true }
            )
    }

    const retry = async (run: TBsRun) => {
        setRetrying(true)
        try {
            setOpened(await waveBs.execute(run.id))
        } catch (error) {
            notifications.show({ color: 'red', title: 'BS Checker', message: failText(error) })
        } finally {
            setRetrying(false)
        }
    }

    const refreshPoints = async () => {
        setRefreshing(true)
        try {
            await waveBs.refreshPoints()
        } finally {
            setRefreshing(false)
        }
    }

    const bridgeActions: IBsBridgeActions = {
        onExits: setExits,
        onTargets: setTargets,
        onConnect: setConnect,
        onCheck: setRentalCheck,
        onHistory: (kind, id, title) => setPointHistory({ kind, id, title })
    }

    const formProps = {
        api: CHECK_API,
        balance: workspace.data?.account.totalCredits ?? null,
        nodes,
        units: workspace.data?.units ?? [],
        unitsError: workspace.data?.unitsError ?? null,
        onStarted: (run: TBsRun) => {
            setRepeat(false)
            setOpened(run)
        }
    }

    const loading = integrations.isLoading || (connected && workspace.isLoading)

    return (
        <Page title="BS Checker">
            <PageHeaderShared
                actions={
                    <Button
                        color="gray"
                        leftSection={<TbPlugConnected size={16} />}
                        onClick={() => setConnection(true)}
                        variant="light"
                    >
                        {tr('Connection', 'Подключение')}
                    </Button>
                }
                description={tr(
                    'Does a node pass the whitelists of mobile operators; bridges — TCP/UDP rentals and WebSocket points',
                    'Проходит ли нода белые списки мобильных операторов; мосты — аренда TCP/UDP и точки WebSocket'
                )}
                icon={<BsCheckerIcon size={24} />}
                title="BS Checker"
            />

            {loading ? (
                <Group align="flex-start" gap="lg" grow wrap="nowrap">
                    <Stack gap="md">
                        <Skeleton h={48} radius="md" />
                        <Skeleton h={380} radius="md" />
                        <Skeleton h={200} radius="md" />
                    </Stack>
                    <Stack gap="md">
                        <Skeleton h={48} radius="md" />
                        <Skeleton h={260} radius="md" />
                        <Skeleton h={260} radius="md" />
                    </Stack>
                </Group>
            ) : !connected ? (
                <Card p="xl">
                    <Group align="flex-start" gap="md" wrap="nowrap">
                        <ThemeIcon color="cyan" radius="lg" size="xl" variant="soft">
                            <BsCheckerIcon size={24} />
                        </ThemeIcon>
                        <Stack align="flex-start" gap="sm">
                            <Stack gap={2}>
                                <Text c="white" fw={600}>
                                    {tr('Connect BS Checker', 'Подключите BS Checker')}
                                </Text>
                                <Text c="dimmed" size="sm">
                                    {tr(
                                        'The panel checks whether nodes pass the whitelists of mobile operators (the price before the run), shows your bridges — TCP/UDP rentals and WebSocket points — and changes their exits, including when a node switches to a reserve IP.',
                                        'Панель будет проверять, проходят ли ноды белые списки мобильных операторов (цена — до запуска), покажет ваши мосты — аренду TCP/UDP и точки WebSocket — и будет менять их выходы, в том числе при переключении ноды на резервный IP.'
                                    )}
                                </Text>
                            </Stack>
                            <Button
                                color="cyan"
                                leftSection={<TbPlugConnected size={16} />}
                                onClick={() => setConnection(true)}
                                variant="soft"
                            >
                                {tr('Connect', 'Подключить')}
                            </Button>
                        </Stack>
                    </Group>
                </Card>
            ) : workspace.data ? (
                <BsView
                    account={workspace.data.account}
                    bridgeActions={bridgeActions}
                    focusCheck={!!nodeParam}
                    form={
                        <BsCheckForm
                            {...formProps}
                            initial={nodeParam ? { nodeUuid: nodeParam } : {}}
                            key={nodeParam ?? 'form'}
                        />
                    }
                    onOpenRun={setOpened}
                    onRefreshPoints={() => void refreshPoints()}
                    onRetryRuns={() => void history.refetch()}
                    points={points.data ?? null}
                    pointsError={points.isError ? failText(points.error) : null}
                    pointsLoading={points.isLoading}
                    refreshingPoints={refreshing}
                    runs={history.data ?? []}
                    runsError={history.isError ? failText(history.error) : null}
                    runsLoading={history.isLoading}
                />
            ) : (
                <Card p="lg">
                    <Text c="red.4">
                        {workspace.error instanceof Error && workspace.error.message
                            ? workspace.error.message
                            : tr(
                                  'Could not load BS Checker data.',
                                  'Не удалось загрузить данные BS Checker.'
                              )}
                    </Text>
                </Card>
            )}

            {workspace.data && (
                <BsCheckModal
                    {...formProps}
                    initial={repeat || {}}
                    onClose={() => setRepeat(false)}
                    opened={repeat !== false}
                />
            )}
            <BsResultModal
                error={!opened && linked.isError ? failText(linked.error) : null}
                loading={linked.isLoading}
                onClose={closeRun}
                onRepeat={(run) => {
                    closeRun()
                    setRepeat({
                        nodeUuid: run.node?.uuid ?? null,
                        host: run.node ? undefined : run.target.replace(/^\[|\]?:\d+$/g, ''),
                        port: Number(run.target.split(':').pop()) || undefined,
                        operators: run.operators,
                        sniHost: run.sniHost
                    })
                }}
                onRetry={(run) => void retry(run)}
                opened={!!opened || (!!runParam && connected)}
                retrying={retrying}
                run={shownRun}
            />
            <BsExitsModal
                api={EDIT_API}
                nodes={nodes}
                onClose={() => setExits(null)}
                point={exits}
            />
            <BsTargetsModal
                api={EDIT_API}
                nodes={nodes}
                onClose={() => setTargets(null)}
                rental={targets}
            />
            <BsConnectModal
                api={POINT_API}
                name={connect?.name ?? ''}
                onClose={() => setConnect(null)}
                pointId={connect?.id ?? null}
            />
            <BsHistoryModal
                api={POINT_API}
                onClose={() => setPointHistory(null)}
                point={pointHistory}
            />
            <BsRentalCheckModal
                api={POINT_API}
                onClose={() => setRentalCheck(null)}
                rental={rentalCheck}
            />
            <BsConnectionModal
                onClose={() => setConnection(false)}
                opened={connection}
                status={status}
            />
        </Page>
    )
}
