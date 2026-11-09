import { GetActiveSessionsOnNodeFeature } from '@features/ui/dashboard/nodes/get-active-sesions-on-node'
import { GetNodeInboundsHostsFeature } from '@features/ui/dashboard/nodes/get-node-inbounds-hosts'
import { GetNodeLinkedHostsFeature } from '@features/ui/dashboard/nodes/get-node-linked-hosts'
import { GetNodeUsersUsageFeature } from '@features/ui/dashboard/nodes/get-node-users-usage'
import { RestartNodeModalContentFeature } from '@features/ui/dashboard/nodes/restart-node-button/restart-node.modal-content.feature'
import {
    ActionIcon,
    Anchor,
    Badge,
    Box,
    Button,
    CopyButton,
    Group,
    Menu,
    Progress,
    Stack,
    Text,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { useAssistantDrawer } from '@widgets/wave-assistant/wave-assistant-drawer'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveProviderAvatar } from '@widgets/wave-billing/wave-provider-avatar'
import { num } from '@widgets/wave-events/wave-events.texts'
import { volume } from '@widgets/wave-home/wave-home-parts'
import { BsCheckerIcon, DpiCheckerIcon } from '@widgets/wave-integrations/integration-icons'
import { githubDarkTheme, JsonEditor } from 'json-edit-react'
import { CSSProperties, ReactNode, useState } from 'react'
import { PiCheck, PiCopy } from 'react-icons/pi'
import {
    TbChevronRight,
    TbJson,
    TbMapSearch,
    TbMessageChatbot,
    TbPlayerPause,
    TbPlayerPlay,
    TbRadar,
    TbRefresh,
    TbRocket,
    TbTerminal2
} from 'react-icons/tb'
import { useNavigate } from 'react-router'
import semver from 'semver'

