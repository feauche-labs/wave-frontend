import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers'
import { move } from '@dnd-kit/helpers'
import {
    DragDropProvider,
    DragEndEvent,
    DragMoveEvent,
    DragOverEvent,
    DragOverlay,
    DragStartEvent
} from '@dnd-kit/react'
import { Box, Container, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { NodeCardWidget } from '@widgets/dashboard/nodes/node-card'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { queryClient } from '@shared/api'
import { nodesQueryKeys, useReorderNodes } from '@shared/api/hooks'
import {
    saveWaveNodeFolders,
    TWaveNodeFolders,
    WAVE_NODE_FOLDERS_KEY
} from '@shared/api/hooks/wave/wave-node-folders.hooks'
import { wt } from '@shared/i18n/wave-translate'

import { WaveFolderHeader, WaveFolderHeaderView } from './wave-folder-header'
import {
    applyDrop,
    buildRows,
    childrenOf,
    folderOfHeader,
    headerId,
    IFolderRow,
    ILayoutResult,
    projectNode,
    topLevel
} from './wave-folder-layout'
import { WaveFolderModal } from './wave-folder-modal'
import classes from './wave-node-folders.module.css'

type TNode = GetNodesCommand.Response['response'][number]

const COLLAPSED_KEY = 'wave-node-folders-collapsed'
const EMPTY_NAMES: string[] = []

function readCollapsed(): Set<string> {
    try {
        const value = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]')
        return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [])
    } catch {
        return new Set()
    }
}

/** Координата X курсора или пальца из события, с которого началось перетаскивание. */
function pointerX(event: Event | null): null | number {
    if (!event) return null
    if ('clientX' in event && typeof event.clientX === 'number') return event.clientX
    if ('touches' in event) {
        const touch = (event as TouchEvent).touches[0]
        return touch ? touch.clientX : null
    }
    return null
}

interface IDrag {
    id: string
    kind: 'folder' | 'node'
    startDepth: 0 | 1
}

/**
 * Wave: ноды с папками, как в nodeservice. Папки и ноды вне папок — в одном списке; папку и ноду тянут за ручку
 * справа. Ноду сдвигом вправо кладут в папку, влево — достают из неё. Свёрнутость папок помнит браузер, порядок
 * нод сохраняется в Ремне как обычно.
 */
