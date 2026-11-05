import { Button, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveDpiConnectionModal } from '@widgets/wave-integrations/dpi/wave-dpi-connection.modal'
import { WaveDpiNewModal } from '@widgets/wave-integrations/dpi/wave-dpi-new.modal'
import { WaveDpiResultModal } from '@widgets/wave-integrations/dpi/wave-dpi-result.modal'
import { WaveDpiScheduleModal } from '@widgets/wave-integrations/dpi/wave-dpi-schedule.modal'
import { WaveDpiToolsModal } from '@widgets/wave-integrations/dpi/wave-dpi-tools.modal'
import { WaveDpiView } from '@widgets/wave-integrations/dpi/wave-dpi-view'
import { DpiCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import { useState } from 'react'
import { TbCalendarTime, TbPlayerPlay, TbPlugConnected, TbTool } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { useGetNodes } from '@shared/api/hooks'
import { useGetWaveDpi } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useGetWaveIntegrations } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Интеграции» → DPI Checker. Платные проверки нод у домашних провайдеров в России и других странах — по
 * адресу или по ключу VLESS, вручную и по расписанию; инструменты (реестр РКН, соседи по подсети, зонд подсети) и
 * подключение. ?check=… — сразу открыть итог проверки (ссылка из события ноды); ?node=… — новая проверка этой ноды
 * (меню «Проверить» окна ноды).
 */

type TNewCheck = { mode?: 'ip' | 'vpn'; nodeUuid?: null | string }

