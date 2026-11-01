import {
    ActionIcon,
    Badge,
    Box,
    Button,
    Card,
    Group,
    MultiSelect,
    NumberInput,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    TagsInput,
    Text,
    Textarea,
    TextInput,
    ThemeIcon,
    Tooltip
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { WaveBillingCard } from '@widgets/wave-billing/wave-billing-card'
import { WaveBillingExtendModal } from '@widgets/wave-billing/wave-billing-extend-modal'
import { dueWords } from '@widgets/wave-billing/wave-billing.texts'
import { WaveProviderAvatar } from '@widgets/wave-billing/wave-provider-avatar'
import {
    TWaveMetricsPeriod,
    WaveNodeMetricsWidget
} from '@widgets/wave-node/wave-node-metrics.widget'
import { nodeFacts, nodeState, WaveNodeEvents } from '@widgets/wave-node/wave-node-passport'
import { WaveCheckRow, WaveNumberField, WaveRows } from '@widgets/wave-settings/wave-settings-parts'
import { ReactNode, useState } from 'react'
import {
    TbActivity,
    TbChartBar,
    TbCopy,
    TbCreditCard,
    TbHeartRateMonitor,
    TbPlayerPause,
    TbPlugConnected,
    TbPower,
    TbRefresh,
    TbSettings,
    TbTerminal2,
    TbTimeline,
    TbTool,
    TbUsers
} from 'react-icons/tb'

import { useGetConfigProfiles, useGetInfraProviders } from '@shared/api/hooks'
import {
    TWaveBillingItem,
    useGetWaveBillingItems,
    useGetWaveBillingSummary
} from '@shared/api/hooks/wave/wave-billing.hooks'
import { useGetWaveNodeMetrics } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

/**
 * Wave: витрина окна ноды — общие части для всех вариантов (шапка, сведения, действия, вкладки).
 * Действия в витрине не выполняются; данные — настоящие, со стенда.
 */

export type TNode = GetNodesCommand.Response['response'][number]

export const SHOWCASE_NOTE = 'В витрине действие не выполняется — это только вид.'

const demo = (what: string) =>
    notifications.show({ color: 'gray', title: what, message: SHOWCASE_NOTE })

export const NODE_TABS = [
    { value: 'overview', label: 'Обзор', Icon: TbActivity },
    { value: 'events', label: 'События', Icon: TbTimeline },
    { value: 'settings', label: 'Настройки', Icon: TbSettings },
    { value: 'monitoring', label: 'Мониторинг', Icon: TbHeartRateMonitor },
    { value: 'billing', label: 'Оплата', Icon: TbCreditCard }
] as const

export type TNodeTab = (typeof NODE_TABS)[number]['value']

/** Оплаты, привязанные к ноде (не архив). */
export function useNodePayments(uuid: string) {
    const { data } = useGetWaveBillingItems(false)
    return (data?.items ?? []).filter((item) => item.nodes.some((node) => node.uuid === uuid))
}

/** Ближайшая оплата ноды — для метки в шапке. */
export function NodePaymentChip({ uuid }: { uuid: string }) {
    const items = useNodePayments(uuid)
    const next = [...items].sort((a, b) => Date.parse(a.paidUntil) - Date.parse(b.paidUntil))[0]
    if (!next) return null
    const color =
        next.dueState === 'overdue' || next.dueState === 'today'
            ? 'red'
            : next.dueState === 'soon'
              ? 'yellow'
              : 'gray'
    return (
        <Badge
            color={color}
            leftSection={<TbCreditCard size={12} />}
            radius="sm"
            style={{ textTransform: 'none' }}
            variant="light"
        >
            {next.dueState === 'overdue'
                ? 'Оплата просрочена'
                : `Оплата ${dueWords(next.paidUntil)}`}
        </Badge>
    )
}

/** Состояние ноды — цветная метка. */
export function NodeStateBadge({ node, size = 'md' }: { node: TNode; size?: 'lg' | 'md' }) {
    const state = nodeState(node as never)
    return (
        <Badge color={state.color} radius="sm" size={size} variant="light">
            {state.label}
        </Badge>
    )
}

/** Флаг, имя, адрес (копируется), провайдер. */
export function NodeTitle({ node, compact }: { compact?: boolean; node: TNode }) {
    const address = node.port ? `${node.address}:${node.port}` : node.address
    return (
        <Group gap="sm" miw={0} wrap="nowrap">
            <Box style={{ flexShrink: 0, fontSize: compact ? 20 : 28, lineHeight: 1 }}>
                <CountryFlag countryCode={node.countryCode} />
            </Box>
            <Box miw={0}>
                <Text c="white" fw={700} size={compact ? 'md' : 'lg'} truncate="end">
                    {node.name}
                </Text>
                <Group gap={6} wrap="nowrap">
                    <Text c="dimmed" ff="monospace" size="xs" truncate="end">
                        {address}
                    </Text>
                    <Tooltip label="Скопировать адрес" withArrow>
                        <ActionIcon
                            color="gray"
                            onClick={() => {
                                void navigator.clipboard?.writeText(address)
                                notifications.show({ color: 'teal', message: 'Адрес скопирован' })
                            }}
                            size="xs"
                            variant="subtle"
                        >
                            <TbCopy size={12} />
                        </ActionIcon>
                    </Tooltip>
                </Group>
            </Box>
        </Group>
    )
}

/** Провайдер ноды — значок и имя. */
export function NodeProvider({ node }: { node: TNode }) {
    if (!node.provider) {
        return (
            <Text c="dimmed" size="sm">
                Провайдер не указан
            </Text>
        )
    }
    return (
        <Group gap={8} wrap="nowrap">
            <WaveProviderAvatar
                provider={{
                    uuid: node.provider.uuid,
                    name: node.provider.name,
                    faviconLink: node.provider.faviconLink ?? null
                }}
                size={22}
            />
            <Text size="sm" truncate="end">
                {node.provider.name}
            </Text>
        </Group>
    )
}

/** Сведения столбцом. */
export function NodeFacts({ node, skip = [] }: { node: TNode; skip?: string[] }) {
    return (
        <Stack gap={0}>
            {nodeFacts(node as never)
                .filter((fact) => !skip.includes(fact.label))
                .map((fact) => (
                    <Group
                        gap="md"
                        justify="space-between"
                        key={fact.label}
                        py={7}
                        style={{ borderTop: '1px solid var(--mantine-color-dark-5)' }}
                        wrap="nowrap"
                    >
                        <Text c="dimmed" size="sm" style={{ flexShrink: 0 }}>
                            {fact.label}
                        </Text>
                        <Text c="white" fw={500} size="sm" ta="right" truncate="end">
                            {fact.value}
                        </Text>
                    </Group>
                ))}
        </Stack>
    )
}

const ACTIONS = [
    { label: 'Перезапуск', Icon: TbRefresh, color: 'teal' },
    { label: 'Терминал', Icon: TbTerminal2, color: 'gray' },
    { label: 'Сессии', Icon: TbUsers, color: 'gray' },
    { label: 'Трафик', Icon: TbChartBar, color: 'gray' },
    { label: 'Хосты', Icon: TbPlugConnected, color: 'gray' },
    { label: 'Обслуживание', Icon: TbTool, color: 'yellow' },
    { label: 'Выключить', Icon: TbPower, color: 'red' }
] as const

/** Действия с нодой: столбцом кнопок, рядом кнопок или значками. */
export function NodeActions({ layout }: { layout: 'icons' | 'row' | 'stack' }) {
    if (layout === 'icons') {
        return (
            <Group gap={6} wrap="nowrap">
                {ACTIONS.map((action) => (
                    <Tooltip key={action.label} label={action.label} withArrow>
                        <ActionIcon
                            color={action.color}
                            onClick={() => demo(action.label)}
                            size="input-sm"
                            variant="soft"
                        >
                            <action.Icon size={18} />
                        </ActionIcon>
                    </Tooltip>
                ))}
            </Group>
        )
    }
    if (layout === 'row') {
        return (
            <Group gap={6}>
                {ACTIONS.map((action) => (
                    <Button
                        color={action.color}
                        key={action.label}
                        leftSection={<action.Icon size={15} />}
                        onClick={() => demo(action.label)}
                        size="xs"
                        variant="light"
                    >
                        {action.label}
                    </Button>
                ))}
            </Group>
        )
    }
    return (
        <SimpleGrid cols={2} spacing={6}>
            {ACTIONS.map((action) => (
                <Button
                    color={action.color}
                    justify="flex-start"
                    key={action.label}
                    leftSection={<action.Icon size={15} />}
                    onClick={() => demo(action.label)}
                    px={10}
                    size="xs"
                    variant="light"
                >
                    {action.label}
                </Button>
            ))}
        </SimpleGrid>
    )
}

/** Плитки показателей «сейчас». */
export function NodeNowTiles({ cols = 4, node }: { cols?: number; node: TNode }) {
    const facts = nodeFacts(node as never)
    const pick = (label: string) => facts.find((fact) => fact.label === label)?.value ?? '—'
    const tiles = [
        { label: 'Онлайн', value: String(node.usersOnline ?? 0) },
        { label: 'Нагрузка на ядро', value: pick('Нагрузка на ядро') },
        { label: 'Память', value: pick('Память').split(' из ')[0] },
        { label: 'Без перезагрузки', value: pick('Работает без перезагрузки') }
    ]
    return (
        <SimpleGrid cols={cols} spacing="xs">
            {tiles.map((tile) => (
                <Card key={tile.label} p="sm" withBorder>
                    <Text c="dimmed" size="xs">
                        {tile.label}
                    </Text>
                    <Text c="white" fw={700} size="lg" truncate="end">
                        {tile.value}
                    </Text>
                </Card>
            ))}
        </SimpleGrid>
    )
}

/** Вкладка «Обзор»: показатели сейчас и графики. */
export function TabOverview({ node, tiles = true }: { node: TNode; tiles?: boolean }) {
    const [period, setPeriod] = useState<TWaveMetricsPeriod>('24h')
    const { data: points, isLoading } = useGetWaveNodeMetrics(node.uuid, period)
    return (
        <Stack gap="md">
            {tiles && <NodeNowTiles node={node} />}
            <WaveNodeMetricsWidget
                isLoading={isLoading}
                onPeriod={setPeriod}
                period={period}
                points={points ?? []}
            />
        </Stack>
    )
}

/** Вкладка «События». */
export function TabEvents({ node }: { node: TNode }) {
    return <WaveNodeEvents nodeUuid={node.uuid} />
}

function Section({ children, title }: { children: ReactNode; title: string }) {
    return (
        <Card p="md" withBorder>
            <Text c="dimmed" fw={600} mb="sm" size="xs" tt="uppercase">
                {title}
            </Text>
            <Stack gap="sm">{children}</Stack>
        </Card>
    )
}

/** Вкладка «Настройки»: форма Ремны, разложенная по разделам (в витрине не сохраняет). */
export function TabSettings({ node }: { node: TNode }) {
    const { data: profiles } = useGetConfigProfiles()
    const { data: providers } = useGetInfraProviders()
    const profile = profiles?.configProfiles.find(
        (item) => item.uuid === node.configProfile.activeConfigProfileUuid
    )
    return (
        <Stack gap="md">
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                <Section title="Подключение">
                    <TextInput defaultValue={node.name} label="Название" />
                    <Group gap="sm" grow>
                        <TextInput defaultValue={node.address} label="Адрес" />
                        <NumberInput
                            defaultValue={node.port ?? undefined}
                            hideControls
                            label="Порт"
                        />
                    </Group>
                    <TextInput
                        defaultValue={node.proxyUrl ?? ''}
                        label="Прокси"
                        placeholder="Не используется"
                    />
                </Section>
                <Section title="Ядро">
                    <Select
                        data={(profiles?.configProfiles ?? []).map((item) => ({
                            value: item.uuid,
                            label: item.name
                        }))}
                        defaultValue={node.configProfile.activeConfigProfileUuid}
                        label="Профиль"
                    />
                    <MultiSelect
                        data={(profile?.inbounds ?? []).map((inbound) => ({
                            value: inbound.uuid,
                            label: inbound.tag
                        }))}
                        defaultValue={node.configProfile.activeInbounds.map(
                            (inbound) => inbound.uuid
                        )}
                        label="Инбаунды"
                    />
                </Section>
                <Section title="Трафик">
                    <Switch
                        defaultChecked={node.isTrafficTrackingActive}
                        label="Считать трафик ноды"
                    />
                    <Group gap="sm" grow>
                        <NumberInput
                            defaultValue={
                                node.trafficLimitBytes
                                    ? Math.round(node.trafficLimitBytes / 1024 ** 3)
                                    : undefined
                            }
                            hideControls
                            label="Лимит, ГБ"
                            placeholder="Без лимита"
                        />
                        <NumberInput
                            defaultValue={node.trafficResetDay ?? undefined}
                            hideControls
                            label="День сброса"
                        />
                    </Group>
                    <NumberInput
                        defaultValue={node.consumptionMultiplier}
                        decimalScale={2}
                        hideControls
                        label="Множитель расхода"
                    />
                </Section>
                <Section title="Учёт">
                    <Select
                        data={(providers?.providers ?? []).map((item) => ({
                            value: item.uuid,
                            label: item.name
                        }))}
                        defaultValue={node.providerUuid}
                        label="Провайдер"
                        placeholder="Не указан"
                    />
                    <TagsInput defaultValue={node.tags} label="Теги" />
                    <Textarea autosize defaultValue={node.note ?? ''} label="Заметка" minRows={2} />
                </Section>
            </SimpleGrid>
        </Stack>
    )
}

/** Вкладка «Мониторинг»: свои пороги ноды и обслуживание. */
export function TabMonitoring() {
    const [own, setOwn] = useState(false)
    const [maintenance, setMaintenance] = useState<'off' | 'on'>('off')
    return (
        <Stack gap="md">
            <Card p="md" withBorder>
                <Group justify="space-between" mb="xs" wrap="nowrap">
                    <Box>
                        <Text fw={600}>Обслуживание</Text>
                        <Text c="dimmed" size="xs">
                            На время работ панель не шлёт тревог и не открывает событий; по
                            окончании нода вернётся сама.
                        </Text>
                    </Box>
                    <ThemeIcon
                        color={maintenance === 'on' ? 'yellow' : 'gray'}
                        size="lg"
                        variant="soft"
                    >
                        <TbPlayerPause size={18} />
                    </ThemeIcon>
                </Group>
                <Group gap="sm" wrap="wrap">
                    <SegmentedControl
                        data={[
                            { value: '30', label: '30 мин' },
                            { value: '60', label: '1 час' },
                            { value: '180', label: '3 часа' },
                            { value: 'manual', label: 'До отмены' }
                        ]}
                        defaultValue="60"
                    />
                    <Switch defaultChecked label="Убрать ноду из подписок на это время" />
                    <Button
                        color={maintenance === 'on' ? 'gray' : 'yellow'}
                        ml="auto"
                        onClick={() => setMaintenance(maintenance === 'on' ? 'off' : 'on')}
                        variant="light"
                    >
                        {maintenance === 'on'
                            ? 'Закончить обслуживание'
                            : 'Поставить на обслуживание'}
                    </Button>
                </Group>
            </Card>
            <Card p="md" withBorder>
                <Group justify="space-between" mb="xs" wrap="nowrap">
                    <Box>
                        <Text fw={600}>Свои пороги для этой ноды</Text>
                        <Text c="dimmed" size="xs">
                            Выключено — действуют общие пороги из настроек «Мониторинг».
                        </Text>
                    </Box>
                    <Switch
                        checked={own}
                        onChange={(event) => setOwn(event.currentTarget.checked)}
                        size="md"
                    />
                </Group>
                <WaveRows valueWidth={240}>
                    <WaveCheckRow
                        description="Средняя за 1 минуту на одно ядро"
                        title="Нагрузка на ядро"
                        toggle={<Switch defaultChecked disabled={!own} />}
                        value={
                            <WaveNumberField
                                disabled={!own}
                                label="Нагрузка"
                                max={10}
                                min={0.5}
                                onChange={() => undefined}
                                step={0.1}
                                unit="на ядро"
                                value={1.5}
                                decimal
                            />
                        }
                    />
                    <WaveCheckRow
                        description="Занято памяти"
                        title="Память"
                        toggle={<Switch defaultChecked disabled={!own} />}
                        value={
                            <WaveNumberField
                                disabled={!own}
                                label="Память"
                                max={100}
                                min={50}
                                onChange={() => undefined}
                                unit="%"
                                value={90}
                            />
                        }
                    />
                    <WaveCheckRow
                        description="Ширина канала сервера и порог загрузки"
                        title="Канал"
                        toggle={<Switch defaultChecked disabled={!own} />}
                        value={
                            <WaveNumberField
                                disabled={!own}
                                label="Канал"
                                max={100000}
                                min={10}
                                onChange={() => undefined}
                                unit="Мбит/с"
                                value={1000}
                            />
                        }
                    />
                    <WaveCheckRow
                        description="Онлайн упал от обычного уровня"
                        title="Падение онлайна"
                        toggle={<Switch defaultChecked disabled={!own} />}
                        value={
                            <WaveNumberField
                                disabled={!own}
                                label="Падение"
                                max={100}
                                min={10}
                                onChange={() => undefined}
                                unit="%"
                                value={80}
                            />
                        }
                    />
                </WaveRows>
            </Card>
        </Stack>
    )
}

/** Вкладка «Оплата»: оплаты ноды из биллинга, продление — настоящее окно. */
export function TabBilling({ node }: { node: TNode }) {
    const items = useNodePayments(node.uuid)
    const { data: summary } = useGetWaveBillingSummary()
    const [extending, setExtending] = useState<null | TWaveBillingItem>(null)
    const [now] = useState(() => Date.now())
    return (
        <Stack gap="md">
            {items.length === 0 ? (
                <Card p="xl" style={{ borderStyle: 'dashed' }} withBorder>
                    <Stack align="center" gap="xs">
                        <Text c="dimmed" size="sm">
                            У этой ноды нет оплат в биллинге.
                        </Text>
                        <Button
                            color="teal"
                            onClick={() => demo('Добавить оплату')}
                            size="xs"
                            variant="light"
                        >
                            Добавить оплату этой ноды
                        </Button>
                    </Stack>
                </Card>
            ) : (
                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                    {items.map((item) => (
                        <WaveBillingCard
                            item={item}
                            key={item.id}
                            now={now}
                            onArchive={() => demo('В архив')}
                            onDelete={() => demo('Удалить')}
                            onEdit={() => demo('Изменить')}
                            onExtend={() => setExtending(item)}
                            onHistory={() => demo('История оплат')}
                        />
                    ))}
                </SimpleGrid>
            )}
            <Group gap="xs">
                <Text c="dimmed" size="xs">
                    Провайдер:
                </Text>
                <NodeProvider node={node} />
            </Group>
            <WaveBillingExtendModal
                item={extending}
                onClose={() => setExtending(null)}
                opened={extending !== null}
                rateDate={summary?.rates.date}
            />
        </Stack>
    )
}

/** Содержимое вкладки по имени. */
export function TabContent({ node, tab, tiles }: { node: TNode; tab: TNodeTab; tiles?: boolean }) {
    switch (tab) {
        case 'overview':
            return <TabOverview node={node} tiles={tiles} />
        case 'events':
            return <TabEvents node={node} />
        case 'settings':
            return <TabSettings node={node} />
        case 'monitoring':
            return <TabMonitoring />
        default:
            return <TabBilling node={node} />
    }
}
