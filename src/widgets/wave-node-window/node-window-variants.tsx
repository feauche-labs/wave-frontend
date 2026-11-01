import {
    ActionIcon,
    Box,
    CloseButton,
    Drawer,
    Group,
    Menu,
    Modal,
    NavLink,
    ScrollArea,
    SegmentedControl,
    Stack,
    Tabs,
    Text,
    Tooltip
} from '@mantine/core'
import { useState } from 'react'
import { TbChevronLeft, TbChevronRight, TbDots } from 'react-icons/tb'

import {
    NODE_TABS,
    NodeActions,
    NodeFacts,
    NodeNowTiles,
    NodePaymentChip,
    NodeProvider,
    NodeStateBadge,
    NodeTitle,
    TabContent,
    TNode,
    TNodeTab
} from './node-window-parts'

/** Высота окна одна на все вкладки — окно не прыгает, листается только содержимое. */
const HEIGHT = 700
const BORDER = '1px solid var(--mantine-color-dark-5)'

interface IVariantProps {
    node: TNode
    onClose: () => void
    opened: boolean
}

function TabsBar({ onChange, tab }: { onChange: (tab: TNodeTab) => void; tab: TNodeTab }) {
    return (
        <Tabs onChange={(value) => value && onChange(value as TNodeTab)} value={tab}>
            <Tabs.List style={{ flexWrap: 'nowrap' }}>
                {NODE_TABS.map((item) => (
                    <Tabs.Tab
                        key={item.value}
                        leftSection={<item.Icon size={16} />}
                        value={item.value}
                    >
                        {item.label}
                    </Tabs.Tab>
                ))}
            </Tabs.List>
        </Tabs>
    )
}

/** А. Паспорт слева: сведения и кнопки действий всегда на виду, справа вкладки. */
export function NodeWindowA({ node, onClose, opened }: IVariantProps) {
    const [tab, setTab] = useState<TNodeTab>('overview')
    return (
        <Modal
            onClose={onClose}
            opened={opened}
            padding={0}
            size={1160}
            styles={{ body: { padding: 0 } }}
            withCloseButton={false}
        >
            <Box h={HEIGHT} style={{ display: 'flex' }}>
                <Stack gap="md" p="md" style={{ width: 350, flexShrink: 0, borderRight: BORDER }}>
                    <Group gap={6}>
                        <NodeStateBadge node={node} />
                        <NodePaymentChip uuid={node.uuid} />
                    </Group>
                    <NodeTitle node={node} />
                    <NodeProvider node={node} />
                    <ScrollArea style={{ flex: 1 }} type="auto">
                        <NodeFacts node={node} skip={['Адрес', 'Провайдер']} />
                    </ScrollArea>
                    <NodeActions layout="stack" />
                </Stack>
                <Box miw={0} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <Group gap="sm" justify="space-between" pr="sm" pt="sm" px="md" wrap="nowrap">
                        <TabsBar onChange={setTab} tab={tab} />
                        <CloseButton onClick={onClose} />
                    </Group>
                    <ScrollArea p="md" style={{ flex: 1 }} type="auto">
                        <TabContent node={node} tab={tab} />
                    </ScrollArea>
                </Box>
            </Box>
        </Modal>
    )
}

/** Б. Сводка сверху: имя, состояние, действия и показатели одной полосой, ниже вкладки во всю ширину. */
export function NodeWindowB({ node, onClose, opened }: IVariantProps) {
    const [tab, setTab] = useState<TNodeTab>('overview')
    return (
        <Modal
            onClose={onClose}
            opened={opened}
            padding={0}
            size={1160}
            styles={{ body: { padding: 0 } }}
            withCloseButton={false}
        >
            <Box h={HEIGHT} style={{ display: 'flex', flexDirection: 'column' }}>
                <Stack gap="md" p="md" style={{ borderBottom: BORDER }}>
                    <Group gap="md" justify="space-between" wrap="nowrap">
                        <Group gap="md" miw={0} wrap="nowrap">
                            <NodeTitle node={node} />
                            <NodeStateBadge node={node} size="lg" />
                            <NodePaymentChip uuid={node.uuid} />
                        </Group>
                        <Group gap="sm" wrap="nowrap">
                            <NodeActions layout="icons" />
                            <CloseButton onClick={onClose} />
                        </Group>
                    </Group>
                    <NodeNowTiles node={node} />
                    <TabsBar onChange={setTab} tab={tab} />
                </Stack>
                <ScrollArea p="md" style={{ flex: 1 }} type="auto">
                    <TabContent node={node} tab={tab} tiles={false} />
                </ScrollArea>
            </Box>
        </Modal>
    )
}