export function WaveDpiPage() {
    const integrations = useGetWaveIntegrations()
    const status = (integrations.data ?? []).find((item) => item.provider === 'dpi') ?? null
    const connected = !!status?.connected
    const dpi = useGetWaveDpi(connected)
    const data = dpi.data ?? null
    const { data: nodesData } = useGetNodes()
    const nodes = (nodesData ?? []).map((node) => ({
        uuid: node.uuid,
        name: node.name,
        address: node.address
    }))

    const [params, setParams] = useSearchParams()
    const [newCheck, setNewCheck] = useState<null | TNewCheck>(null)
    const [scheduleOpen, setScheduleOpen] = useState(false)
    const [toolsOpen, setToolsOpen] = useState(false)
    const [connectionOpen, setConnectionOpen] = useState(false)

    // Открытая проверка (?check=…) и новая проверка ноды (?node=…) — в адресе страницы: так их открывают ссылка
    // из события и меню «Проверить» окна ноды. Меняются одним обновлением, чтобы одно не затёрло другое.
    const checkId = params.get('check')
    const nodeParam = params.get('node')
    const updateParams = (changes: Record<string, null | string>) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev)
                for (const [key, value] of Object.entries(changes))
                    if (value) next.set(key, value)
                    else next.delete(key)
                return next
            },
            { replace: true }
        )
    const setCheckId = (id: null | string) => updateParams({ check: id })
    const newInitial: null | TNewCheck = newCheck ?? (nodeParam ? { nodeUuid: nodeParam } : null)

    const loading = integrations.isLoading || (connected && dpi.isLoading)

    return (
        <Page title="DPI Checker">
            <PageHeaderShared
                actions={
                    <Group gap="xs">
                        <Button
                            color="cyan"
                            disabled={!data}
                            leftSection={<TbPlayerPlay size={16} />}
                            onClick={() => setNewCheck({})}
                            variant="soft"
                        >
                            {tr('New check', 'Новая проверка')}
                        </Button>
                        <Button
                            color="gray"
                            disabled={!data}
                            leftSection={<TbCalendarTime size={16} />}
                            onClick={() => setScheduleOpen(true)}
                            variant="light"
                        >
                            {tr('Schedule', 'Расписание')}
                        </Button>
                        <Button
                            color="gray"
                            disabled={!data}
                            leftSection={<TbTool size={16} />}
                            onClick={() => setToolsOpen(true)}
                            variant="light"
                        >
                            {tr('Tools', 'Инструменты')}
                        </Button>
                        <Button
                            color="gray"
                            leftSection={<TbPlugConnected size={16} />}
                            onClick={() => setConnectionOpen(true)}
                            variant="light"
                        >
                            {tr('Connection', 'Подключение')}
                        </Button>
                    </Group>
                }
                description={tr(
                    'Paid checks of nodes from Russia and other countries: by address or by a VLESS key',
                    'Платные проверки нод из России и других стран: по адресу или по ключу VLESS'
                )}
                icon={<DpiCheckerIcon size={24} />}
                title="DPI Checker"
            />

            {loading ? (
                <Stack gap="md">
                    <Skeleton h={46} radius="md" />
                    <Group gap="xs" grow>
                        <Skeleton h={84} radius="md" />
                        <Skeleton h={84} radius="md" />
                        <Skeleton h={84} radius="md" />
                        <Skeleton h={84} radius="md" />
                    </Group>
                    <Skeleton h={260} radius="md" />
                    <Skeleton h={180} radius="md" />
                </Stack>
            ) : !connected ? (
                <Card p="xl">
                    <Group align="flex-start" gap="md" wrap="nowrap">
                        <ThemeIcon color="cyan" radius="lg" size="xl" variant="soft">
                            <DpiCheckerIcon size={24} />
                        </ThemeIcon>
                        <Stack align="flex-start" gap="sm">
                            <Stack gap={2}>
                                <Text c="white" fw={600}>
                                    {tr('Connect DPI Checker', 'Подключите DPI Checker')}
                                </Text>
                                <Text c="dimmed" size="sm">
                                    {tr(
                                        'The panel checks whether nodes open at home providers in Russia and other countries — by address or by a real VLESS connection, by hand and on schedule. You need the API key from the DPI Checker account.',
                                        'Панель будет проверять, открываются ли ноды у домашних провайдеров в России и других странах, — по адресу или настоящим подключением по ключу VLESS, вручную и по расписанию. Нужен ключ API из личного кабинета DPI Checker.'
                                    )}
                                </Text>
                            </Stack>
                            <Button
                                color="cyan"
                                leftSection={<TbPlugConnected size={16} />}
                                onClick={() => setConnectionOpen(true)}
                                variant="soft"
                            >
                                {tr('Connect', 'Подключить')}
                            </Button>
                        </Stack>
                    </Group>
                </Card>
            ) : data ? (
                <WaveDpiView
                    data={data}
                    nodes={nodes}
                    onNew={setNewCheck}
                    onOpenCheck={(check) => setCheckId(check.id)}
                />
            ) : (
                <Card p="lg">
                    <Text c="red.4">
                        {dpi.error instanceof Error && dpi.error.message
                            ? dpi.error.message
                            : tr(
                                  'Could not load DPI Checker data.',
                                  'Не удалось загрузить данные DPI Checker.'
                              )}
                    </Text>
                </Card>
            )}

            {data && (
                <>
                    <WaveDpiNewModal
                        data={data}
                        initial={newInitial ?? {}}
                        nodes={nodes}
                        onClose={() => {
                            setNewCheck(null)
                            if (nodeParam) updateParams({ node: null })
                        }}
                        onStarted={(check) => {
                            setNewCheck(null)
                            updateParams({ node: null, check: check.id })
                        }}
                        opened={!!newInitial}
                    />
                    <WaveDpiScheduleModal
                        data={data}
                        nodes={nodes}
                        onClose={() => setScheduleOpen(false)}
                        opened={scheduleOpen}
                    />
                    <WaveDpiToolsModal
                        nodes={nodes}
                        onClose={() => setToolsOpen(false)}
                        opened={toolsOpen}
                        probePrice={data.probePrice}
                    />
                </>
            )}
            <WaveDpiResultModal checkId={checkId} onClose={() => setCheckId(null)} />
            <WaveDpiConnectionModal
                onClose={() => setConnectionOpen(false)}
                opened={connectionOpen}
                status={status}
            />
        </Page>
    )
}
