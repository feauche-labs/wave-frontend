import {
    Badge,
    Box,
    Button,
    Card,
    Collapse,
    Group,
    SimpleGrid,
    Stack,
    Text,
    UnstyledButton
} from '@mantine/core'
import { nodesCount, plural, tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { Fragment, useState } from 'react'
import {
    TbAlertTriangle,
    TbCalendarTime,
    TbChevronDown,
    TbChevronRight,
    TbCoin,
    TbReceipt
} from 'react-icons/tb'

import { TDpiCheck } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'
import { isBoolean, useRemembered } from '@shared/hooks/use-remembered'
import { MetricCardShared } from '@shared/ui/metrics/metric-card'

import classes from '../dns/wave-dns.module.css'
import { IDpiNode } from './wave-dpi-new.modal'
import { DpiVerdictBadge, RegionBar } from './wave-dpi-parts'
import { DpiCheckRow, IDpiViewProps, lastByNode, unreachableCount } from './wave-dpi-rows'
import { checksLeft, everyLabel, usd } from './wave-dpi.texts'

/**
 * Wave: страница DPI Checker (как в nodeservice) — что проверяет сервис (сворачивается), итоги плитками, ноды с
 * последней проверкой и кнопкой «Проверить», список проверок (свои и с сайта / из бота) по 10.
 */

const STEP = 10

function DpiExplain() {
    // Открыто или свёрнуто — помнится после перезагрузки, как в nodeservice.
    const [open, setOpen] = useRemembered('wave-dpi-explain-open', false, isBoolean)
    const steps = [
        {
            title: tr('Step 1 · free', 'Шаг 1 · бесплатно'),
            head: tr('Is the node port open at all', 'Открыт ли порт ноды вообще'),
            text: tr(
                'Check-Host from servers of hosters in Russia and other countries — the node window, «Check › Address from Russia».',
                'Check-Host с серверов хостеров в России и других странах — окно ноды, «Проверить › Адрес из России».'
            )
        },
        {
            title: tr('Step 2 · DPI Checker · paid', 'Шаг 2 · DPI Checker · платно'),
            head: tr('Does it open at home providers', 'Открывается ли у домашних провайдеров'),
            text: tr(
                'Points at home providers in Russia — this page.',
                'Точки у домашних провайдеров в России — эта страница.'
            )
        },
        {
            title: tr('Step 3 · BS Checker · credits', 'Шаг 3 · BS Checker · кредиты'),
            head: tr('Does it pass mobile whitelists', 'Проходит ли белые списки мобильных'),
            text: tr(
                'For whitelist nodes at mobile operators. DPI Checker does not see mobile whitelists.',
                'Для нод белого списка у мобильных операторов. DPI Checker мобильные белые списки не видит.'
            )
        }
    ]
    return (
        <Card p={0}>
            <UnstyledButton onClick={() => setOpen((value) => !value)} px="md" py="sm" w="100%">
                <Group gap="sm" wrap="nowrap">
                    {open ? <TbChevronDown size={16} /> : <TbChevronRight size={16} />}
                    <Text c="white" fw={600}>
                        {tr('What DPI Checker checks', 'Что проверяет DPI Checker')}
                    </Text>
                </Group>
            </UnstyledButton>
            <Collapse expanded={open}>
                <SimpleGrid cols={{ base: 1, md: 3 }} pb="md" px="md" spacing="sm">
                    {steps.map((step) => (
                        <Stack className={classes.attention} gap={2} key={step.title}>
                            <Text c="cyan.4" fw={600} fz={12}>
                                {step.title}
                            </Text>
                            <Text c="white" fw={600} fz="sm">
                                {step.head}
                            </Text>
                            <Text c="dimmed" fz={12.5}>
                                {step.text}
                            </Text>
                        </Stack>
                    ))}
                </SimpleGrid>
            </Collapse>
        </Card>
    )
}

/** Нода строкой: на компьютере всё в одну строку, на телефоне — итог справа от имени, полоса и кнопка ниже. */
function NodeRow({
    check,
    node,
    onCheck,
    onOpenCheck
}: {
    check: TDpiCheck | undefined
    node: IDpiNode
    onCheck: () => void
    onOpenCheck: IDpiViewProps['onOpenCheck']
}) {
    const isMobile = useIsMobile()
    const name = (
        <Stack gap={0} miw={0}>
            <Text c="white" fw={600} fz="sm" truncate="end">
                {node.name}
            </Text>
            <Text c="dimmed" ff="monospace" fz={12}>
                {node.address}
            </Text>
        </Stack>
    )
    const verdict = check ? (
        <UnstyledButton onClick={() => onOpenCheck(check)} style={{ flexShrink: 0 }}>
            <DpiVerdictBadge check={check} />
        </UnstyledButton>
    ) : (
        <Badge
            color="gray"
            radius="sm"
            style={{ textTransform: 'none', flexShrink: 0 }}
            variant="outline"
        >
            {tr('Not checked', 'Не проверялась')}
        </Badge>
    )
    const button = (
        <Button color="gray" onClick={onCheck} size="xs" style={{ flexShrink: 0 }} variant="light">
            {tr('Check', 'Проверить')}
        </Button>
    )

    if (isMobile)
        return (
            <Stack gap={8} px={12} py={10}>
                <Group gap="sm" justify="space-between" wrap="nowrap">
                    {name}
                    {verdict}
                </Group>
                <Group gap="sm" justify="flex-end" wrap="nowrap">
                    {check && (
                        <Box style={{ flex: 1 }}>
                            <RegionBar check={check} width="100%" />
                        </Box>
                    )}
                    {button}
                </Group>
            </Stack>
        )

    return (
        <Group gap="sm" justify="space-between" px={12} py={10} wrap="nowrap">
            {name}
            <Group gap="md" style={{ flexShrink: 0 }} wrap="nowrap">
                {check && (
                    <>
                        <Text c="dimmed" fz={12}>
                            {when(Date.parse(check.createdAt))}
                        </Text>
                        <RegionBar check={check} />
                    </>
                )}
                {verdict}
                {button}
            </Group>
        </Group>
    )
}

export function WaveDpiView({ data, nodes, onNew, onOpenCheck }: IDpiViewProps) {
    const [shown, setShown] = useState(STEP)
    const last = lastByNode(data.checks)
    const left = checksLeft(data)
    const schedule = data.schedule

    return (
        <Stack gap="md">
            <DpiExplain />
            <SimpleGrid cols={{ base: 1, xs: 2, xl: 4 }} spacing="xs">
                <MetricCardShared
                    iconColor="teal"
                    IconComponent={TbCoin}
                    iconVariant="soft"
                    subtitle={
                        left !== null
                            ? `≈ ${plural(left, ['IP check', 'IP checks'], ['проверка IP', 'проверки IP', 'проверок IP'])}`
                            : undefined
                    }
                    title={tr('Balance', 'Баланс')}
                    value={usd(Number(data.balance))}
                />
                <MetricCardShared
                    iconColor="cyan"
                    IconComponent={TbReceipt}
                    iconVariant="soft"
                    subtitle={
                        data.month
                            ? tr(
                                  `spent ${usd(data.month.spent)}`,
                                  `потрачено ${usd(data.month.spent)}`
                              )
                            : undefined
                    }
                    title={tr('In 30 days', 'За 30 дней')}
                    value={data.month?.count ?? '—'}
                />
                <MetricCardShared
                    iconColor={unreachableCount(data.checks) ? 'red' : 'gray'}
                    IconComponent={TbAlertTriangle}
                    iconVariant="soft"
                    subtitle={tr('by the last check', 'по последней проверке')}
                    title={tr('Not reachable', 'Недоступны')}
                    value={unreachableCount(data.checks)}
                />
                <MetricCardShared
                    iconColor={schedule.enabled ? 'violet' : 'gray'}
                    IconComponent={TbCalendarTime}
                    iconVariant="soft"
                    subtitle={
                        schedule.enabled
                            ? `${nodesCount(schedule.nodes.length)} · ${everyLabel(schedule.minutes)}`
                            : (schedule.lastError ?? undefined)
                    }
                    title={tr('Auto checks', 'Автопроверки')}
                    value={schedule.enabled ? tr('on', 'вкл') : tr('off', 'выкл')}
                />
            </SimpleGrid>

            <Card p="xs">
                <Text c="white" fw={700} px="xs" py={6}>
                    {tr('Nodes', 'Ноды')}
                </Text>
                {nodes.map((node, index) => (
                    <Fragment key={node.uuid}>
                        {index > 0 && <div className={classes.divider} />}
                        <NodeRow
                            check={last.get(node.uuid)}
                            node={node}
                            onCheck={() => onNew({ nodeUuid: node.uuid })}
                            onOpenCheck={onOpenCheck}
                        />
                    </Fragment>
                ))}
            </Card>

            <Card p="xs">
                <Text c="white" fw={700} px="xs" py={6}>
                    {tr('Checks', 'Проверки')}
                </Text>
                {data.checks.length ? (
                    data.checks.slice(0, shown).map((check, index) => (
                        <Fragment key={check.id}>
                            {index > 0 && <div className={classes.divider} />}
                            <DpiCheckRow check={check} onOpen={() => onOpenCheck(check)} />
                        </Fragment>
                    ))
                ) : (
                    <Text c="dimmed" fz={13} px="xs" py="sm">
                        {tr('There were no checks yet.', 'Проверок пока не было.')}
                    </Text>
                )}
                {data.checks.length > shown && (
                    <Button
                        color="gray"
                        fullWidth
                        mt={4}
                        onClick={() => setShown((value) => value + STEP)}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('Show more', 'Показать ещё')}
                    </Button>
                )}
            </Card>
        </Stack>
    )
}