import { showModal } from '@shared/_modals/show-modal'
import { useGetNodeMetadata } from '@shared/api/hooks'
import { useGetWaveIntegrations } from '@shared/api/hooks/wave/wave-integrations.hooks'
import { waveNodeMonitoring } from '@shared/api/hooks/wave/wave-node-monitoring.hooks'
import {
    TWaveNodeLatestChecks,
    useGetWaveNodeLatestChecks,
    useGetWaveWhitelist
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { OPEN_ENTITY, ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'
import { CopyEntityLinkButton } from '@shared/ui/copy-entity-link-button'
import { ErrorMessageBlock } from '@shared/ui/error-message-block'
import { CountryFlag } from '@shared/ui/get-country-flag'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

import { useExperimentalFeature } from '@entities/dashboard/view-preferences-store'

import { WaveNodeCheckModal } from './wave-node-check.modal'
import { sourceLabel, verdictShort, whenText } from './wave-node-check.parts'
import classes from './wave-node-modal.module.css'
import { WaveNodeWhitelistToggle } from './wave-node-whitelist'
import {
    INodeView,
    percentText,
    sinceText,
    TNode,
    useNodeTraffic,
    useNodeVitals,
    useNow
} from './wave-node-window.data'

/**
 * Wave: паспорт ноды — левая колонка окна, как в nodeservice: что с нодой, сведения о сервере и кнопки действий.
 * Крупных кнопок немного; всё однотипное — одной кнопкой с меню («Проверить»), инструменты Ремны — значками.
 */

/** Кнопка, открывающая меню: подпись слева, стрелка — у правого края. */
const MENU_BUTTON_STYLES = { label: { flex: 1 } }

/** GeoCheck Ремны есть у ноды 3.3.0 и новее. */
const geocheckSupported = (node: TNode) => {
    const version = semver.coerce(node.versions?.node)
    return version !== null && semver.gte(version, '3.3.0')
}

/** Перезапуск — тем же окном подтверждения, что и в «Ещё действиях» Ремны; окно ноды остаётся открытым. */
function restartNode(node: TNode) {
    modals.open({
        title: (
            <BaseOverlayHeader
                iconColor="teal"
                IconComponent={TbRocket}
                iconVariant="soft"
                title={tr('Restart the node', 'Перезапустить ноду')}
            />
        ),
        centered: true,
        size: 'md',
        children: (
            <RestartNodeModalContentFeature handleClose={() => undefined} nodeUuid={node.uuid} />
        )
    })
}

function Fact({ children, label }: { children: ReactNode; label: string }) {
    return (
        <Box className={classes.pwFact}>
            <Text c="dimmed" fz={11.5} mb={2}>
                {label}
            </Text>
            {typeof children === 'string' ? (
                <Text c="white" fz={13.5} lh={1.35}>
                    {children}
                </Text>
            ) : (
                children
            )}
        </Box>
    )
}

const LEVEL_COLOR = { good: 'teal', warn: 'yellow', bad: 'red', none: 'gray' } as const

/** Строка «Последних проверок»: сервис и итог, ниже — когда (время целиком, без обрезки); нажатие — итог. */
function CheckLine({
    color,
    Icon,
    label,
    onClick,
    result,
    when
}: {
    color: string
    Icon: ReactNode
    label: string
    onClick: () => void
    result: string
    when: string
}) {
    return (
        <UnstyledButton
            onClick={onClick}
            px={8}
            py={6}
            style={{
                borderRadius: 'var(--mantine-radius-sm)',
                background: 'rgb(255 255 255 / 3%)'
            }}
            w="100%"
        >
            <Group gap={8} justify="space-between" wrap="nowrap">
                <Group gap={8} miw={0} wrap="nowrap">
                    {Icon}
                    <Text c="white" fz={13} truncate="end">
                        {label}
                    </Text>
                </Group>
                <Badge
                    color={color}
                    radius="sm"
                    size="sm"
                    style={{ textTransform: 'none', flexShrink: 0, maxWidth: 150 }}
                    variant="light"
                >
                    {result}
                </Badge>
            </Group>
            <Text c="dimmed" fz={11.5} mt={2} pl={24}>
                {when}
            </Text>
        </UnstyledButton>
    )
}

/** Итог DPI или BS коротко — для метки строки. */
const shortVerdict = (
    verdict: { level: keyof typeof LEVEL_COLOR; text: string },
    status: string
) =>
    ['pending', 'active', 'running'].includes(status)
        ? tr('in progress', 'идёт')
        : verdict.level === 'good'
          ? tr('Opens', 'Открывается')
          : verdict.level === 'bad'
            ? tr('Does not open', 'Не открывается')
            : verdict.level === 'warn'
              ? tr('Partly', 'Частично')
              : tr('No data', 'Нет данных')

/** «Последние проверки»: Check-Host, DPI Checker, BS Checker (у ноды белого списка) — итог и когда. */
function LatestChecks({
    data,
    onCheckHost,
    onDpi,
    onBs,
    whitelist
}: {
    data: TWaveNodeLatestChecks | undefined
    onBs: (id: string) => void
    onCheckHost: () => void
    onDpi: (id: string) => void
    whitelist: boolean
}) {
    if (!data) return null
    const check = data.checkHost
    const dpi = data.dpi
    const bs = data.bs
    if (!check && !dpi && !(whitelist && bs)) return null
    return (
        <Fact label={tr('Recent checks', 'Последние проверки')}>
            <Stack gap={6} mt={4}>
                {check && (
                    <CheckLine
                        color={verdictShort(check).color}
                        Icon={<TbRadar color="var(--mantine-color-cyan-4)" size={16} />}
                        label="Check-Host"
                        onClick={onCheckHost}
                        result={verdictShort(check).label}
                        when={`${whenText(check.at)} · ${sourceLabel(check.source)}`}
                    />
                )}
                {dpi && (
                    <CheckLine
                        color={LEVEL_COLOR[dpi.verdict.level]}
                        Icon={<DpiCheckerIcon size={16} />}
                        label="DPI Checker"
                        onClick={() => onDpi(dpi.id)}
                        result={shortVerdict(dpi.verdict, dpi.status)}
                        when={`${whenText(dpi.createdAt)} · ${dpi.mode === 'vpn' ? tr('by key', 'по ключу') : tr('by IP', 'по IP')}`}
                    />
                )}
                {whitelist && bs && (
                    <CheckLine
                        color={LEVEL_COLOR[bs.verdict.level]}
                        Icon={<BsCheckerIcon size={16} />}
                        label="BS Checker"
                        onClick={() => onBs(bs.id)}
                        result={shortVerdict(bs.verdict, bs.status)}
                        when={whenText(bs.createdAt)}
                    />
                )}
            </Stack>
        </Fact>
    )
}

function MetadataButton({ node }: { node: TNode }) {
    const { data: metadata, isLoading } = useGetNodeMetadata({ route: { uuid: node.uuid } })
    return (
        <Tooltip label={tr('Metadata', 'Метаданные')}>
            <ActionIcon
                color="teal"
                disabled={!metadata}
                loading={isLoading}
                onClick={() => {
                    if (!metadata) return
                    modals.open({
                        centered: true,
                        size: 'auto',
                        title: (
                            <BaseOverlayHeader
                                iconColor="teal"
                                IconComponent={TbJson}
                                iconVariant="soft"
                                title={tr('Metadata', 'Метаданные')}
                            />
                        ),
                        children: (
                            <JsonEditor
                                collapse={3}
                                data={metadata.metadata as object}
                                indent={4}
                                maxWidth="100%"
                                rootName=""
                                theme={githubDarkTheme}
                                viewOnly
                            />
                        )
                    })
                }}
                size="lg"
                variant="soft"
            >
                <TbJson size={20} />
            </ActionIcon>
        </Tooltip>
    )
}

export function WaveNodePassport({
    onClose,
    onReserve,
    view
}: {
    /** Закрыть окно ноды (перед переходом на другую страницу). */
    onClose: () => void
    /** Перейти на вкладку «Резервные IP». */
    onReserve: () => void
    view: INodeView
}) {
    const node = view.node
    const state = view.state
    const navigate = useNavigate()
    const openAssistant = useAssistantDrawer((store) => store.open)
    const integrations = useGetWaveIntegrations()
    const dpiConnected = !!integrations.data?.find((item) => item.provider === 'dpi')?.connected
    const bsConnected = !!integrations.data?.find((item) => item.provider === 'bschecker')
        ?.connected
    const now = useNow()
    const vitals = useNodeVitals(node)
    const traffic = useNodeTraffic(node)
    const isMobile = useIsMobile()
    const sshEnabled = useExperimentalFeature('sshTerminal')
    const { data: latest } = useGetWaveNodeLatestChecks(node.uuid)
    const { data: whitelistSet } = useGetWaveWhitelist()
    const whitelist = whitelistSet?.has(node.uuid) ?? false
    // Окно Check-Host: «run» — из меню, сразу с новой проверкой; «view» — из «Последних проверок», показать итог.
    const [checkMode, setCheckMode] = useState<'run' | 'view' | null>(null)
    const go = (path: string) => {
        onClose()
        navigate(path)
    }
    const [menu, setMenu] = useState<'check' | 'maintenance' | null>(null)
    const down = state.key === 'down'
    const info = node.system?.info
    const versions = [
        node.versions?.node ? `${tr('Node', 'Нода')} ${node.versions.node}` : null,
        node.versions?.xray ? `Xray ${node.versions.xray}` : null
    ].filter(Boolean)

    const startMaintenance = (minutes: null | number) =>
        void waveNodeMonitoring.startMaintenance(node.uuid, minutes)

    return (
        <Box
            className={classes.pwSide}
            // Esc при открытом меню закрывает только меню: иначе Ремна закроет всё окно ноды вместе с несохранённым.
            onKeyDownCapture={(event) => {
                if (event.key !== 'Escape' || !menu) return
                event.stopPropagation()
                setMenu(null)
            }}
            style={{ '--state-color': `var(--mantine-color-${state.color}-5)` } as CSSProperties}
        >
            {/* Кто это и что с ним */}
            <Box>
                <Group gap={10} wrap="nowrap">
                    <span className={classes.pwDot} data-live={state.key === 'ok' || undefined} />
                    <Box fz={20} lh={1}>
                        <CountryFlag countryCode={node.countryCode} />
                    </Box>
                    <Text c="white" fw={700} fz={19} lh={1.2} truncate="end">
                        {node.name}
                    </Text>
                    <CopyEntityLinkButton entity={OPEN_ENTITY.NODE} id={node.uuid} size="sm" />
                </Group>
                <Group gap={6} mt={10}>
                    <Badge
                        color={state.color}
                        radius="sm"
                        size="lg"
                        style={{ textTransform: 'none', fontWeight: 500 }}
                        variant="light"
                    >
                        {state.label}
                    </Badge>
                    <WaveNodeWhitelistToggle node={node} />
                </Group>
                {down ? (
                    // Ошибка — в рамке, как в окне Ремны; ниже — с какого времени и что сделать.
                    <Stack gap={8} mt={12}>
                        {state.reason && <ErrorMessageBlock message={state.reason} />}
                        <Text c="gray.4" fz={12.5} lh={1.45}>
                            {state.since
                                ? `${tr('Not responding since', 'Не отвечает с')} ${sinceText(state.since, now)}. `
                                : ''}
                            {tr(
                                'Restart the node below. If the address is blocked — ',
                                'Перезапустите ноду кнопкой ниже. Если адрес заблокирован — '
                            )}
                            <Anchor component="button" fz={12.5} onClick={onReserve} type="button">
                                {tr('switch to a reserve IP', 'переведите на резервный IP')}
                            </Anchor>
                            .
                        </Text>
                    </Stack>
                ) : (
                    state.key !== 'ok' &&
                    state.detail && (
                        <Text c={`${state.color}.3`} fz={12.5} lh={1.4} mt={8}>
                            {state.detail}
                        </Text>
                    )
                )}
            </Box>

            {/* Сведения о сервере */}
            <Box>
                <Fact label={tr('Address and port', 'Адрес и порт')}>
                    <Group gap={4} wrap="nowrap">
                        <Text c="white" ff="monospace" fz={13.5} truncate="end">
                            {node.port ? `${node.address}:${node.port}` : node.address}
                        </Text>
                        <CopyButton timeout={1500} value={node.address}>
                            {({ copied, copy }) => (
                                <ActionIcon
                                    aria-label={tr('Copy', 'Скопировать')}
                                    c={copied ? 'teal' : 'dimmed'}
                                    onClick={copy}
                                    size="sm"
                                    variant="transparent"
                                >
                                    {copied ? <PiCheck size={14} /> : <PiCopy size={14} />}
                                </ActionIcon>
                            )}
                        </CopyButton>
                    </Group>
                </Fact>
                <Fact label={tr('Provider', 'Провайдер')}>
                    {node.provider ? (
                        <Group gap={8} wrap="nowrap">
                            <WaveProviderAvatar
                                provider={{
                                    uuid: node.provider.uuid,
                                    name: node.provider.name,
                                    faviconLink: node.provider.faviconLink ?? null
                                }}
                                size={18}
                            />
                            <Text c="white" fz={13.5} truncate="end">
                                {node.provider.name}
                            </Text>
                        </Group>
                    ) : (
                        <Text c="dimmed" fz={13.5}>
                            {tr('Not set', 'Не указан')}
                        </Text>
                    )}
                </Fact>
                {info && (
                    <Fact label={tr('Server', 'Сервер')}>
                        <Text c="white" fz={13.5} lh={1.35}>
                            {info.cpus} {tr('CPU', 'ядра')} · {volume(info.memoryTotal)}
                        </Text>
                        <Text c="dimmed" fz={12} truncate="end">
                            {info.cpuModel}
                        </Text>
                    </Fact>
                )}
                {node.isConnected && (
                    <Fact label={tr('Now', 'Сейчас')}>
                        {`${vitals.online === null ? '—' : num(vitals.online)} ${tr('online', 'онлайн')} · ${tr('CPU', 'ЦП')} ${percentText(vitals.cpuPercent)} · ${tr('memory', 'память')} ${percentText(vitals.memPercent)}`}
                    </Fact>
                )}
                <LatestChecks
                    data={latest}
                    onBs={(id) =>
                        go(`${ROUTES.DASHBOARD.INTEGRATIONS.BS}?run=${encodeURIComponent(id)}`)
                    }
                    onCheckHost={() => setCheckMode('view')}
                    onDpi={(id) =>
                        go(`${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?check=${encodeURIComponent(id)}`)
                    }
                    whitelist={whitelist}
                />
                {versions.length > 0 && (
                    <Fact label={tr('Versions', 'Версии')}>{versions.join(' · ')}</Fact>
                )}
                <Fact label={tr('Traffic this month', 'Трафик за месяц')}>
                    <Text c="white" fz={13.5}>
                        {volume(traffic.used)}
                        {traffic.limited
                            ? ` ${tr('of', 'из')} ${volume(traffic.limit)}`
                            : ` · ${tr('no limit', 'без лимита')}`}
                    </Text>
                    {traffic.limited && (
                        <Progress
                            color={
                                traffic.percent > 95
                                    ? 'red'
                                    : traffic.percent > 80
                                      ? 'yellow'
                                      : 'teal'
                            }
                            mt={6}
                            radius="xl"
                            size="sm"
                            value={traffic.percent}
                        />
                    )}
                </Fact>
            </Box>

            {/* Действия */}
            <Stack
                gap={7}
                mt="auto"
                pt="md"
                style={{ borderTop: '1px solid rgb(255 255 255 / 6%)' }}
            >
                <Button
                    className={classes.pwBtn}
                    data-accent={down || undefined}
                    disabled={node.isDisabled}
                    fullWidth
                    justify="flex-start"
                    leftSection={<TbRefresh size={16} />}
                    onClick={() => restartNode(node)}
                    variant="default"
                >
                    {tr('Restart', 'Перезапустить')}
                </Button>
                {view.maintenance ? (
                    <Button
                        className={classes.pwBtn}
                        data-on
                        fullWidth
                        justify="flex-start"
                        leftSection={<TbPlayerPlay size={16} />}
                        onClick={() => void waveNodeMonitoring.endMaintenance(node.uuid)}
                        variant="default"
                    >
                        {tr('End maintenance', 'Закончить обслуживание')}
                    </Button>
                ) : (
                    <Menu
                        onChange={(opened) => setMenu(opened ? 'maintenance' : null)}
                        opened={menu === 'maintenance'}
                        // На телефоне вправо некуда — меню под кнопкой, во всю её ширину.
                        position={isMobile ? 'bottom' : 'right-start'}
                        shadow="md"
                        width={isMobile ? 'target' : 220}
                        withinPortal
                    >
                        <Menu.Target>
                            <Button
                                className={classes.pwBtn}
                                fullWidth
                                justify="flex-start"
                                leftSection={<TbPlayerPause size={16} />}
                                rightSection={<TbChevronRight size={14} />}
                                styles={MENU_BUTTON_STYLES}
                                variant="default"
                            >
                                {tr('Maintenance', 'Обслуживание')}
                            </Button>
                        </Menu.Target>
                        <Menu.Dropdown>
                            <Menu.Label>
                                {tr('No alerts for this node', 'Без тревог по этой ноде')}
                            </Menu.Label>
                            <Menu.Item onClick={() => startMaintenance(30)}>
                                {tr('30 minutes', '30 минут')}
                            </Menu.Item>
                            <Menu.Item onClick={() => startMaintenance(60)}>
                                {tr('1 hour', '1 час')}
                            </Menu.Item>
                            <Menu.Item onClick={() => startMaintenance(180)}>
                                {tr('3 hours', '3 часа')}
                            </Menu.Item>
                            <Menu.Item onClick={() => startMaintenance(null)}>
                                {tr('Until I end it', 'До отмены')}
                            </Menu.Item>
                        </Menu.Dropdown>
                    </Menu>
                )}
                {/* Терминал — как у Ремны: только если он включён и не на телефоне */}
                {sshEnabled && !isMobile && (
                    <Button
                        className={classes.pwBtn}
                        fullWidth
                        justify="flex-start"
                        leftSection={<TbTerminal2 size={16} />}
                        onClick={() => showModal('nodes_nodeSshTerminal', { node })}
                        variant="default"
                    >
                        {tr('Terminal', 'Терминал')}
                    </Button>
                )}
                {/* Все проверки — одной кнопкой: новые (BS, DPI) добавятся пунктами меню, а не кнопками */}
                <Menu
                    onChange={(opened) => setMenu(opened ? 'check' : null)}
                    opened={menu === 'check'}
                    position={isMobile ? 'bottom' : 'right-end'}
                    shadow="md"
                    width={isMobile ? 'target' : 290}
                    withinPortal
                >
                    <Menu.Target>
                        <Button
                            className={classes.pwBtn}
                            fullWidth
                            justify="flex-start"
                            leftSection={<TbRadar size={16} />}
                            rightSection={<TbChevronRight size={14} />}
                            styles={MENU_BUTTON_STYLES}
                            variant="default"
                        >
                            {tr('Check', 'Проверить')}
                        </Button>
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Label>{tr('Free', 'Бесплатно')}</Menu.Label>
                        <Menu.Item
                            leftSection={<TbRadar size={16} />}
                            onClick={() => setCheckMode('run')}
                        >
                            <Text fz="sm">Check-Host</Text>
                            <Text c="dimmed" fz="xs">
                                {tr(
                                    'The port from Russia and other countries · up to half a minute',
                                    'Порт из России и других стран · до полуминуты'
                                )}
                            </Text>
                        </Menu.Item>
                        <Menu.Item
                            disabled={!geocheckSupported(node)}
                            leftSection={<TbMapSearch size={16} />}
                            onClick={() => showModal('nodes_nodeGeocheckModal', { node })}
                        >
                            <Text fz="sm">GeoCheck</Text>
                            <Text c="dimmed" fz="xs">
                                {geocheckSupported(node)
                                    ? tr(
                                          'How services see the server: country, access to ChatGPT, Netflix',
                                          'Как сервисы видят сервер: страна, доступ к ChatGPT, Netflix'
                                      )
                                    : tr('Needs node 3.3.0 or newer', 'Нужна нода 3.3.0 или новее')}
                            </Text>
                        </Menu.Item>
                        <Menu.Label>
                            {tr(
                                'Paid · opens already filled in',
                                'Платно · откроется уже заполненной'
                            )}
                        </Menu.Label>
                        <Menu.Item
                            leftSection={<DpiCheckerIcon size={16} />}
                            onClick={() =>
                                go(
                                    `${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?node=${encodeURIComponent(node.uuid)}`
                                )
                            }
                        >
                            <Group gap={6}>
                                <Text fz="sm">DPI Checker</Text>
                                {!whitelist && (
                                    <Badge color="teal" radius="sm" size="xs" variant="light">
                                        {tr('for this node', 'для этой ноды')}
                                    </Badge>
                                )}
                            </Group>
                            <Text c="dimmed" fz="xs">
                                {dpiConnected
                                    ? tr(
                                          'Does it open at home providers in Russia',
                                          'Открывается ли у домашних провайдеров в России'
                                      )
                                    : tr(
                                          'Not connected — the page offers to connect',
                                          'Не подключён — страница предложит подключить'
                                      )}
                            </Text>
                        </Menu.Item>
                        <Menu.Item
                            leftSection={<BsCheckerIcon size={16} />}
                            onClick={() =>
                                go(
                                    `${ROUTES.DASHBOARD.INTEGRATIONS.BS}?node=${encodeURIComponent(node.uuid)}`
                                )
                            }
                        >
                            <Group gap={6}>
                                <Text fz="sm">BS Checker</Text>
                                {whitelist && (
                                    <Badge color="teal" radius="sm" size="xs" variant="light">
                                        {tr('for this node', 'для этой ноды')}
                                    </Badge>
                                )}
                            </Group>
                            <Text c="dimmed" fz="xs">
                                {bsConnected
                                    ? tr(
                                          'Does it pass the whitelists of mobile operators',
                                          'Проходит ли белые списки мобильных операторов'
                                      )
                                    : tr(
                                          'Not connected — the page offers to connect',
                                          'Не подключён — страница предложит подключить'
                                      )}
                            </Text>
                        </Menu.Item>
                    </Menu.Dropdown>
                </Menu>
                <Button
                    className={classes.pwBtn}
                    fullWidth
                    justify="flex-start"
                    leftSection={<TbMessageChatbot color="var(--mantine-color-cyan-4)" size={16} />}
                    onClick={() =>
                        openAssistant({
                            kind: 'node',
                            id: node.uuid,
                            label: `${tr('Node', 'Нода')}: ${node.name}`
                        })
                    }
                    variant="default"
                >
                    {tr('Ask the assistant', 'Спросить ассистента')}
                </Button>
                {/* Инструменты Ремны — те же значки, что в её «Подробностях» */}
                <Group gap={6} justify="center" mt={4} wrap="nowrap">
                    <MetadataButton node={node} />
                    <GetNodeLinkedHostsFeature nodeUuid={node.uuid} />
                    <GetNodeInboundsHostsFeature nodeUuid={node.uuid} />
                    <GetNodeUsersUsageFeature nodeUuid={node.uuid} />
                    <GetActiveSessionsOnNodeFeature nodeUuid={node.uuid} />
                </Group>
            </Stack>
            <WaveNodeCheckModal
                autoRun={checkMode === 'run'}
                nodeName={node.name}
                nodeUuid={node.uuid}
                onClose={() => setCheckMode(null)}
                opened={checkMode !== null}
            />
        </Box>
    )
}
