import {
    ActionIcon,
    Badge,
    Box,
    Button,
    Card,
    Group,
    List,
    Modal,
    Popover,
    SegmentedControl,
    Select,
    Stack,
    Switch,
    Table,
    Text,
    ThemeIcon,
    Tooltip
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { ReactNode, useState } from 'react'
import { IconType } from 'react-icons'
import { TbInfoCircle, TbRadar, TbSettings } from 'react-icons/tb'

import {
    TWaveScenarioRow,
    TWaveScenarioSettings,
    TWaveScenarioStep,
    TWaveScenarioTrigger
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { useIsMobile } from '@shared/hooks'

import { StepSettings } from './scenario-steps'
import {
    CHECK_CELL,
    checkDoneHint,
    checkHostAbout,
    guardHint,
    holdOptions,
    stepMeta,
    triggerMeta
} from './scenario.texts'

/**
 * Wave: таблица «событие × шаг» (вариант В «Таблица реакций»). Слева направо: сначала проверки (Check-Host — сам,
 * по ключу — по желанию), потом действия. Настройки шага — значком в заголовке столбца (только на странице
 * «Сценарии»: они общие для всех нод). Строки ноды — «Как у всех» (видно общее, менять нельзя) или «Своё».
 */

export type TScenarioMatrix = Record<TWaveScenarioTrigger, TWaveScenarioRow>

interface IStepsContext {
    dpi: { connected: boolean; keyUser: boolean }
    onSettings?: (next: TWaveScenarioSettings) => void
    /** Имя хоста для примера под настройками имени. */
    sample: string
    settings: TWaveScenarioSettings
}

function HeadPopover({
    children,
    color,
    compact,
    Icon,
    label,
    settings
}: {
    children: ReactNode
    color: string
    /** Узкое место (окно ноды): подпись переносится. */
    compact?: boolean
    Icon: IconType
    label: string
    /** Значок настроек (шестерёнка) или пояснения (i). */
    settings: boolean
}) {
    const popover = (
        <Popover position="bottom" shadow="md" width={350} withinPortal>
            <Popover.Target>
                <ActionIcon
                    aria-label={
                        settings
                            ? `${tr('Set up', 'Настроить')}: ${label}`
                            : `${tr('What is it', 'Что это')}: ${label}`
                    }
                    color="gray"
                    size="sm"
                    variant="subtle"
                >
                    {settings ? <TbSettings size={14} /> : <TbInfoCircle size={14} />}
                </ActionIcon>
            </Popover.Target>
            <Popover.Dropdown p="sm">{children}</Popover.Dropdown>
        </Popover>
    )
    const icon = (
        <ThemeIcon color={color} radius="md" size={24} style={{ flexShrink: 0 }} variant="light">
            <Icon size={14} />
        </ThemeIcon>
    )
    // Узко (окно ноды): значок сверху, подпись под ним — столбцы заметно уже.
    if (compact)
        return (
            <Stack align="center" gap={4}>
                {icon}
                <Group gap={2} justify="center" wrap="nowrap">
                    <Text c="white" fw={600} fz={12.5} lh={1.25} ta="center">
                        {label}
                    </Text>
                    {popover}
                </Group>
            </Stack>
        )
    return (
        <Group gap={6} justify="center" wrap="nowrap">
            {icon}
            <Text c="white" fw={600} fz={13} style={{ whiteSpace: 'nowrap' }}>
                {label}
            </Text>
            {popover}
        </Group>
    )
}

/** Пояснение Check-Host: когда он идёт сам и что значит защита. */
export function CheckHostAbout() {
    const about = checkHostAbout()
    return (
        <Stack gap="xs">
            <Text c="white" fw={600} fz="sm">
                {about.title}
            </Text>
            <Text c="dimmed" fz={12.5}>
                {about.hint}
            </Text>
            <List c="gray.3" fz={12.5} spacing={2}>
                {about.when.map((line) => (
                    <List.Item key={line}>{line}</List.Item>
                ))}
            </List>
            <Text c="gray.3" fz={12.5}>
                {about.guard}
            </Text>
        </Stack>
    )
}

function StepHead({
    compact,
    context,
    step
}: {
    compact?: boolean
    context: IStepsContext
    step: ReturnType<typeof stepMeta>[number]
}) {
    const editable = !!context.onSettings && step.value !== 'disable'
    return (
        <HeadPopover
            color={step.color}
            compact={compact}
            Icon={step.Icon}
            label={step.short}
            settings={editable}
        >
            <Stack gap="xs">
                <Text c="white" fw={600} fz="sm">
                    {step.title}
                </Text>
                <Text c="dimmed" fz={12.5}>
                    {step.hint}
                </Text>
                {context.onSettings ? (
                    <StepSettings
                        dpi={context.dpi}
                        onChange={context.onSettings}
                        sample={context.sample}
                        settings={context.settings}
                        step={step.value}
                    />
                ) : (
                    step.value !== 'disable' && (
                        <Text c="dimmed" fz={12}>
                            {tr(
                                'The step settings are common for all nodes — on the «Scenarios» page.',
                                'Настройки шага — общие для всех нод, на странице «Сценарии».'
                            )}
                        </Text>
                    )
                )}
            </Stack>
        </HeadPopover>
    )
}

/** Ячейка Check-Host: защита (переключатель), «проверен» (по нему событие и открылось) или прочерк. */
function CheckHostCell({
    current,
    locked,
    onToggle,
    trigger
}: {
    current: TWaveScenarioRow
    locked: boolean
    onToggle: (value: boolean) => void
    trigger: TWaveScenarioTrigger
}) {
    const kind = CHECK_CELL[trigger]
    if (kind === 'none')
        return (
            <Tooltip
                label={tr(
                    'Check-Host is not needed for an overload — the port has nothing to do with it',
                    'При перегрузке Check-Host не нужен — порт тут ни при чём'
                )}
            >
                <Text c="dimmed" fz="sm">
                    —
                </Text>
            </Tooltip>
        )
    if (kind === 'done')
        return (
            <Tooltip label={checkDoneHint(trigger)} multiline w={300}>
                <Badge
                    color="cyan"
                    leftSection={<TbRadar size={12} />}
                    radius="sm"
                    style={{ textTransform: 'none' }}
                    variant="light"
                >
                    {tr('checked', 'проверен')}
                </Badge>
            </Tooltip>
        )
    return (
        <Tooltip label={guardHint()} multiline w={300}>
            <Box style={locked ? { pointerEvents: 'none', opacity: 0.45 } : undefined}>
                <Switch
                    aria-label={tr(
                        'Node is not responding: Check-Host guard',
                        'Нода не на связи: защита Check-Host'
                    )}
                    checked={current.guard}
                    color="cyan"
                    label={tr('guard', 'защита')}
                    onChange={(event) => onToggle(event.currentTarget.checked)}
                    size="sm"
                    tabIndex={locked ? -1 : undefined}
                />
            </Box>
        </Tooltip>
    )
}

/** Все шаги настроек — на телефоне одним окном (заголовки столбцов там не помещаются). */
function StepsModal({ context }: { context: IStepsContext }) {
    const [opened, setOpened] = useState(false)
    if (!context.onSettings) return null
    return (
        <>
            <Button
                color="gray"
                leftSection={<TbSettings size={15} />}
                onClick={() => setOpened(true)}
                variant="light"
            >
                {tr('Step settings', 'Настройки шагов')}
            </Button>
            <Modal
                fullScreen
                onClose={() => setOpened(false)}
                opened={opened}
                title={
                    <Text c="white" fw={700}>
                        {tr('Step settings', 'Настройки шагов')}
                    </Text>
                }
            >
                <Stack gap="lg">
                    <CheckHostAbout />
                    {stepMeta()
                        .filter((step) => step.value !== 'disable')
                        .map((step) => (
                            <Stack gap="xs" key={step.value}>
                                <Group gap={8} wrap="nowrap">
                                    <ThemeIcon
                                        color={step.color}
                                        radius="md"
                                        size={24}
                                        variant="light"
                                    >
                                        <step.Icon size={14} />
                                    </ThemeIcon>
                                    <Text c="white" fw={600} fz="sm">
                                        {step.title}
                                    </Text>
                                </Group>
                                <Text c="dimmed" fz={12.5}>
                                    {step.hint}
                                </Text>
                                <StepSettings
                                    dpi={context.dpi}
                                    onChange={
                                        context.onSettings as (next: TWaveScenarioSettings) => void
                                    }
                                    sample={context.sample}
                                    settings={context.settings}
                                    step={step.value}
                                />
                            </Stack>
                        ))}
                </Stack>
            </Modal>
        </>
    )
}

export function ScenarioMatrix({
    base,
    compact,
    context,
    inherit,
    matrix,
    onChange,
    readOnly
}: {
    /** Общая таблица — для строк «Как у всех». */
    base?: TScenarioMatrix
    /** Узкое место (вкладка окна ноды): без пояснений под событием, подписи столбцов переносятся. */
    compact?: boolean
    context: IStepsContext
    /** Строки ноды: true — «Как у всех». Нет — общая таблица. */
    inherit?: Partial<Record<TWaveScenarioTrigger, boolean>>
    matrix: TScenarioMatrix
    onChange: (trigger: TWaveScenarioTrigger, next: null | TWaveScenarioRow) => void
    readOnly?: boolean
}) {
    const isMobile = useIsMobile()
    const triggers = triggerMeta()
    const steps = stepMeta()
    const holds = holdOptions()
    const view = (trigger: TWaveScenarioTrigger) =>
        inherit && base && inherit[trigger] ? base[trigger] : matrix[trigger]
    const locked = (trigger: TWaveScenarioTrigger) =>
        readOnly || Boolean(inherit && inherit[trigger])
    // Строка «как у всех»: значения видны как есть (включено — цветом), но здесь не меняются.
    const lockStyle = (trigger: TWaveScenarioTrigger) =>
        locked(trigger) ? { pointerEvents: 'none' as const, opacity: 0.45 } : undefined
    const mode = (trigger: TWaveScenarioTrigger) =>
        inherit && !readOnly ? (
            <SegmentedControl
                data={[
                    { value: 'base', label: tr('Like all', 'Как у всех') },
                    { value: 'own', label: tr('Own', 'Своё') }
                ]}
                onChange={(value) =>
                    onChange(trigger, value === 'base' ? null : { ...view(trigger) })
                }
                size="xs"
                value={inherit[trigger] ? 'base' : 'own'}
            />
        ) : inherit && !inherit[trigger] ? (
            <Badge color="cyan" radius="sm" size="xs" variant="light">
                {tr('own', 'своё')}
            </Badge>
        ) : null
    const setStep = (trigger: TWaveScenarioTrigger, step: TWaveScenarioStep, value: boolean) => {
        const current = view(trigger)
        onChange(trigger, { ...current, steps: { ...current.steps, [step]: value } })
    }
    const setGuard = (trigger: TWaveScenarioTrigger, value: boolean) =>
        onChange(trigger, { ...view(trigger), guard: value })
    const setHold = (trigger: TWaveScenarioTrigger, value: null | string) =>
        onChange(trigger, { ...view(trigger), hold: Number(value ?? 0) })
    const holdSelect = (trigger: TWaveScenarioTrigger, width?: number) => (
        <Select
            allowDeselect={false}
            aria-label={tr('Wait', 'Ждать')}
            data={
                holds.some((item) => item.value === String(view(trigger).hold))
                    ? holds
                    : [
                          ...holds,
                          {
                              value: String(view(trigger).hold),
                              label: `${view(trigger).hold} ${tr('min', 'мин')}`
                          }
                      ]
            }
            disabled={locked(trigger)}
            onChange={(value) => setHold(trigger, value)}
            size="xs"
            value={String(view(trigger).hold)}
            w={width ?? (compact ? 92 : undefined)}
        />
    )

    if (isMobile)
        return (
            <Stack gap="xs">
                <StepsModal context={context} />
                {triggers.map((trigger) => {
                    const current = view(trigger.value)
                    const cell = CHECK_CELL[trigger.value]
                    return (
                        <Card key={trigger.value} p="sm" withBorder>
                            <Stack gap="xs">
                                <Group gap="xs" justify="space-between" wrap="nowrap">
                                    <Group gap={8} miw={0} wrap="nowrap">
                                        <trigger.Icon size={17} style={{ flexShrink: 0 }} />
                                        <Text c="white" fw={600} fz="sm">
                                            {trigger.title}
                                        </Text>
                                    </Group>
                                    {holdSelect(trigger.value, 100)}
                                </Group>
                                {mode(trigger.value)}
                                <Text c="dimmed" fw={600} fz={11} tt="uppercase">
                                    {tr('First check', 'Сначала проверить')}
                                </Text>
                                {cell === 'guard' && (
                                    <Switch
                                        checked={current.guard}
                                        color="cyan"
                                        description={tr(
                                            'Only the link between the panel and the node is lost — users connect.',
                                            'Пропала только связь панели с нодой — пользователи подключаются.'
                                        )}
                                        label={tr(
                                            'Check-Host: the port opens from Russia — do not touch the hosts',
                                            'Check-Host: порт из России открыт — хосты не трогать'
                                        )}
                                        onChange={(event) =>
                                            setGuard(trigger.value, event.currentTarget.checked)
                                        }
                                        size="sm"
                                        style={lockStyle(trigger.value)}
                                        tabIndex={locked(trigger.value) ? -1 : undefined}
                                    />
                                )}
                                {cell === 'done' && (
                                    <Group align="flex-start" gap={8} wrap="nowrap">
                                        <ThemeIcon color="cyan" size={22} variant="light">
                                            <TbRadar size={13} />
                                        </ThemeIcon>
                                        <Text c="dimmed" fz={12.5}>
                                            {checkDoneHint(trigger.value)}
                                        </Text>
                                    </Group>
                                )}
                                {cell === 'none' && (
                                    <Text c="dimmed" fz={12.5}>
                                        {tr(
                                            'Check-Host is not needed — the port has nothing to do with it.',
                                            'Check-Host не нужен — порт тут ни при чём.'
                                        )}
                                    </Text>
                                )}
                                {steps.map((step) => (
                                    <Box key={step.value}>
                                        {step.value === 'reserve' && (
                                            <Text c="dimmed" fw={600} fz={11} mb={8} tt="uppercase">
                                                {tr('Then do', 'Потом сделать')}
                                            </Text>
                                        )}
                                        <Switch
                                            checked={current.steps[step.value]}
                                            color={step.color}
                                            label={step.title}
                                            onChange={(event) =>
                                                setStep(
                                                    trigger.value,
                                                    step.value,
                                                    event.currentTarget.checked
                                                )
                                            }
                                            size="sm"
                                            style={lockStyle(trigger.value)}
                                            tabIndex={locked(trigger.value) ? -1 : undefined}
                                        />
                                    </Box>
                                ))}
                            </Stack>
                        </Card>
                    )
                })}
            </Stack>
        )

    const groupHead = (label: string, span: number) => (
        <Table.Th colSpan={span} pb={4} ta="center">
            <Text c="dimmed" fw={600} fz={11} tt="uppercase">
                {label}
            </Text>
        </Table.Th>
    )

    return (
        <Table.ScrollContainer minWidth={compact ? 760 : 920}>
            <Table highlightOnHover verticalSpacing="sm">
                <Table.Thead>
                    <Table.Tr>
                        <Table.Th rowSpan={2}>{tr('Event', 'Событие')}</Table.Th>
                        <Table.Th rowSpan={2} w={compact ? 100 : 110}>
                            {tr('Wait', 'Ждать')}
                        </Table.Th>
                        {groupHead(tr('First check', 'Сначала проверить'), 2)}
                        {groupHead(tr('Then do', 'Потом сделать'), 3)}
                    </Table.Tr>
                    <Table.Tr>
                        <Table.Th ta="center">
                            <HeadPopover
                                color="cyan"
                                compact={compact}
                                Icon={TbRadar}
                                label="Check-Host"
                                settings={false}
                            >
                                <CheckHostAbout />
                            </HeadPopover>
                        </Table.Th>
                        {steps.map((step) => (
                            <Table.Th key={step.value} ta="center">
                                <StepHead compact={compact} context={context} step={step} />
                            </Table.Th>
                        ))}
                    </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                    {triggers.map((trigger) => {
                        const current = view(trigger.value)
                        return (
                            <Table.Tr key={trigger.value}>
                                <Table.Td>
                                    <Stack gap={4}>
                                        <Group gap={8} wrap="nowrap">
                                            <trigger.Icon
                                                color="var(--mantine-color-dimmed)"
                                                size={17}
                                                style={{ flexShrink: 0 }}
                                            />
                                            <Stack gap={0}>
                                                <Text c="white" fw={500} fz="sm">
                                                    {trigger.title}
                                                </Text>
                                                {!compact && (
                                                    <Text c="dimmed" fz={12}>
                                                        {trigger.hint}
                                                    </Text>
                                                )}
                                            </Stack>
                                        </Group>
                                        {mode(trigger.value)}
                                    </Stack>
                                </Table.Td>
                                <Table.Td>{holdSelect(trigger.value)}</Table.Td>
                                <Table.Td>
                                    <Group justify="center">
                                        <CheckHostCell
                                            current={current}
                                            locked={locked(trigger.value)}
                                            onToggle={(value) => setGuard(trigger.value, value)}
                                            trigger={trigger.value}
                                        />
                                    </Group>
                                </Table.Td>
                                {steps.map((step) => (
                                    <Table.Td key={step.value}>
                                        <Group justify="center">
                                            <Switch
                                                aria-label={`${trigger.title}: ${step.title}`}
                                                checked={current.steps[step.value]}
                                                color={step.color}
                                                onChange={(event) =>
                                                    setStep(
                                                        trigger.value,
                                                        step.value,
                                                        event.currentTarget.checked
                                                    )
                                                }
                                                style={lockStyle(trigger.value)}
                                                tabIndex={locked(trigger.value) ? -1 : undefined}
                                            />
                                        </Group>
                                    </Table.Td>
                                ))}
                            </Table.Tr>
                        )
                    })}
                </Table.Tbody>
            </Table>
        </Table.ScrollContainer>
    )
}
