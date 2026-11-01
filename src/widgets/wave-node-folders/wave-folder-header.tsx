import { OptimisticSortingPlugin } from '@dnd-kit/dom/sortable'
import { useSortable } from '@dnd-kit/react/sortable'
import { ActionIcon, Badge, Group, Menu, Text } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { Ref } from 'react'
import { PiDotsSixVertical } from 'react-icons/pi'
import { TbChevronRight, TbDots, TbEdit, TbFolder, TbFolderOpen, TbTrash } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

import { headerId } from './wave-folder-layout'
import classes from './wave-node-folders.module.css'

type TNode = GetNodesCommand.Response['response'][number]

/** Сводка по нодам папки: онлайн и что не так. */
export function folderSummary(nodes: TNode[]) {
    const online = nodes.reduce(
        (sum, node) => sum + (node.isDisabled ? 0 : (node.usersOnline ?? 0)),
        0
    )
    const down = nodes.filter((node) => !node.isDisabled && !node.isConnected).length
    const disabled = nodes.filter((node) => node.isDisabled).length
    return { online, down, disabled }
}

interface IViewProps {
    collapsed: boolean
    /** Бледная копия на месте шапки, пока папку тянут. */
    ghost?: boolean
    handleRef?: Ref<HTMLButtonElement>
    /** Копия под курсором — с тенью. */
    lifted?: boolean
    name: string
    nodes: TNode[]
    onDelete?: () => void
    onEdit?: () => void
    onToggle?: () => void
    rootRef?: Ref<HTMLDivElement>
}

/** Шапка папки без перетаскивания — и для списка, и для копии под курсором. */
export function WaveFolderHeaderView({
    collapsed,
    ghost,
    handleRef,
    lifted,
    name,
    nodes,
    onDelete,
    onEdit,
    onToggle,
    rootRef
}: IViewProps) {
    const { online, down, disabled } = folderSummary(nodes)
    const FolderIcon = collapsed ? TbFolder : TbFolderOpen

    return (
        <div
            className={classes.header}
            data-collapsed={collapsed || undefined}
            data-ghost={ghost || undefined}
            data-lifted={lifted || undefined}
            ref={rootRef}
        >
            {onToggle && (
                <button
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? wt('Open the folder') : wt('Close the folder')}
                    className={classes.toggle}
                    onClick={onToggle}
                    type="button"
                />
            )}
            <Group className={classes.title} gap={10} wrap="nowrap">
                <TbChevronRight className={classes.chevron} size={16} />
                <FolderIcon
                    color="var(--mantine-color-cyan-4)"
                    size={20}
                    style={{ flexShrink: 0 }}
                />
                <Text c="white" fw={600} truncate="end">
                    {name}
                </Text>
                <Badge color="gray" radius="xl" size="md" variant="light">
                    {nodes.length}
                </Badge>
            </Group>

            <Group className={classes.side} gap="md" wrap="nowrap">
                {nodes.length > 0 && (
                    <>
                        <Text c="dimmed" className={classes.online} size="sm">
                            {wt('users online')} {online.toLocaleString('ru-RU')}
                        </Text>
                        <Text
                            c={down > 0 ? 'red.5' : disabled > 0 ? 'dimmed' : 'teal.5'}
                            className={classes.state}
                            size="sm"
                        >
                            ●{' '}
                            {down > 0
                                ? `${down} ${wt('not responding')}`
                                : disabled > 0
                                  ? `${disabled} ${wt('disabled')}`
                                  : wt('all is well')}
                        </Text>
                    </>
                )}
                <Menu position="bottom-end" width={260} withinPortal>
                    <Menu.Target>
                        <ActionIcon
                            aria-label={wt('Folder settings')}
                            color="gray"
                            size="lg"
                            variant="subtle"
                        >
                            <TbDots size={18} />
                        </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Item leftSection={<TbEdit size={16} />} onClick={onEdit}>
                            {wt('Rename and choose nodes')}
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item
                            color="red"
                            leftSection={<TbTrash size={16} />}
                            onClick={onDelete}
                        >
                            {wt('Delete the folder')}
                        </Menu.Item>
                    </Menu.Dropdown>
                </Menu>
                <ActionIcon
                    aria-label={wt('Move the folder')}
                    className={classes.handle}
                    color="gray"
                    ref={handleRef}
                    size="lg"
                    variant="subtle"
                >
                    <PiDotsSixVertical color="white" size={22} />
                </ActionIcon>
            </Group>
        </div>
    )
}

/**
 * Wave: шапка папки в списке нод. Папку перетаскивают за ручку справа, как ноду; на шапку бросают ноду.
 */
export function WaveFolderHeader({
    folderId,
    index,
    ...view
}: Omit<IViewProps, 'ghost' | 'handleRef' | 'lifted' | 'rootRef'> & {
    folderId: string
    index: number
}) {
    const sortable = useSortable({
        id: headerId(folderId),
        index,
        plugins: (defaults) => defaults.filter((plugin) => plugin !== OptimisticSortingPlugin)
    })
    return (
        <WaveFolderHeaderView
            {...view}
            handleRef={sortable.handleRef}
            ghost={sortable.isDragging}
            rootRef={sortable.ref}
        />
    )
}