export function WaveFolderNodesList({
    folders,
    handleViewNode,
    isMobile,
    nodeNames,
    nodes,
    onDraggingChange
}: {
    folders: TWaveNodeFolders
    handleViewNode: (nodeUuid: string) => void
    isMobile: boolean
    nodeNames: Map<string, { integrationsNames: string[]; pluginsName: string | undefined }>
    nodes: TNode[]
    onDraggingChange: (dragging: boolean) => void
}) {
    const [collapsed, setCollapsed] = useState(readCollapsed)
    const [editing, setEditing] = useState<null | string>(null)
    const nodeIds = useMemo(() => nodes.map((node) => node.uuid), [nodes])
    const byUuid = useMemo(() => new Map(nodes.map((node) => [node.uuid, node])), [nodes])
    const folderName = useMemo(
        () => new Map(folders.folders.map((folder) => [folder.id, folder.name])),
        [folders]
    )

    const [rows, setRows] = useState(() => buildRows(nodeIds, folders, collapsed))
    const [drag, setDrag] = useState<IDrag | null>(null)
    const [dx, setDx] = useState(0)
    const draggingRef = useRef(false)
    // Где был курсор в начале перетаскивания — от него считаем сдвиг вправо/влево.
    const startXRef = useRef(0)
    const listRef = useRef<HTMLDivElement | null>(null)
    const [scrollMargin, setScrollMargin] = useState(0)

    const { mutate: reorderNodes } = useReorderNodes({
        mutationFns: {
            onSuccess: (data) => {
                queryClient.setQueryData(nodesQueryKeys.getAllNodes.queryKey, data)
            },
            onError: () => {
                queryClient.invalidateQueries({ queryKey: nodesQueryKeys.getAllNodes.queryKey })
            }
        }
    })

    useEffect(() => {
        if (!draggingRef.current) setRows(buildRows(nodeIds, folders, collapsed))
    }, [nodeIds, folders, collapsed])

    useLayoutEffect(() => {
        if (listRef.current) setScrollMargin(listRef.current.offsetTop)
    }, [])

    const virtualizer = useWindowVirtualizer({
        count: rows.length,
        estimateSize: (index) => (rows[index]?.kind === 'folder' ? 60 : isMobile ? 190 : 90),
        overscan: 7,
        scrollMargin,
        getItemKey: (index) => rows[index]?.id ?? index
    })

    // Куда встанет нода, которую тянут: соседние строки и сдвиг курсора вправо/влево.
    const projection =
        drag?.kind === 'node' ? projectNode(rows, drag.id, drag.startDepth, dx) : null

    const saveFolders = async (next: TWaveNodeFolders) => {
        queryClient.setQueryData(WAVE_NODE_FOLDERS_KEY, next)
        try {
            queryClient.setQueryData(WAVE_NODE_FOLDERS_KEY, await saveWaveNodeFolders(next))
        } catch {
            queryClient.invalidateQueries({ queryKey: WAVE_NODE_FOLDERS_KEY })
        }
    }

    /** Сохранить новый вид: папки (кто где и порядок верхнего уровня) и порядок нод в Ремне. */
    const commit = (result: ILayoutResult) => {
        const next = { ...folders, placement: result.placement, rootOrder: result.rootOrder }
        const before = topLevel(nodeIds, folders)
        const placementChanged =
            Object.keys(result.placement).length !== Object.keys(folders.placement).length ||
            Object.entries(result.placement).some(([node, id]) => folders.placement[node] !== id)
        const rootChanged =
            result.rootOrder.length !== before.length ||
            result.rootOrder.some((id, index) => id !== before[index])
        if (placementChanged || rootChanged) void saveFolders(next)

        if (result.order.some((uuid, index) => uuid !== nodeIds[index])) {
            queryClient.setQueryData(
                nodesQueryKeys.getAllNodes.queryKey,
                result.order.flatMap((uuid) => byUuid.get(uuid) ?? [])
            )
            reorderNodes({
                variables: {
                    nodes: result.order.map((uuid, index) => ({ uuid, viewPosition: index }))
                }
            })
        }
        setRows(buildRows(result.order, next, collapsed))
    }

    const toggle = (folderId: string) =>
        setCollapsed((prev) => {
            const next = new Set(prev)
            if (next.has(folderId)) next.delete(folderId)
            else next.add(folderId)
            try {
                localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]))
            } catch {
                // Браузер не даёт сохранить — папки просто откроются при следующем заходе.
            }
            return next
        })

    const deleteFolder = (folderId: string) =>
        modals.openConfirmModal({
            title: wt('Delete the folder?'),
            children: (
                <Text size="sm">
                    «{folderName.get(folderId)}» —{' '}
                    {wt('the nodes stay, they just leave the folder.')}
                </Text>
            ),
            labels: { confirm: wt('Delete'), cancel: wt('Cancel') },
            centered: true,
            cancelProps: { color: 'gray', variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: () => {
                // Ноды папки встают на её место в списке.
                const kids = childrenOf(nodeIds, folders, folderId)
                void saveFolders({
                    folders: folders.folders.filter((folder) => folder.id !== folderId),
                    placement: Object.fromEntries(
                        Object.entries(folders.placement).filter(([, id]) => id !== folderId)
                    ),
                    rootOrder: topLevel(nodeIds, folders).flatMap((id) =>
                        id === headerId(folderId) ? kids : [id]
                    )
                })
            }
        })

    const handleDragStart = (event: DragStartEvent) => {
        const id = String(event.operation.source?.id ?? '')
        const row = rows.find((candidate) => candidate.id === id)
        if (!row) return
        draggingRef.current = true
        onDraggingChange(true)
        startXRef.current = pointerX(event.operation.activatorEvent) ?? 0
        setDx(0)
        setDrag({ id, kind: row.kind, startDepth: row.depth })
        // Папку переставляют среди папок и нод верхнего уровня — на время перетаскивания все папки свёрнуты.
        if (row.kind === 'folder') setRows(buildRows(nodeIds, folders, collapsed, true))
    }

    const handleDragMove = (event: DragMoveEvent) => {
        if (drag?.kind !== 'node' || !event.to) return
        const next = Math.round(event.to.x - startXRef.current)
        if (Math.abs(next - dx) >= 4) setDx(next)
    }

    const handleDragOver = (event: DragOverEvent) =>
        setRows((prev) => {
            const next = move(prev, event)
            return next === prev ? prev : next
        })

    const handleDragEnd = (event: DragEndEvent) => {
        const current = drag
        draggingRef.current = false
        onDraggingChange(false)
        setDrag(null)
        setDx(0)
        if (!current || event.canceled) {
            setRows(buildRows(nodeIds, folders, collapsed))
            return
        }
        if (current.kind === 'folder') {
            commit(applyDrop(rows, nodeIds, folders, () => false))
            return
        }
        const target = projectNode(rows, current.id, current.startDepth, dx)
        commit(
            applyDrop(rows, nodeIds, folders, (folderId) => !collapsed.has(folderId), {
                id: current.id,
                parent: target.parent
            })
        )
    }

    const renderRow = (row: IFolderRow, index: number) => {
        const isActive = drag?.id === row.id
        if (row.kind === 'folder') {
            const folderId = folderOfHeader(row.id)
            return (
                <div style={{ position: 'relative' }}>
                    <WaveFolderHeader
                        collapsed={collapsed.has(folderId) || drag?.kind === 'folder'}
                        folderId={folderId}
                        index={index}
                        name={folderName.get(folderId) ?? ''}
                        nodes={childrenOf(nodeIds, folders, folderId).flatMap(
                            (uuid) => byUuid.get(uuid) ?? []
                        )}
                        onDelete={() => deleteFolder(folderId)}
                        onEdit={() => setEditing(folderId)}
                        onToggle={() => toggle(folderId)}
                    />
                    {isActive && (
                        <div className={classes.placeholder}>{folderName.get(folderId)}</div>
                    )}
                </div>
            )
        }

        const node = byUuid.get(row.id)
        if (!node) return null
        const names = nodeNames.get(row.id)
        const depth = isActive && projection ? projection.depth : row.depth
        return (
            <Box className={depth === 1 ? classes.inFolder : undefined}>
                <div style={{ position: 'relative' }}>
                    <NodeCardWidget
                        handleViewNode={handleViewNode}
                        index={index}
                        integrationsNames={names?.integrationsNames ?? EMPTY_NAMES}
                        isMobile={isMobile}
                        node={node}
                        pluginsName={names?.pluginsName}
                    />
                    {isActive && projection && (
                        <div className={classes.placeholder}>
                            {projection.parent
                                ? `${wt('Into the folder')} «${folderName.get(projection.parent) ?? ''}»`
                                : wt('Outside folders')}
                        </div>
                    )}
                </div>
            </Box>
        )
    }

    const dragged = drag ? (drag.kind === 'node' ? byUuid.get(drag.id) : null) : null
    const draggedFolder = drag?.kind === 'folder' ? folderOfHeader(drag.id) : null

    return (
        <>
            <DragDropProvider
                modifiers={[RestrictToVerticalAxis]}
                onDragEnd={handleDragEnd}
                onDragMove={handleDragMove}
                onDragOver={handleDragOver}
                onDragStart={handleDragStart}
            >
                <div ref={listRef}>
                    <div
                        style={{
                            height: `${virtualizer.getTotalSize()}px`,
                            width: '100%',
                            position: 'relative'
                        }}
                    >
                        <Container fluid>
                            {virtualizer.getVirtualItems().map((virtualItem) => {
                                const row = rows[virtualItem.index]
                                if (!row) return null
                                return (
                                    <Box
                                        key={row.id}
                                        style={{
                                            position: 'absolute',
                                            marginLeft: isMobile ? '0px' : '16px',
                                            marginRight: isMobile ? '0px' : '16px',
                                            top: 0,
                                            left: 0,
                                            right: 0,
                                            transform: `translateY(${
                                                virtualItem.start - virtualizer.options.scrollMargin
                                            }px)`,
                                            willChange: 'transform'
                                        }}
                                    >
                                        {renderRow(row, virtualItem.index)}
                                    </Box>
                                )
                            })}
                        </Container>
                    </div>
                </div>
                <DragOverlay>
                    {dragged ? (
                        <Container fluid pl={0} pr={0}>
                            <NodeCardWidget
                                handleViewNode={handleViewNode}
                                index={0}
                                integrationsNames={
                                    nodeNames.get(dragged.uuid)?.integrationsNames ?? EMPTY_NAMES
                                }
                                isDragOverlay
                                isMobile={isMobile}
                                node={dragged}
                                pluginsName={nodeNames.get(dragged.uuid)?.pluginsName}
                            />
                        </Container>
                    ) : draggedFolder ? (
                        <WaveFolderHeaderView
                            collapsed
                            name={folderName.get(draggedFolder) ?? ''}
                            nodes={childrenOf(nodeIds, folders, draggedFolder).flatMap(
                                (uuid) => byUuid.get(uuid) ?? []
                            )}
                        />
                    ) : null}
                </DragOverlay>
            </DragDropProvider>

            {editing && (
                <WaveFolderModal
                    folderId={editing}
                    folders={folders}
                    nodes={nodes}
                    onClose={() => setEditing(null)}
                    opened
                />
            )}
        </>
    )
}
