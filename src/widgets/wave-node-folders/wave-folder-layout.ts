import { TWaveNodeFolders } from '@shared/api/hooks/wave/wave-node-folders.hooks'

/**
 * Wave: раскладка списка нод с папками, как в nodeservice. Верхний уровень — папки вперемешку с нодами вне папок
 * (порядок rootOrder), ноды папки — под её шапкой со сдвигом вправо. Во время перетаскивания всё это — плоский
 * список строк; в какую папку попадёт нода, решают соседние строки и сдвиг курсора вправо/влево.
 */

export const headerId = (folderId: string) => `folder:${folderId}`
export const isHeaderId = (id: string) => id.startsWith('folder:')
export const folderOfHeader = (id: string) => id.slice('folder:'.length)

/** Сколько пикселей сдвига курсора — один шаг «в папку / из папки». */
export const INDENT_STEP = 40

export interface IFolderRow {
    depth: 0 | 1
    id: string
    kind: 'folder' | 'node'
    /** Папка, в которой нода (у нод верхнего уровня и у шапок — null). */
    parent: null | string
}

const knownFolder = (folders: TWaveNodeFolders, folderId: string | undefined) =>
    folderId !== undefined && folders.folders.some((folder) => folder.id === folderId)

/** Ноды папки — в порядке Ремны. */
export const childrenOf = (
    nodeIds: readonly string[],
    folders: TWaveNodeFolders,
    folderId: string
) => nodeIds.filter((id) => folders.placement[id] === folderId)

/** Верхний уровень: сохранённый порядок; новые папки — сверху, новые ноды вне папок — внизу. */
export function topLevel(nodeIds: readonly string[], folders: TWaveNodeFolders): string[] {
    const folderIds = folders.folders.map((folder) => headerId(folder.id))
    const rootNodes = nodeIds.filter((id) => !knownFolder(folders, folders.placement[id]))
    const candidates = new Set([...folderIds, ...rootNodes])
    const saved = folders.rootOrder.filter((id) => candidates.has(id))
    const seen = new Set(saved)
    return [
        ...folderIds.filter((id) => !seen.has(id)),
        ...saved,
        ...rootNodes.filter((id) => !seen.has(id))
    ]
}

/** Видимые строки. collapseAll — все папки свёрнуты (пока тянут папку). */
export function buildRows(
    nodeIds: readonly string[],
    folders: TWaveNodeFolders,
    collapsed: ReadonlySet<string>,
    collapseAll = false
): IFolderRow[] {
    return topLevel(nodeIds, folders).flatMap((id): IFolderRow[] => {
        if (!isHeaderId(id)) return [{ id, kind: 'node', depth: 0, parent: null }]
        const folderId = folderOfHeader(id)
        const header: IFolderRow = { id, kind: 'folder', depth: 0, parent: null }
        if (collapseAll || collapsed.has(folderId)) return [header]
        return [
            header,
            ...childrenOf(nodeIds, folders, folderId).map((node): IFolderRow => ({
                id: node,
                kind: 'node',
                depth: 1,
                parent: folderId
            }))
        ]
    })
}

/**
 * Куда встанет нода: глубина по сдвигу курсора, но в границах соседей. Сразу под открытой папкой с нодами или между
 * нодами папки — только в папку; после последней ноды папки или под свёрнутой папкой — решает сдвиг.
 */
export function projectNode(
    rows: readonly IFolderRow[],
    activeId: string,
    startDepth: 0 | 1,
    dx: number
): { depth: 0 | 1; parent: null | string } {
    const index = rows.findIndex((row) => row.id === activeId)
    const prev = index > 0 ? rows[index - 1] : undefined
    const next = rows[index + 1]
    const maxDepth = !prev ? 0 : prev.kind === 'folder' ? 1 : prev.depth
    const minDepth = next && next.kind === 'node' ? next.depth : 0
    const wanted = startDepth + Math.round(dx / INDENT_STEP)
    const depth = Math.max(minDepth, Math.min(maxDepth, wanted)) as 0 | 1
    if (depth === 0 || !prev) return { depth: 0, parent: null }
    return { depth: 1, parent: prev.kind === 'folder' ? folderOfHeader(prev.id) : prev.parent }
}

export interface ILayoutResult {
    order: string[]
    placement: Record<string, string>
    rootOrder: string[]
}

/** Итог после броска: кто в какой папке, порядок верхнего уровня и общий порядок нод для Ремны. */
export function applyDrop(
    rows: readonly IFolderRow[],
    nodeIds: readonly string[],
    folders: TWaveNodeFolders,
    visibleChildren: (folderId: string) => boolean,
    moved?: { id: string; parent: null | string }
): ILayoutResult {
    const placement = { ...folders.placement }
    if (moved) {
        if (moved.parent) placement[moved.id] = moved.parent
        else delete placement[moved.id]
    }
    const parentOf = (row: IFolderRow) => (moved && row.id === moved.id ? moved.parent : row.parent)

    const rootOrder = rows
        .filter((row) => row.kind === 'folder' || parentOf(row) === null)
        .map((row) => row.id)

    const children = (folderId: string) => {
        if (visibleChildren(folderId)) {
            return rows
                .filter((row) => row.kind === 'node' && parentOf(row) === folderId)
                .map((row) => row.id)
        }
        // Свёрнутая папка: её ноды на месте, брошенная на неё нода — в конец.
        const kept = childrenOf(nodeIds, folders, folderId).filter((id) => id !== moved?.id)
        return moved?.parent === folderId ? [...kept, moved.id] : kept
    }

    const order: string[] = []
    for (const id of rootOrder) {
        for (const node of isHeaderId(id) ? children(folderOfHeader(id)) : [id]) {
            if (!order.includes(node)) order.push(node)
        }
    }
    for (const node of nodeIds) if (!order.includes(node)) order.push(node)
    return { order, placement, rootOrder }
}
