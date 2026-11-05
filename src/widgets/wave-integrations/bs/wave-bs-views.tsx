import {
    ActionIcon,
    Alert,
    Badge,
    Box,
    Button,
    Card,
    Group,
    SegmentedControl,
    Skeleton,
    Stack,
    Text,
    ThemeIcon,
    Tooltip
} from '@mantine/core'
import { plural, tr } from '@widgets/wave-billing/wave-billing.texts'
import { ReactNode, useLayoutEffect } from 'react'
import { TbAlertTriangle, TbRefresh, TbRoute, TbShieldCheck } from 'react-icons/tb'

import { TBsAccount, TBsPoints, TBsRun } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'
import { useRemembered } from '@shared/hooks/use-remembered'

import { BsBridges, IBsBridgeActions } from './wave-bs-bridges'
import { BsRunList } from './wave-bs-runs'
import { credits } from './wave-bs.texts'

/**
 * Wave: страница BS Checker — две колонки, разделённые линией: слева проверка белых списков (форма и история), справа
 * мосты. Заголовки колонок остаются на виду при прокрутке; на телефоне — один раздел за раз, на виду остаётся
 * переключатель (раздел не выгружается: введённое в форме и идущая проверка не теряются).
 */

export interface IBsViewProps {
    account: null | TBsAccount
    bridgeActions: IBsBridgeActions
    /** Пришли проверять ноду (меню «Проверить» окна ноды) — на телефоне сразу раздел проверки. */
    focusCheck?: boolean
    /** Форма проверки. */
    form: ReactNode
    onOpenRun: (run: TBsRun) => void
    onRefreshPoints?: () => void
    onRetryRuns?: () => void
    points: null | TBsPoints
    /** Мосты не загрузились — текст ошибки. */
    pointsError?: null | string
    pointsLoading?: boolean
    refreshingPoints?: boolean
    runs: TBsRun[]
    /** История не загрузилась — текст ошибки. */
    runsError?: null | string
    runsLoading?: boolean
}

type TSection = 'bridges' | 'check'
const isSection = (value: unknown): value is TSection => value === 'bridges' || value === 'check'

const CHECK_COLOR = 'cyan'
const BRIDGE_COLOR = 'violet'
// Вплотную к шапке приложения: своя верхняя полоса с фоном закрывает то, что уезжает под неё.
const stickyTop = 'var(--app-shell-header-height, 0px)'

/** Сводка мостов для заголовка: сколько точек и сколько серверов не отвечает. */
function bridgeSummary(points: null | TBsPoints) {
    const ws = points?.ws ?? []
    const rentals = points?.rentals ?? []
    const down =
        ws.flatMap((point) => point.exits.filter((exit) => exit.enabled && exit.state === 'down'))
            .length + rentals.filter((rental) => rental.health.up === false).length
    const counts =
        [
            ws.length ? `${ws.length} WebSocket` : null,
            rentals.length ? `${rentals.length} TCP/UDP` : null
        ]
            .filter(Boolean)
            .join(' · ') || tr('no points', 'нет точек')
    return { down, counts }
}

const downText = (down: number) =>
    plural(
        down,
        ['server does not answer', 'servers do not answer'],
        ['сервер не отвечает', 'сервера не отвечают', 'серверов не отвечают']
    )

/** Заголовок колонки: на компьютере остаётся на виду при прокрутке, снизу — цвет раздела. */
function StickyHead({
    color,
    icon,
    right,
    sticky,
    subtitle,
    title
}: {
    color: string
    icon: ReactNode
    right?: ReactNode
    sticky: boolean
    subtitle: string
    title: string
}) {
    return (
        <Box
            pb="sm"
            pt={4}
            style={{
                ...(sticky ? { position: 'sticky', top: stickyTop, zIndex: 3 } : {}),
                background: 'var(--mantine-color-body)',
                borderBottom: `2px solid var(--mantine-color-${color}-7)`
            }}
        >
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Group gap="sm" miw={0} wrap="nowrap">
                    <ThemeIcon color={color} radius="md" size="lg" variant="soft">
                        {icon}
                    </ThemeIcon>
                    <Stack gap={0} miw={0}>
                        <Text c="white" fw={700} fz="lg">
                            {title}
                        </Text>
                        <Text c="dimmed" fz={12.5}>
                            {subtitle}
                        </Text>
                    </Stack>
                </Group>
                {right && <Box style={{ flexShrink: 0 }}>{right}</Box>}
            </Group>
        </Box>
    )
}

/** Сбой загрузки — словами и кнопкой «Повторить», а не пустым списком. */
function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
    return (
        <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Text fz="sm" miw={0}>
                    {message}
                </Text>
                {onRetry && (
                    <Button
                        color="red"
                        onClick={onRetry}
                        size="xs"
                        style={{ flexShrink: 0 }}
                        variant="subtle"
                    >
                        {tr('Retry', 'Повторить')}
                    </Button>
                )}
            </Group>
        </Alert>
    )
}

