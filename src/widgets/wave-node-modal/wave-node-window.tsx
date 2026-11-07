import { Box, CloseButton, Group, ScrollArea, SimpleGrid, Stack, Tabs, Text } from '@mantine/core'
import { NodeSystemCardWidget } from '@widgets/dashboard/nodes/node-system-card'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { ScenarioNodeTab } from '@widgets/wave-scenarios/scenario-node-editor'
import { ReactNode, useRef, useState } from 'react'
import { IconType } from 'react-icons'
import {
    TbAdjustments,
    TbArrowsExchange,
    TbChartAreaLine,
    TbHeartRateMonitor,
    TbRoute2,
    TbUsers
} from 'react-icons/tb'

import { useGetNode } from '@shared/api/hooks'
import { useGetWaveNodeReserve } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import type { IWaveNodeFormParts } from '@shared/ui/forms/nodes/base-node-form/base-node-form'

import { WaveNodeChart } from './wave-node-chart'
import { WaveNodeEvents, WaveNodeUsers } from './wave-node-lists'
import classes from './wave-node-modal.module.css'
import { WaveNodePassport } from './wave-node-passport'
import { WaveNodeReserve } from './wave-node-reserve'
import { WaveNodeThresholdsCard } from './wave-node-thresholds.card'
import { percentText, speedText, TNode, useNodeView, useNodeVitals } from './wave-node-window.data'

/**
 * Wave: окно ноды — на основе окна Ремны, как в nodeservice.
 * Слева паспорт сервера: состояние, сведения и кнопки действий. Справа вкладки: первая — «Основное», самое
 * важное из окна Ремны её же карточками (подключение и плагин, ядро, учёт трафика, расход); остальное —
 * вкладками: резервные IP, статистика, кто на ноде, мониторинг, сценарии. Внизу — кнопки Ремны («Ещё действия»,
 * «Сохранить»).
 */

export type TWaveNodeTab = 'main' | 'monitoring' | 'reserve' | 'scenarios' | 'stats' | 'users'
type TTab = TWaveNodeTab

function StatsTab({ node }: { node: TNode }) {
    const vitals = useNodeVitals(node)
    const numbers = [
        { label: tr('online', 'онлайн'), value: vitals.online === null ? '—' : num(vitals.online) },
        { label: tr('processor', 'процессор'), value: percentText(vitals.cpuPercent) },
        { label: tr('memory', 'память'), value: percentText(vitals.memPercent) },
        {
            label: tr('network, Mbit/s', 'сеть, Мбит/с'),
            value: vitals.rx === null ? '—' : `↓${speedText(vitals.rx)} ↑${speedText(vitals.tx)}`
        }
    ]
    return (
        <Stack gap="lg">
            <Group gap={0} wrap="nowrap">
                {numbers.map((item) => (
                    <Box className={classes.pwNum} key={item.label}>
                        <Text c="white" ff="monospace" fw={700} fz={24} lh={1.1}>
                            {item.value}
                        </Text>
                        <Text c="dimmed" fz={12} mt={2}>
                            {item.label}
                        </Text>
                    </Box>
                ))}
            </Group>
            <WaveNodeChart node={node} />
            {node.system && <NodeSystemCardWidget node={node} />}
        </Stack>
    )
}