/** В. Разделы слева, как в настройках Wave: название и описание раздела, действия — в меню. */
export function NodeWindowC({ node, onClose, opened }: IVariantProps) {
    const [tab, setTab] = useState<TNodeTab>('overview')
    const current = NODE_TABS.find((item) => item.value === tab)!
    const descriptions: Record<TNodeTab, string> = {
        overview: 'Что с нодой сейчас и графики за час, сутки или неделю',
        events: 'Сбои и предупреждения по этой ноде',
        settings: 'Подключение, ядро, трафик и учёт',
        monitoring: 'Свои пороги и режим обслуживания',
        billing: 'Оплаты этой ноды из биллинга'
    }
    return (
        <Modal
            onClose={onClose}
            opened={opened}
            padding={0}
            size={1160}
            styles={{ body: { padding: 0 } }}
            withCloseButton={false}
        >
            <Box h={HEIGHT} style={{ display: 'flex' }}>
                <Stack gap="sm" p="md" style={{ width: 260, flexShrink: 0, borderRight: BORDER }}>
                    <NodeTitle compact node={node} />
                    <Group gap={6}>
                        <NodeStateBadge node={node} />
                        <NodePaymentChip uuid={node.uuid} />
                    </Group>
                    <Stack gap={2} mt="xs" style={{ flex: 1 }}>
                        {NODE_TABS.map((item) => (
                            <NavLink
                                active={item.value === tab}
                                key={item.value}
                                label={item.label}
                                leftSection={<item.Icon size={18} />}
                                onClick={() => setTab(item.value)}
                                style={{ borderRadius: 'var(--mantine-radius-md)' }}
                                variant="light"
                            />
                        ))}
                    </Stack>
                    <Menu position="top-start" width={220} withinPortal>
                        <Menu.Target>
                            <NavLink
                                label="Действия с нодой"
                                leftSection={<TbDots size={18} />}
                                style={{ borderRadius: 'var(--mantine-radius-md)' }}
                            />
                        </Menu.Target>
                        <Menu.Dropdown>
                            <Box p={6}>
                                <NodeActions layout="stack" />
                            </Box>
                        </Menu.Dropdown>
                    </Menu>
                </Stack>
                <Box miw={0} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <Group
                        justify="space-between"
                        p="md"
                        style={{ borderBottom: BORDER }}
                        wrap="nowrap"
                    >
                        <Box>
                            <Text c="white" fw={600} size="lg">
                                {current.label}
                            </Text>
                            <Text c="dimmed" size="xs">
                                {descriptions[tab]}
                            </Text>
                        </Box>
                        <CloseButton onClick={onClose} />
                    </Group>
                    <ScrollArea p="md" style={{ flex: 1 }} type="auto">
                        <TabContent node={node} tab={tab} />
                    </ScrollArea>
                </Box>
            </Box>
        </Modal>
    )
}

/** Г. Панель сбоку: выезжает справа, список нод остаётся виден; ноды листаются стрелками. */
export function NodeWindowD({
    nodes,
    node,
    onClose,
    onNode,
    opened
}: IVariantProps & { nodes: TNode[]; onNode: (uuid: string) => void }) {
    const [tab, setTab] = useState<TNodeTab>('overview')
    const index = nodes.findIndex((item) => item.uuid === node.uuid)
    const go = (step: -1 | 1) => {
        const next = nodes[(index + step + nodes.length) % nodes.length]
        if (next) onNode(next.uuid)
    }
    return (
        <Drawer
            onClose={onClose}
            opened={opened}
            padding={0}
            position="right"
            size={760}
            styles={{ body: { padding: 0, height: '100%' } }}
            withCloseButton={false}
        >
            <Box h="100vh" style={{ display: 'flex', flexDirection: 'column' }}>
                <Stack gap="md" p="md" style={{ borderBottom: BORDER }}>
                    <Group gap="sm" justify="space-between" wrap="nowrap">
                        <Group gap="xs" miw={0} wrap="nowrap">
                            <Tooltip label="Предыдущая нода" withArrow>
                                <ActionIcon color="gray" onClick={() => go(-1)} variant="subtle">
                                    <TbChevronLeft size={18} />
                                </ActionIcon>
                            </Tooltip>
                            <Tooltip label="Следующая нода" withArrow>
                                <ActionIcon color="gray" onClick={() => go(1)} variant="subtle">
                                    <TbChevronRight size={18} />
                                </ActionIcon>
                            </Tooltip>
                            <NodeTitle node={node} />
                        </Group>
                        <CloseButton onClick={onClose} />
                    </Group>
                    <Group gap={6}>
                        <NodeStateBadge node={node} />
                        <NodePaymentChip uuid={node.uuid} />
                        <Text c="dimmed" ml="auto" size="xs">
                            {index + 1} из {nodes.length}
                        </Text>
                    </Group>
                    <NodeActions layout="row" />
                    <SegmentedControl
                        data={NODE_TABS.map((item) => ({ value: item.value, label: item.label }))}
                        fullWidth
                        onChange={(value) => setTab(value as TNodeTab)}
                        value={tab}
                    />
                </Stack>
                <ScrollArea p="md" style={{ flex: 1 }} type="auto">
                    <TabContent node={node} tab={tab} />
                </ScrollArea>
            </Box>
        </Drawer>
    )
}