export function BsView(props: IBsViewProps) {
    const isMobile = useIsMobile()
    // Раздел на телефоне помнится после перезагрузки.
    const [section, setSection] = useRemembered<TSection>('wave-bs-section', 'check', isSection)
    useLayoutEffect(() => {
        if (props.focusCheck) setSection('check')
    }, [props.focusCheck, setSection])
    const summary = bridgeSummary(props.points)

    const checkHead = (
        <StickyHead
            color={CHECK_COLOR}
            icon={<TbShieldCheck size={20} />}
            sticky={!isMobile}
            right={
                props.account && (
                    <Text c="white" fw={600} fz="sm" style={{ whiteSpace: 'nowrap' }}>
                        {credits(props.account.totalCredits)}
                    </Text>
                )
            }
            subtitle={tr(
                'Does a node pass the whitelists of mobile operators',
                'Проходит ли нода белые списки мобильных операторов'
            )}
            title={tr('Whitelist check', 'Проверка белых списков')}
        />
    )
    const checkBody = (
        <Stack gap="md">
            <Card p="md">{props.form}</Card>
            <Card p="xs">
                <Group gap="xs" px="xs" py={6}>
                    <Text c="white" fw={700}>
                        {tr('Check history', 'История проверок')}
                    </Text>
                    {!props.runsError && (
                        <Text c="dimmed" fz="sm">
                            {props.runs.length}
                        </Text>
                    )}
                </Group>
                {props.runsError ? (
                    <Box p="xs">
                        <LoadError message={props.runsError} onRetry={props.onRetryRuns} />
                    </Box>
                ) : props.runsLoading ? (
                    <Stack gap="xs" p="xs">
                        <Skeleton h={44} radius="md" />
                        <Skeleton h={44} radius="md" />
                    </Stack>
                ) : (
                    <BsRunList onOpen={props.onOpenRun} runs={props.runs} />
                )}
            </Card>
        </Stack>
    )
    const bridgeHead = (
        <StickyHead
            color={BRIDGE_COLOR}
            icon={<TbRoute size={20} />}
            right={
                props.onRefreshPoints &&
                (isMobile ? (
                    // На телефоне места нет — только значок с подсказкой.
                    <Tooltip label={tr('Refresh', 'Обновить')}>
                        <ActionIcon
                            aria-label={tr('Refresh', 'Обновить')}
                            color="gray"
                            loading={props.refreshingPoints}
                            onClick={props.onRefreshPoints}
                            size="lg"
                            variant="subtle"
                        >
                            <TbRefresh size={18} />
                        </ActionIcon>
                    </Tooltip>
                ) : (
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={15} />}
                        loading={props.refreshingPoints}
                        onClick={props.onRefreshPoints}
                        size="xs"
                        variant="subtle"
                    >
                        {tr('Refresh', 'Обновить')}
                    </Button>
                ))
            }
            sticky={!isMobile}
            subtitle={
                props.pointsError && !props.points
                    ? tr('not loaded', 'не загрузились')
                    : `${summary.counts}${summary.down ? ` · ${downText(summary.down)}` : ''}`
            }
            title={tr('Bridges', 'Мосты')}
        />
    )
    const bridgeBody = (
        <Stack gap="md">
            {props.pointsError && (
                <LoadError message={props.pointsError} onRetry={props.onRefreshPoints} />
            )}
            {(props.points || !props.pointsError) && (
                <BsBridges
                    actions={props.bridgeActions}
                    data={props.points}
                    hideHeader
                    loading={props.pointsLoading}
                />
            )}
        </Stack>
    )

    // На телефоне — один раздел за раз: переключатель сверху вместо длинной общей ленты.
    if (isMobile)
        return (
            <Stack gap="md">
                <Box
                    py={4}
                    style={{
                        position: 'sticky',
                        top: stickyTop,
                        zIndex: 3,
                        background: 'var(--mantine-color-body)'
                    }}
                >
                    <SegmentedControl
                        data={[
                            { value: 'check', label: tr('Check', 'Проверка') },
                            {
                                value: 'bridges',
                                // Сколько серверов не отвечает — красным счётчиком, как точка у «Ноды».
                                label: (
                                    <Group gap={6} justify="center" wrap="nowrap">
                                        {tr('Bridges', 'Мосты')}
                                        {summary.down > 0 && (
                                            <Badge circle color="red" size="sm" variant="filled">
                                                {summary.down}
                                            </Badge>
                                        )}
                                    </Group>
                                )
                            }
                        ]}
                        fullWidth
                        onChange={(value) => setSection(isSection(value) ? value : 'check')}
                        value={section}
                    />
                </Box>
                <Stack display={section === 'check' ? undefined : 'none'} gap="md">
                    {checkHead}
                    {checkBody}
                </Stack>
                <Stack display={section === 'bridges' ? undefined : 'none'} gap="md">
                    {bridgeHead}
                    {bridgeBody}
                </Stack>
            </Stack>
        )

    return (
        <Box
            style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) 1px minmax(0, 1fr)',
                gap: 24
            }}
        >
            <Stack gap="md">
                {checkHead}
                {checkBody}
            </Stack>
            <Box style={{ background: 'rgb(255 255 255 / 8%)' }} />
            <Stack gap="md">
                {bridgeHead}
                {bridgeBody}
            </Stack>
        </Box>
    )
}