function Window({
    initialTab,
    node,
    onClose,
    parts
}: {
    initialTab?: TTab
    node: TNode
    onClose: () => void
    parts: IWaveNodeFormParts
}) {
    const view = useNodeView(node)
    const { data: reserve } = useGetWaveNodeReserve(node.uuid)
    const [tab, setTab] = useState<TTab>(initialTab ?? 'main')
    const viewport = useRef<HTMLDivElement>(null)
    const { form } = parts

    // Другая вкладка — с начала, а не с того места, где листали прошлую.
    const select = (next: TTab) => {
        setTab(next)
        viewport.current?.scrollTo({ top: 0 })
    }

    // Нода переведена на резервный IP — в «Основном» новый адрес, и «Сохранить» его не отправит заново.
    const onSwitched = (address: string) => {
        form.setInitialValues({ ...form.getInitialValues(), address })
        form.setFieldValue('address', address)
    }

    const tabs: { content: ReactNode; Icon: IconType; label: string; value: TTab }[] = [
        {
            value: 'main',
            label: tr('Main', 'Основное'),
            Icon: TbAdjustments,
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md" verticalSpacing="md">
                    <Stack gap="md">
                        {parts.vitals}
                        {parts.consumption}
                    </Stack>
                    <Stack gap="md">
                        {parts.configProfiles}
                        {parts.tracking}
                    </Stack>
                </SimpleGrid>
            )
        },
        {
            value: 'reserve',
            label: tr('Reserve IPs', 'Резервные IP'),
            Icon: TbArrowsExchange,
            content: (
                <WaveNodeReserve
                    node={node}
                    onScenarios={() => select('scenarios')}
                    onSwitched={onSwitched}
                />
            )
        },
        {
            value: 'stats',
            label: tr('Statistics', 'Статистика'),
            Icon: TbChartAreaLine,
            content: <StatsTab node={node} />
        },
        {
            value: 'users',
            label: tr('Who uses the node', 'Кто на ноде'),
            Icon: TbUsers,
            content: <WaveNodeUsers node={node} />
        },
        {
            value: 'monitoring',
            label: tr('Monitoring', 'Мониторинг'),
            Icon: TbHeartRateMonitor,
            content: (
                <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
                    <WaveNodeEvents node={node} onClose={onClose} />
                    <WaveNodeThresholdsCard node={node} />
                </SimpleGrid>
            )
        },
        {
            value: 'scenarios',
            label: tr('Scenarios', 'Сценарии'),
            Icon: TbRoute2,
            content: <ScenarioNodeTab nodeUuid={node.uuid} />
        }
    ]

    return (
        <Box className={classes.pw}>
            <WaveNodePassport onClose={onClose} onReserve={() => select('reserve')} view={view} />
            <Tabs
                className={classes.pwMain}
                onChange={(value) => select((value as TTab) ?? 'main')}
                value={tab}
            >
                <Box className={classes.pwTabBar}>
                    <Tabs.List className={classes.pwTabList} style={{ flex: 1 }}>
                        {tabs.map((item) => (
                            <Tabs.Tab
                                className={classes.pwTab}
                                key={item.value}
                                leftSection={<item.Icon size={16} />}
                                rightSection={
                                    item.value === 'reserve' && reserve?.items.length ? (
                                        <Text c="dimmed" fz={12}>
                                            {reserve.items.length}
                                        </Text>
                                    ) : undefined
                                }
                                value={item.value}
                            >
                                {item.label}
                            </Tabs.Tab>
                        ))}
                    </Tabs.List>
                    <CloseButton aria-label={tr('Close', 'Закрыть')} onClick={onClose} size="lg" />
                </Box>
                <ScrollArea
                    className={classes.body}
                    scrollbars="y"
                    type="auto"
                    viewportRef={viewport}
                >
                    <Box p="lg">
                        {tabs.map((item) => (
                            <Tabs.Panel key={item.value} value={item.value}>
                                {/* Форма Ремны («Основное») живёт всегда — несохранённое не теряется при смене вкладки */}
                                {(item.value === 'main' || tab === item.value) && (
                                    <Box className={classes.pwContent}>{item.content}</Box>
                                )}
                            </Tabs.Panel>
                        ))}
                    </Box>
                </ScrollArea>
                <Box className={classes.footer}>{parts.footer}</Box>
            </Tabs>
        </Box>
    )
}

/** Окно ноды Wave: живые данные ноды (обновляются каждые 5 с), форма — от окна Ремны. */
export function WaveNodeWindow({
    nodeUuid,
    onClose,
    parts,
    tab
}: {
    nodeUuid: string
    onClose: () => void
    parts: IWaveNodeFormParts
    /** С какой вкладки открыть (по умолчанию «Основное»). */
    tab?: TWaveNodeTab
}) {
    const { data: node } = useGetNode({ route: { uuid: nodeUuid } })
    if (!node) return null
    return <Window initialTab={tab} node={node} onClose={onClose} parts={parts} />
}
