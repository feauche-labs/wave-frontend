import {
    ActionIcon,
    Badge,
    Box,
    Button,
    Card,
    Checkbox,
    Group,
    Menu,
    Text,
    ThemeIcon
} from '@mantine/core'
import {
    TbArchive,
    TbArchiveOff,
    TbDotsVertical,
    TbEdit,
    TbHistory,
    TbRepeat,
    TbServer,
    TbTrash
} from 'react-icons/tb'

import { showModal } from '@shared/_modals/show-modal'
import { TWaveBillingItem } from '@shared/api/hooks/wave/wave-billing.hooks'

import classes from './wave-billing.module.css'
import {
    DUE_COLOR,
    DUE_LABEL,
    dueWords,
    formatDue,
    KIND_ICON,
    KIND_LABEL,
    money,
    periodLabel,
    rubHint,
    tr
} from './wave-billing.texts'
import { WaveProviderAvatar } from './wave-provider-avatar'

/** Иконка провайдера (с его сайта), а без провайдера — плитка с иконкой вида оплаты. */
export function WaveBillingIcon({
    item,
    size = 38
}: {
    item: Pick<TWaveBillingItem, 'kind' | 'provider'>
    size?: number
}) {
    if (item.provider) return <WaveProviderAvatar provider={item.provider} size={size} />
    const Icon = KIND_ICON[item.kind]
    return (
        <ThemeIcon color="gray" radius="md" size={size} style={{ flexShrink: 0 }} variant="light">
            <Icon size={Math.round(size * 0.48)} />
        </ThemeIcon>
    )
}

/** Маячок срока: просрочено — с мягкой пульсацией. */
export function WaveDueDot({ item }: { item: Pick<TWaveBillingItem, 'dueState'> }) {
    return (
        <span
            aria-label={DUE_LABEL(item.dueState)}
            className={classes.dot}
            data-pulse={item.dueState === 'overdue' || undefined}
            role="img"
            style={{ '--dot': `var(--mantine-color-${DUE_COLOR[item.dueState]}-5)` } as never}
        />
    )
}

/**
 * Wave: карточка оплаты как в nodeservice — кто и что; когда и сколько; ноды и «Продлить».
 */
export function WaveBillingCard({
    item,
    now,
    onArchive,
    onDelete,
    onEdit,
    onExtend,
    onHistory,
    selection
}: {
    item: TWaveBillingItem
    now: number
    onArchive: () => void
    onDelete: () => void
    onEdit: () => void
    onExtend: () => void
    onHistory: () => void
    /** Режим «выбрать несколько»: галочка у карточки, нажатие по карточке отмечает её. */
    selection?: { checked: boolean; onToggle: () => void }
}) {
    const archived = item.archivedAt !== null
    const hint = rubHint(item)
    const urgent = item.dueState === 'overdue' || item.dueState === 'today'

    return (
        <Card
            className={classes.card}
            data-selectable={selection ? true : undefined}
            data-selected={selection?.checked || undefined}
            onClick={selection?.onToggle}
            withBorder
        >
            <WaveDueDot item={item} />
            <Group gap={10} wrap="nowrap">
                {selection && (
                    <Checkbox
                        aria-label={tr('Select', 'Выбрать')}
                        checked={selection.checked}
                        onChange={selection.onToggle}
                        onClick={(event) => event.stopPropagation()}
                    />
                )}
                <WaveBillingIcon item={item} />
                <Box miw={0} style={{ flex: 1 }}>
                    <Text c="white" fw={600} lh={1.3} truncate="end">
                        {item.title}
                    </Text>
                    <Text c="dimmed" size="xs" truncate="end">
                        {[
                            item.provider?.name,
                            KIND_LABEL(item.kind),
                            item.domain && item.kind !== 'domain' ? item.domain : null
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </Box>
                <Menu position="bottom-end" width={210} withinPortal>
                    <Menu.Target>
                        <ActionIcon
                            aria-label={tr('Actions', 'Действия')}
                            color="gray"
                            variant="subtle"
                        >
                            <TbDotsVertical size={18} />
                        </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Item leftSection={<TbEdit size={16} />} onClick={onEdit}>
                            {tr('Edit', 'Изменить')}
                        </Menu.Item>
                        <Menu.Item leftSection={<TbHistory size={16} />} onClick={onHistory}>
                            {tr('Payment history', 'История оплат')}
                        </Menu.Item>
                        <Menu.Item
                            leftSection={
                                archived ? <TbArchiveOff size={16} /> : <TbArchive size={16} />
                            }
                            onClick={onArchive}
                        >
                            {archived
                                ? tr('Restore from archive', 'Вернуть из архива')
                                : tr('Archive', 'В архив')}
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                            color="red"
                            leftSection={<TbTrash size={16} />}
                            onClick={onDelete}
                        >
                            {tr('Delete', 'Удалить')}
                        </Menu.Item>
                    </Menu.Dropdown>
                </Menu>
            </Group>

            <div className={classes.due}>
                <Box miw={0}>
                    <Text c="white" fw={600} size="sm" truncate="end">
                        {formatDue(item.paidUntil)}
                    </Text>
                    <Text
                        c={archived ? 'dimmed' : `${DUE_COLOR[item.dueState]}.4`}
                        fw={500}
                        size="xs"
                        truncate="end"
                    >
                        {archived ? tr('archived', 'в архиве') : dueWords(item.paidUntil, now)}
                    </Text>
                </Box>
                <Box ta="right">
                    <Text c="white" fw={700} lh={1} size="lg">
                        {money(item.amountMinor, item.currency)}
                    </Text>
                    <Text c="dimmed" mt={4} size="xs" style={{ whiteSpace: 'nowrap' }}>
                        {periodLabel(item.periodUnit, item.periodCount)}
                        {hint ? ` · ${hint}` : ''}
                    </Text>
                </Box>
            </div>

            <Group
                align="flex-end"
                gap="xs"
                justify="space-between"
                mih={28}
                mt="auto"
                wrap="nowrap"
            >
                <Group gap={6} miw={0} style={{ flex: 1 }}>
                    {item.nodes.map((node) => (
                        <Badge
                            color={node.exists ? 'gray' : 'dark'}
                            component="button"
                            disabled={!node.exists}
                            key={node.uuid}
                            leftSection={<TbServer size={12} />}
                            maw="100%"
                            radius="sm"
                            size="md"
                            style={{ cursor: 'pointer', textTransform: 'none' }}
                            onClick={() =>
                                node.exists &&
                                showModal('nodes_editNodeModal', { nodeUuid: node.uuid })
                            }
                            title={
                                node.exists ? undefined : tr('The node was deleted', 'Нода удалена')
                            }
                            variant="light"
                        >
                            {node.name}
                        </Badge>
                    ))}
                    {item.autoCharge && (
                        <Badge
                            color="teal"
                            leftSection={<TbRepeat size={12} />}
                            radius="sm"
                            size="md"
                            style={{ textTransform: 'none' }}
                            variant="light"
                        >
                            {tr('Charged automatically', 'Списывается сама')}
                        </Badge>
                    )}
                </Group>
                {!archived && (
                    <Button
                        color={urgent ? 'teal' : 'gray'}
                        onClick={onExtend}
                        size="xs"
                        style={{ flexShrink: 0 }}
                        variant={urgent ? 'filled' : 'light'}
                    >
                        {tr('Extend', 'Продлить')}
                    </Button>
                )}
            </Group>
        </Card>
    )
}
