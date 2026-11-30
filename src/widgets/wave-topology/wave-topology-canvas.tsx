import { Badge, Box, Button, Card, Group, Stack, Text } from '@mantine/core'
import { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { TbArrowsMaximize, TbFocus2, TbHandMove, TbMinus, TbPlus, TbX } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

/**
 * Wave: холст «Схемы связей» (перенесено из RemnaDrop, AGPL) — свой SVG: перетаскивание холста и карточек,
 * масштаб колесом и кнопками, выделение цепочки выбранного объекта. Только просмотр: ничего не меняет.
 */

export type TVertexKind = 'host' | 'inbound' | 'node' | 'profile' | 'squad'
export type TVertexState = 'disabled' | 'offline' | 'online'

export interface IGraphVertex {
    detail: string
    disabled?: boolean
    hidden?: boolean
    id: string
    kind: TVertexKind
    label: string
    /** Только у нод. */
    state?: TVertexState
}

export interface IGraphEdge {
    from: string
    to: string
}

interface IPoint {
    x: number
    y: number
}

const WIDTH = 198
const HEIGHT = 62
const ROW = 78
const COLUMN = 238
const COLUMNS: Record<TVertexKind, number> = { node: 0, profile: 1, squad: 2, inbound: 3, host: 4 }
const START_PAN: IPoint = { x: 25, y: 32 }

const PAINT: Record<TVertexKind, { fill: string; stroke: string }> = {
    node: { fill: '#143d45', stroke: '#17b4c0' },
    profile: { fill: '#24324b', stroke: '#718acb' },
    inbound: { fill: '#34304a', stroke: '#a18bf0' },
    squad: { fill: '#3a303e', stroke: '#dc91c9' },
    host: { fill: '#2b3a39', stroke: '#54a996' }
}

export const kindLabel = (kind: TVertexKind) =>
    ({
        node: wt('Node'),
        profile: wt('Profile'),
        inbound: wt('Inbound'),
        squad: wt('Squad'),
        host: wt('Host')
    })[kind]

const stateLabel = (state: TVertexState) =>
    ({ online: wt('Online'), offline: wt('No connection'), disabled: wt('Disabled') })[state]

/** Вторая часть верхней строки карточки: состояние ноды, «скрыт» или «отключён». */
function badgeText(vertex: IGraphVertex): string {
    if (vertex.state) return stateLabel(vertex.state)
    if (vertex.kind === 'host' && vertex.hidden) return wt('Hidden')
    if (vertex.disabled) return wt('Disabled')
    return ''
}

const nextZoom = (value: number, delta: number) =>
    Math.min(2.25, Math.max(0.45, Math.round((value + delta) * 100) / 100))

const truncate = (value: string, max: number) =>
    value.length > max ? `${value.slice(0, max - 1)}…` : value

const isBad = (vertex: IGraphVertex) =>
    vertex.state === 'offline' || vertex.state === 'disabled' || !!vertex.disabled

/** Цепочка выбранного объекта: всё, что ведёт к нему (слева), и всё, что от него идёт (справа). */
function chainOf(selected: null | string, edges: IGraphEdge[]): Set<string> {
    const result = new Set<string>()
    if (!selected) return result
    result.add(selected)
    const walk = (forward: boolean) => {
        const queue = [selected]
        const seen = new Set([selected])
        while (queue.length) {
            const current = queue.shift()!
            for (const edge of edges) {
                const [from, to] = forward ? [edge.from, edge.to] : [edge.to, edge.from]
                if (from === current && !seen.has(to)) {
                    seen.add(to)
                    result.add(to)
                    queue.push(to)
                }
            }
        }
    }
    walk(true)
    walk(false)
    return result
}

export function WaveTopologyCanvas({
    edges,
    vertices
}: {
    edges: IGraphEdge[]
    vertices: IGraphVertex[]
}) {
    const [zoom, setZoom] = useState(1)
    const [fullScreen, setFullScreen] = useState(false)
    const [pan, setPan] = useState<IPoint>(START_PAN)
    const [selected, setSelected] = useState<null | string>(null)
    const [offsets, setOffsets] = useState<Record<string, IPoint>>({})
    const [viewportWidth, setViewportWidth] = useState(1250)
    const viewport = useRef<HTMLDivElement>(null)
    const svg = useRef<SVGSVGElement>(null)
    const dragging = useRef<{
        id: null | string
        point: IPoint
        startOffset: IPoint
        startPan: IPoint
    } | null>(null)

    useEffect(() => {
        if (!viewport.current) return undefined
        const observer = new ResizeObserver((entries) =>
            setViewportWidth(entries[0]?.contentRect.width ?? 1250)
        )
        observer.observe(viewport.current)
        return () => observer.disconnect()
    }, [])

    // Колесо — масштаб. Слушатель не пассивный, иначе страница прокрутится вместе с масштабом;
    // с Ctrl/Alt/Shift колесо работает как обычно.
    useEffect(() => {
        const element = svg.current
        if (!element) return undefined
        const onWheel = (event: WheelEvent) => {
            if (event.ctrlKey || event.altKey || event.shiftKey) return
            event.preventDefault()
            setZoom((value) => nextZoom(value, event.deltaY > 0 ? -0.08 : 0.08))
        }
        element.addEventListener('wheel', onWheel, { passive: false })
        return () => element.removeEventListener('wheel', onWheel)
    }, [])

    // Колонки по видам, каждая по центру относительно самой длинной.
    const { base, maxRows } = useMemo(() => {
        const counts: Partial<Record<TVertexKind, number>> = {}
        for (const vertex of vertices) counts[vertex.kind] = (counts[vertex.kind] ?? 0) + 1
        const max = Math.max(1, ...Object.values(counts))
        const next: Partial<Record<TVertexKind, number>> = {}
        const positions = new Map<string, IPoint>()
        for (const vertex of vertices) {
            const index = next[vertex.kind] ?? 0
            next[vertex.kind] = index + 1
            const count = counts[vertex.kind] ?? 1
            positions.set(vertex.id, {
                x: COLUMNS[vertex.kind] * COLUMN,
                y: ((max - count) * ROW) / 2 + index * ROW
            })
        }
        return { base: positions, maxRows: max }
    }, [vertices])

    const position = (id: string): IPoint => {
        const point = base.get(id) ?? { x: 0, y: 0 }
        const delta = offsets[id] ?? { x: 0, y: 0 }
        return { x: point.x + delta.x, y: point.y + delta.y }
    }

    const graphWidth = Math.max(
        1250,
        ...vertices.map((vertex) => position(vertex.id).x + WIDTH + 80)
    )
    const graphHeight = Math.max(
        680,
        maxRows * ROW + 90,
        ...vertices.map((vertex) => position(vertex.id).y + HEIGHT + 80)
    )
    const canvasWidth = Math.ceil(Math.max(viewportWidth, graphWidth * zoom + Math.max(0, pan.x)))
    const canvasHeight = Math.ceil(Math.max(680, graphHeight * zoom + Math.max(0, pan.y)))

    const chain = useMemo(
        () => chainOf(vertices.some((vertex) => vertex.id === selected) ? selected : null, edges),
        [selected, vertices, edges]
    )
    const active = vertices.find((vertex) => vertex.id === selected)

    const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
        if (event.button !== 0) return
        event.preventDefault()
        const id =
            (event.target as Element).closest('[data-vertex]')?.getAttribute('data-vertex') ?? null
        dragging.current = {
            id,
            point: { x: event.clientX, y: event.clientY },
            startPan: pan,
            startOffset: id ? (offsets[id] ?? { x: 0, y: 0 }) : pan
        }
        setSelected(id)
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
        const drag = dragging.current
        if (!drag) return
        const dx = event.clientX - drag.point.x
        const dy = event.clientY - drag.point.y
        if (drag.id) {
            const id = drag.id
            setOffsets((prev) => ({
                ...prev,
                [id]: { x: drag.startOffset.x + dx / zoom, y: drag.startOffset.y + dy / zoom }
            }))
        } else {
            setPan({ x: drag.startPan.x + dx, y: drag.startPan.y + dy })
        }
    }

    const onPointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
        dragging.current = null
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
        }
    }

    const resetView = () => {
        setOffsets({})
        setPan(START_PAN)
        setZoom(1)
        setSelected(null)
    }
    const changeZoom = (delta: number) => setZoom((value) => nextZoom(value, delta))

    return (
        <Card
            padding="md"
            radius="md"
            style={
                fullScreen
                    ? {
                          position: 'fixed',
                          inset: 10,
                          zIndex: 2000,
                          overflow: 'auto',
                          background: 'var(--mantine-color-body)'
                      }
                    : undefined
            }
            withBorder
        >
            <Stack gap="sm">
                <Group align="center" justify="space-between" wrap="wrap">
                    <Text c="dimmed" size="xs">
                        {wt(
                            'Click an object to highlight its chain; drag cards and the canvas, zoom with the wheel'
                        )}
                    </Text>
                    <Group gap="xs">
                        <Button
                            aria-label={wt('Zoom out')}
                            onClick={() => changeZoom(-0.2)}
                            size="compact-sm"
                            variant="light"
                        >
                            <TbMinus size={15} />
                        </Button>
                        <Badge variant="light">{Math.round(zoom * 100)}%</Badge>
                        <Button
                            aria-label={wt('Zoom in')}
                            onClick={() => changeZoom(0.2)}
                            size="compact-sm"
                            variant="light"
                        >
                            <TbPlus size={15} />
                        </Button>
                        <Button
                            leftSection={<TbFocus2 size={16} />}
                            onClick={resetView}
                            size="compact-sm"
                            variant="default"
                        >
                            {wt('Reset view')}
                        </Button>
                        <Button
                            leftSection={
                                fullScreen ? <TbX size={16} /> : <TbArrowsMaximize size={16} />
                            }
                            onClick={() => setFullScreen((value) => !value)}
                            size="compact-sm"
                            variant="default"
                        >
                            {fullScreen ? wt('Close') : wt('Full screen')}
                        </Button>
                    </Group>
                </Group>

                <Box
                    ref={viewport}
                    style={{
                        border: '1px solid var(--mantine-color-default-border)',
                        borderRadius: 12,
                        overflow: 'auto',
                        maxHeight: fullScreen ? 'calc(100vh - 150px)' : '78vh',
                        background: '#121820'
                    }}
                >
                    <svg
                        aria-label={wt('Scheme of nodes, profiles, squads, inbounds and hosts')}
                        height={canvasHeight}
                        onPointerCancel={onPointerUp}
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        ref={svg}
                        role="group"
                        style={{
                            touchAction: 'none',
                            userSelect: 'none',
                            WebkitUserSelect: 'none',
                            cursor: 'grab'
                        }}
                        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                        width={canvasWidth}
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <defs>
                            <pattern
                                height="24"
                                id="wave-topology-grid"
                                patternUnits="userSpaceOnUse"
                                width="24"
                            >
                                <circle cx="1" cy="1" fill="#35414a" opacity=".55" r="1" />
                            </pattern>
                            <marker
                                id="wave-topology-arrow"
                                markerHeight="6"
                                markerWidth="6"
                                orient="auto-start-reverse"
                                refX="9"
                                refY="5"
                                viewBox="0 0 10 10"
                            >
                                <path d="M0 0 L10 5 L0 10 Z" fill="#6b8298" />
                            </marker>
                        </defs>
                        <rect fill="url(#wave-topology-grid)" height={canvasHeight} width={canvasWidth} />
                        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                            {edges.map((edge) => {
                                const start = position(edge.from)
                                const end = position(edge.to)
                                const lit = chain.has(edge.from) && chain.has(edge.to)
                                const y1 = start.y + HEIGHT / 2
                                const y2 = end.y + HEIGHT / 2
                                return (
                                    <path
                                        d={`M${start.x + WIDTH} ${y1} C${start.x + WIDTH + 44} ${y1},${end.x - 44} ${y2},${end.x} ${y2}`}
                                        fill="none"
                                        key={`${edge.from}>${edge.to}`}
                                        markerEnd="url(#wave-topology-arrow)"
                                        stroke={lit ? '#46d3d5' : '#617588'}
                                        strokeOpacity={selected && !lit ? 0.2 : 1}
                                        strokeWidth={lit ? 2.8 : 1.6}
                                        vectorEffect="non-scaling-stroke"
                                    />
                                )
                            })}
                            {vertices.map((vertex) => {
                                const point = position(vertex.id)
                                const paint = PAINT[vertex.kind]
                                const isActive = selected === vertex.id
                                const inChain = chain.has(vertex.id)
                                const badge = badgeText(vertex)
                                let stroke = paint.stroke
                                if (isActive) stroke = '#ffffff'
                                else if (inChain) stroke = '#46d3d5'
                                else if (isBad(vertex)) stroke = '#ad6565'
                                else if (vertex.hidden) stroke = '#a78bfa'
                                return (
                                    <g
                                        aria-label={`${kindLabel(vertex.kind)}: ${vertex.label}${badge ? ` · ${badge}` : ''}`}
                                        data-vertex={vertex.id}
                                        key={vertex.id}
                                        onFocus={() => setSelected(vertex.id)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault()
                                                setSelected(vertex.id)
                                            }
                                        }}
                                        opacity={selected && !inChain ? 0.3 : 1}
                                        role="button"
                                        style={{ cursor: 'move', outline: 'none' }}
                                        tabIndex={0}
                                        transform={`translate(${point.x} ${point.y})`}
                                    >
                                        <rect
                                            fill={paint.fill}
                                            height={HEIGHT}
                                            rx={14}
                                            stroke={stroke}
                                            strokeWidth={isActive ? 2.8 : inChain ? 2.2 : 1.4}
                                            width={WIDTH}
                                        />
                                        <rect fill={paint.stroke} height="18" rx="3" width="7" x="12" y="10" />
                                        <text
                                            fill={vertex.state === 'offline' ? '#f3a7a7' : '#bbccd9'}
                                            fontSize="11"
                                            fontWeight="600"
                                            x="28"
                                            y="24"
                                        >
                                            {truncate(
                                                `${kindLabel(vertex.kind)}${badge ? ` · ${badge}` : ''}`.toUpperCase(),
                                                26
                                            )}
                                        </text>
                                        <text fill="#ffffff" fontSize="13" fontWeight="650" x="14" y="40">
                                            {truncate(vertex.label, 23)}
                                        </text>
                                        <text fill="#b5c4d2" fontSize="10" x="14" y="55">
                                            {truncate(vertex.detail, 30)}
                                        </text>
                                    </g>
                                )
                            })}
                        </g>
                    </svg>
                </Box>

                <Group gap="xs" wrap="wrap">
                    <TbHandMove size={16} />
                    <Text c="dimmed" size="xs">
                        {wt('Cards')}: {vertices.length} · {wt('Links')}: {edges.length}
                        {active ? ` · ${wt('In the chain')}: ${chain.size}` : ''}.{' '}
                        {wt('Moving cards does not change the panel settings')}
                    </Text>
                </Group>

                {active && (
                    <Card padding="sm" radius="md" withBorder>
                        <Group justify="space-between" wrap="wrap">
                            <div>
                                <Text fw={700}>{active.label}</Text>
                                <Text c="dimmed" size="xs">
                                    {kindLabel(active.kind)} · {active.detail}
                                </Text>
                            </div>
                            <Badge
                                color={
                                    active.state === 'online'
                                        ? 'teal'
                                        : isBad(active)
                                          ? 'red'
                                          : active.hidden
                                            ? 'violet'
                                            : 'cyan'
                                }
                                variant="light"
                            >
                                {badgeText(active) || wt('In the chain')}
                            </Badge>
                        </Group>
                    </Card>
                )}
            </Stack>
        </Card>
    )
}
