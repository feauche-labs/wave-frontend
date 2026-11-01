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
import { useReducedMotion } from '@mantine/hooks'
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
/** Папка открывается и закрывается за 0,17 с — как в nodeservice. */
const MOTION_MS = 170
const MOTION_EASE = 'cubic-bezier(0.2, 0, 0, 1)'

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

/** Папку открывают или закрывают: её ноды выезжают из-под шапки или уезжают под неё. */
interface IMotion {
    folderId: string
    /** Ноды папки сложены под шапкой: высота строки 0, прозрачные. */
    folded: boolean
    ids: ReadonlySet<string>
    kind: 'close' | 'open'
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
    const reduceMotion = useReducedMotion()
    const [motion, setMotion] = useState<IMotion | null>(null)
    // Номер текущего движения: отложенные шаги прежнего (папку нажали снова) ничего не делают.
    const motionRef = useRef(0)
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

    useEffect(
        () => () => {
            motionRef.current += 1
        },
        []
    )

    const virtualizer = useWindowVirtualizer({
        count: rows.length,
        estimateSize: (index) => {
            const row = rows[index]
            if (row && motion?.folded && motion.ids.has(row.id)) return 0
            return row?.kind === 'folder' ? 60 : isMobile ? 190 : 90
        },
        // Пока папка открывается, соседние строки не пропадают на полпути, а доезжают.
        overscan: motion ? 40 : 7,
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

    const saveCollapsed = (next: Set<string>) => {
        setCollapsed(next)
        try {
            localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]))
        } catch {
            // Браузер не даёт сохранить — папки просто откроются при следующем заходе.
        }
    }

    /** Какие папки закрыты, если доиграть текущее движение: закрываемая — уже закрыта. */
    const settledCollapsed = () => {
        const next = new Set(collapsed)
        if (motion?.kind === 'close') next.add(motion.folderId)
        return next
    }

    /** Шаг движения — через кадр (или через ms), если папку за это время не нажали снова. */
    const later = (token: number, step: () => void, ms?: number) => {
        const run = () => {
            if (motionRef.current === token) step()
        }
        if (ms === undefined) requestAnimationFrame(() => requestAnimationFrame(run))
        else window.setTimeout(run, ms)
    }

    const toggle = (folderId: string) => {
        const token = ++motionRef.current
        const current = settledCollapsed()
        const opening = current.has(folderId)
        const next = new Set(current)
        if (opening) next.delete(folderId)
        else next.add(folderId)
        const ids = new Set(childrenOf(nodeIds, folders, folderId))
        if (reduceMotion || !ids.size) {
            setMotion(null)
            saveCollapsed(next)
            setRows(buildRows(nodeIds, folders, next))
            return
        }
        // Открытие: ноды встают сложенными под шапкой и через кадр едут на место; закрытие — наоборот, а убираются
        // из списка, когда доехали.
        const shown = opening ? next : current
        saveCollapsed(shown)
        setRows(buildRows(nodeIds, folders, shown))
        setMotion({
            folderId,
            folded: motion?.folderId === folderId ? motion.folded : opening,
            ids,
            kind: opening ? 'open' : 'close'
        })
        later(token, () => {
            setMotion((prev) => prev && { ...prev, folded: !opening })
            later(
                token,
                () => {
                    setMotion(null)
                    if (opening) return
                    saveCollapsed(next)
                    setRows(buildRows(nodeIds, folders, next))
                },
                MOTION_MS + 30
            )
        })
    }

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
            cancelProps: { variant: 'subtle' },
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
        // Папку ещё открывают или закрывают — доиграть сразу.
        const settled = motion ? settledCollapsed() : collapsed
        if (motion) {
            motionRef.current += 1
            setMotion(null)
            saveCollapsed(settled)
            if (row.kind === 'node') setRows(buildRows(nodeIds, folders, settled))
        }
        draggingRef.current = true
        onDraggingChange(true)
        startXRef.current = pointerX(event.operation.activatorEvent) ?? 0
        setDx(0)
        setDrag({ id, kind: row.kind, startDepth: row.depth })
        // Папку переставляют среди папок и нод верхнего уровня — на время перетаскивания все папки свёрнуты.
        if (row.kind === 'folder') setRows(buildRows(nodeIds, folders, settled, true))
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
                <WaveFolderHeader
                    collapsed={
                        collapsed.has(folderId) ||
                        drag?.kind === 'folder' ||
                        (motion?.kind === 'close' && motion.folderId === folderId)
                    }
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
            )
        }

        const node = byUuid.get(row.id)
        if (!node) return null
        const names = nodeNames.get(row.id)
        const depth = isActive && projection ? projection.depth : row.depth
        return (
            <Box className={depth === 1 ? classes.inFolder : undefined}>
                <div className={isActive ? classes.ghost : undefined}>
                    <NodeCardWidget
                        handleViewNode={handleViewNode}
                        index={index}
                        integrationsNames={names?.integrationsNames ?? EMPTY_NAMES}
                        isMobile={isMobile}
                        node={node}
                        pluginsName={names?.pluginsName}
                    />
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
                                const moving = motion?.ids.has(row.id) ?? false
                                return (
                                    <Box
                                        key={row.id}
                                        style={{
                                            // Уходящие ноды гаснут быстрее, чем едут соседи, — не просвечивают сквозь них.
                                            transition: motion
                                                ? `transform ${MOTION_MS}ms ${MOTION_EASE}, opacity ${
                                                      motion.kind === 'close' ? 110 : MOTION_MS
                                                  }ms ${MOTION_EASE}`
                                                : undefined,
                                            opacity: moving && motion?.folded ? 0 : undefined,
                                            pointerEvents: moving ? 'none' : undefined,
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
                        <div
                            className={classes.lifted}
                            style={{
                                // Нода под курсором сдвигается вправо, когда ляжет в папку, и влево — когда выйдет.
                                transform:
                                    projection && drag
                                        ? `translateX(${(projection.depth - drag.startDepth) * (isMobile ? 8 : 18)}px)`
                                        : undefined
                            }}
                        >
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
                            {projection && (
                                <span
                                    className={classes.dropHint}
                                    data-into={projection.parent ? true : undefined}
                                >
                                    {projection.parent
                                        ? `${wt('Into the folder')} «${folderName.get(projection.parent) ?? ''}»`
                                        : wt('Outside folders')}
                                </span>
                            )}
                        </div>
                    ) : draggedFolder ? (
                        <WaveFolderHeaderView
                            collapsed
                            lifted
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
