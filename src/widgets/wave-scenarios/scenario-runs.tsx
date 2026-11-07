import {
    Anchor,
    Badge,
    Box,
    Button,
    Card,
    Collapse,
    Drawer,
    Group,
    Loader,
    Stack,
    Text,
    ThemeIcon,
    UnstyledButton
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { waveEventPath } from '@widgets/wave-events/wave-event-row'
import { dayLabel, timeLabel } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'
import {
    TbArrowBackUp,
    TbChevronDown,
    TbChevronRight,
    TbExternalLink,
    TbRadar
} from 'react-icons/tb'
import { Link } from 'react-router'

import {
    TWaveScenarioRun,
    TWaveScenarioRunStep,
    useGetWaveScenarioRuns
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { useIsMobile } from '@shared/hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

import { outcomeView, runStepText, stepMeta, toneColor, triggerTitle } from './scenario.texts'

/** Wave: журнал попыток сценариев — строка «время · нода · событие · итог», нажатие раскрывает шаги. */

const stepIcon = (step: TWaveScenarioRunStep['step']) =>
    step === 'restore'
        ? TbArrowBackUp
        : step === 'check'
          ? TbRadar
          : (stepMeta().find((item) => item.value === step)?.Icon ?? TbRadar)

/** Шаги попытки строками: значок итога, «Подпись: суть», подробности, ссылка. */
export function RunSteps({ run }: { run: TWaveScenarioRun }) {
    return (
        <Stack gap={6}>
            {run.steps.map((step, index) => {
                const Icon = stepIcon(step.step)
                const text = runStepText(step)
                return (
                    <Group align="flex-start" gap={8} key={index} wrap="nowrap">
                        <ThemeIcon
                            color={toneColor(step.tone)}
                            radius="xl"
                            size={20}
                            style={{ flexShrink: 0 }}
                            variant="light"
                        >
                            <Icon size={12} />
                        </ThemeIcon>
                        <Stack gap={0} miw={0}>
                            <Text c="gray.3" fz={13} lh={1.4}>
                                <Text c="white" component="span" fw={600} fz={13}>
                                    {text.label}:
                                </Text>{' '}
                                {text.text}
                            </Text>
                            {text.detail && (
                                <Text c="dimmed" fz={12} lh={1.4}>
                                    {text.detail}
                                </Text>
                            )}
                            {text.link && (
                                <Anchor component={Link} fz={12} to={text.link.to}>
                                    {text.link.label}
                                </Anchor>
                            )}
                        </Stack>
                    </Group>
                )
            })}
            {run.steps.length === 0 && (
                <Text c="dimmed" fz={12.5}>
                    {tr('Waits for its time', 'Ждёт своего срока')} · {timeLabel(run.dueAt, true)}
                </Text>
            )}
        </Stack>
    )
}

/** Строка попытки: время, нода, событие, итог; нажатие раскрывает шаги. */
export function RunRow({ run, withNode = true }: { run: TWaveScenarioRun; withNode?: boolean }) {
    const isMobile = useIsMobile()
    const [open, setOpen] = useState(false)
    const outcome = outcomeView(run)
    const badge = (
        <Badge color={outcome.color} radius="sm" size="sm" variant="light">
            {outcome.label}
        </Badge>
    )
    const restored =
        run.restore === 'restored' ? (
            <Badge
                color="gray"
                leftSection={<TbArrowBackUp size={11} />}
                radius="sm"
                size="sm"
                variant="light"
            >
                {tr('restored', 'возвращено')}
            </Badge>
        ) : null
    return (
        <Box style={{ borderTop: '1px solid rgb(255 255 255 / 6%)' }}>
            <UnstyledButton onClick={() => setOpen((value) => !value)} px="sm" py={10} w="100%">
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    <Group gap="sm" miw={0} wrap="nowrap">
                        <Text c="dimmed" ff="monospace" fz={12.5} style={{ flexShrink: 0 }} w={44}>
                            {timeLabel(run.createdAt, false)}
                        </Text>
                        <Stack gap={0} miw={0}>
                            {withNode && (
                                <Text c="white" fw={500} fz="sm" truncate="end">
                                    {run.nodeName}
                                </Text>
                            )}
                            <Text
                                c={withNode ? 'dimmed' : 'white'}
                                fz={withNode ? 12 : 13}
                                truncate="end"
                            >
                                {triggerTitle(run.trigger)}
                                {run.rule.own ? ` · ${tr('own rules', 'свои правила')}` : ''}
                            </Text>
                            {/* На телефоне итог — третьей строкой: иначе он съедает имя ноды */}
                            {isMobile && (
                                <Group gap={6} mt={4}>
                                    {badge}
                                    {restored}
                                </Group>
                            )}
                        </Stack>
                    </Group>
                    <Group gap={6} style={{ flexShrink: 0 }} wrap="nowrap">
                        {!isMobile && restored}
                        {!isMobile && badge}
                        {open ? (
                            <TbChevronDown color="var(--mantine-color-dimmed)" size={15} />
                        ) : (
                            <TbChevronRight color="var(--mantine-color-dimmed)" size={15} />
                        )}
                    </Group>
                </Group>
            </UnstyledButton>
            <Collapse expanded={open}>
                <Stack gap={8} pb="sm" pl={{ base: 'sm', xs: 64 }} pr="sm">
                    <RunSteps run={run} />
                    <Anchor component={Link} fz={12.5} to={waveEventPath(run.incidentUuid)}>
                        <Group gap={4} wrap="nowrap">
                            {tr('Open the event', 'Открыть событие')}
                            <TbExternalLink size={13} />
                        </Group>
                    </Anchor>
                </Stack>
            </Collapse>
        </Box>
    )
}

/** Список попыток по дням. */
export function RunList({
    empty,
    runs,
    withNode = true
}: {
    empty?: string
    runs: TWaveScenarioRun[]
    withNode?: boolean
}) {
    if (!runs.length)
        return (
            <Text c="dimmed" fz="sm" p="md" ta="center">
                {empty ?? tr('Has not worked yet.', 'Пока не срабатывал.')}
            </Text>
        )
    const days = [...new Set(runs.map((run) => dayLabel(run.createdAt)))]
    return (
        <Stack gap="xs">
            {days.map((day) => (
                <Box key={day}>
                    <Text c="dimmed" fw={600} fz={11} mb={4} px="sm" tt="uppercase">
                        {day}
                    </Text>
                    <Card p={0} withBorder>
                        {runs
                            .filter((run) => dayLabel(run.createdAt) === day)
                            .map((run) => (
                                <RunRow key={run.uuid} run={run} withNode={withNode} />
                            ))}
                    </Card>
                </Box>
            ))}
        </Stack>
    )
}

const PAGE = 20

/** Весь журнал — сбоку, по 20 с «Показать ещё». */
export function RunsDrawer({
    node,
    onClose,
    opened
}: {
    node?: { name: string; uuid: string }
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    const [size, setSize] = useState(PAGE)
    const { data, isFetching } = useGetWaveScenarioRuns({
        enabled: opened,
        node: node?.uuid,
        start: 0,
        size
    })
    return (
        <Drawer
            onClose={onClose}
            opened={opened}
            position="right"
            size={isMobile ? '100%' : 'lg'}
            title={
                <Group gap={8}>
                    <Text c="white" fw={700}>
                        {tr('Scenario log', 'Журнал срабатываний')}
                    </Text>
                    {node && (
                        <Text c="dimmed" fz="sm">
                            · {node.name}
                        </Text>
                    )}
                </Group>
            }
        >
            {!data ? (
                <Group justify="center" py="xl">
                    <Loader color="cyan" type="dots" />
                </Group>
            ) : (
                <Stack gap="sm">
                    <RunList runs={data.items} withNode={!node} />
                    {data.total > data.items.length && (
                        <Button
                            color="gray"
                            loading={isFetching}
                            onClick={() => setSize((value) => value + PAGE)}
                            variant="subtle"
                        >
                            {tr('Show more', 'Показать ещё')}
                        </Button>
                    )}
                </Stack>
            )}
        </Drawer>
    )
}

export function NodeFlagName({ countryCode, name }: { countryCode?: string; name: string }) {
    return (
        <Group gap={6} miw={0} wrap="nowrap">
            <CountryFlag countryCode={countryCode} />
            <Text c="white" fw={500} fz="sm" truncate="end">
                {name}
            </Text>
        </Group>
    )
}
