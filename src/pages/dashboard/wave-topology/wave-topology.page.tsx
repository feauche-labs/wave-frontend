import {
    Alert,
    Badge,
    Button,
    Card,
    Group,
    MultiSelect,
    Skeleton,
    Stack,
    Switch,
    Text,
    TextInput
} from '@mantine/core'
import {
    IGraphEdge,
    IGraphVertex,
    WaveTopologyCanvas
} from '@widgets/wave-topology/wave-topology-canvas'
import { useMemo, useState } from 'react'
import { TbHierarchy3, TbRefresh, TbSearch } from 'react-icons/tb'

import {
    useGetConfigProfiles,
    useGetHosts,
    useGetInternalSquads,
    useGetNodes
} from '@shared/api/hooks'
import { wt } from '@shared/i18n/wave-translate'
import { Page, PageHeaderShared } from '@shared/ui'

/** Больше карточек холст показывает медленно и неразборчиво — просим сузить выбор. */
const MAX_VERTICES = 350

/**
 * Wave: «Схема связей» — нода → профиль конфигурации → внутренний сквад → inbound → хост
 * (перенесено из RemnaDrop, AGPL). Строится из обычных API панели, только просмотр.
 */
export function WaveTopologyPage() {
    const nodesQuery = useGetNodes()
    const profilesQuery = useGetConfigProfiles()
    const hostsQuery = useGetHosts()
    const squadsQuery = useGetInternalSquads()

    // null — «все ноды» (и новые тоже), а не «ничего не выбрано».
    const [selection, setSelection] = useState<null | string[]>(null)
    const [query, setQuery] = useState('')
    const [includeDisabled, setIncludeDisabled] = useState(false)

    const nodes = useMemo(
        () => [...(nodesQuery.data ?? [])].sort((a, b) => a.viewPosition - b.viewPosition),
        [nodesQuery.data]
    )
    const visibleNodes = useMemo(
        () => nodes.filter((node) => selection === null || selection.includes(node.uuid)),
        [nodes, selection]
    )

    const graph = useMemo(() => {
        const profiles = profilesQuery.data?.configProfiles ?? []
        const hosts = hostsQuery.data ?? []
        const squads = squadsQuery.data?.internalSquads ?? []

        const vertices: IGraphVertex[] = []
        const edges: IGraphEdge[] = []
        const seen = new Set<string>()
        const seenEdges = new Set<string>()
        const add = (vertex: IGraphVertex) => {
            if (seen.has(vertex.id)) return
            seen.add(vertex.id)
            vertices.push(vertex)
        }
        const link = (from: string, to: string) => {
            const id = `${from}>${to}`
            if (seenEdges.has(id)) return
            seenEdges.add(id)
            edges.push({ from, to })
        }

        const shownNodes = visibleNodes.filter((node) => includeDisabled || !node.isDisabled)
        const chosen = new Set(shownNodes.map((node) => node.uuid))
        const inboundIds = new Set<string>()
        const inboundProfiles = new Map<string, Set<string>>()

        for (const node of shownNodes) {
            const nodeId = `node:${node.uuid}`
            add({
                id: nodeId,
                kind: 'node',
                label: node.name,
                detail: node.port ? `${node.address}:${node.port}` : node.address,
                disabled: node.isDisabled,
                state: node.isDisabled ? 'disabled' : node.isConnected ? 'online' : 'offline'
            })
            const profileUuid = node.configProfile.activeConfigProfileUuid
            if (!profileUuid) continue
            const profile = profiles.find((item) => item.uuid === profileUuid)
            const profileId = `profile:${profileUuid}`
            add({
                id: profileId,
                kind: 'profile',
                label: profile?.name ?? wt('Profile'),
                detail: wt('Config profile')
            })
            link(nodeId, profileId)
            for (const inbound of node.configProfile.activeInbounds) {
                inboundIds.add(inbound.uuid)
                if (!inboundProfiles.has(inbound.uuid)) inboundProfiles.set(inbound.uuid, new Set())
                inboundProfiles.get(inbound.uuid)!.add(profileUuid)
                add({
                    id: `inbound:${inbound.uuid}`,
                    kind: 'inbound',
                    label: inbound.tag,
                    detail: `${inbound.type}${inbound.port ? ` :${inbound.port}` : ''}`
                })
            }
        }

        // Профиль → сквад → inbound; inbound без сквада — сразу от профиля.
        const inSquad = new Set<string>()
        for (const squad of squads) {
            const related = squad.inbounds.filter((inbound) => inboundIds.has(inbound.uuid))
            if (!related.length) continue
            const squadId = `squad:${squad.uuid}`
            add({
                id: squadId,
                kind: 'squad',
                label: squad.name,
                detail: `${wt('Users')}: ${squad.info.membersCount}`
            })
            for (const inbound of related) {
                inSquad.add(inbound.uuid)
                for (const profileUuid of inboundProfiles.get(inbound.uuid) ?? []) {
                    link(`profile:${profileUuid}`, squadId)
                }
                link(squadId, `inbound:${inbound.uuid}`)
            }
        }
        for (const [inboundUuid, profileUuids] of inboundProfiles) {
            if (inSquad.has(inboundUuid)) continue
            for (const profileUuid of profileUuids) {
                link(`profile:${profileUuid}`, `inbound:${inboundUuid}`)
            }
        }

        const search = query.trim().toLowerCase()
        const matchingHosts = hosts.filter(
            (host) =>
                (includeDisabled || !host.isDisabled) &&
                host.nodes.some((uuid) => chosen.has(uuid)) &&
                (!search ||
                    `${host.remark} ${host.address} ${host.port}`.toLowerCase().includes(search))
        )
        for (const host of matchingHosts) {
            const hostId = `host:${host.uuid}`
            add({
                id: hostId,
                kind: 'host',
                label: host.remark || host.address,
                detail: `${host.address}:${host.port}`,
                disabled: host.isDisabled,
                hidden: host.isHidden
            })
            // Хост без inbound на выбранных нодах остаётся виден, но без связи — прямой связи с нодой нет.
            const inboundUuid = host.inbound.configProfileInboundUuid
            if (inboundUuid && inboundIds.has(inboundUuid)) link(`inbound:${inboundUuid}`, hostId)
        }

        const cut = vertices.length > MAX_VERTICES
        const shown = cut ? vertices.slice(0, MAX_VERTICES) : vertices
        const ids = new Set(shown.map((vertex) => vertex.id))
        return {
            vertices: shown,
            edges: cut ? edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)) : edges,
            cut,
            nodes: shownNodes.length,
            hosts: matchingHosts.length,
            squads: shown.filter((vertex) => vertex.kind === 'squad').length
        }
    }, [visibleNodes, profilesQuery.data, hostsQuery.data, squadsQuery.data, includeDisabled, query])

    const queries = [nodesQuery, profilesQuery, hostsQuery, squadsQuery]
    const loading = queries.some((item) => item.isLoading)
    const failed = queries.some((item) => item.isError)
    const fetching = queries.some((item) => item.isFetching)

    return (
        <Page title={wt('Connection scheme')}>
            <PageHeaderShared
                actions={
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={16} />}
                        loading={fetching}
                        onClick={() => queries.forEach((item) => void item.refetch())}
                        variant="light"
                    >
                        {wt('Refresh')}
                    </Button>
                }
                description={wt('Nodes → profiles → squads → inbounds → hosts')}
                icon={<TbHierarchy3 size={24} />}
                title={wt('Connection scheme')}
            />

            <Stack gap="md">
                <Card p="sm" radius="md" withBorder>
                    <Stack gap="xs">
                        <Group align="flex-end" gap="xs" wrap="wrap">
                            <MultiSelect
                                clearable
                                data={nodes.map((node) => ({ value: node.uuid, label: node.name }))}
                                label={wt('Nodes')}
                                maxDropdownHeight={300}
                                onChange={setSelection}
                                placeholder={wt('Choose one or more nodes')}
                                searchable
                                size="sm"
                                style={{ flex: '2 1 280px' }}
                                value={selection ?? nodes.map((node) => node.uuid)}
                            />
                            <Button onClick={() => setSelection(null)} size="sm" variant="light">
                                {wt('Select all')}
                            </Button>
                            <Button
                                color="gray"
                                onClick={() => setSelection([])}
                                size="sm"
                                variant="subtle"
                            >
                                {wt('Clear')}
                            </Button>
                        </Group>
                        <Group align="center" gap="sm" wrap="wrap">
                            <TextInput
                                aria-label={wt('Find a host')}
                                leftSection={<TbSearch size={15} />}
                                onChange={(event) => setQuery(event.currentTarget.value)}
                                placeholder={wt('Find a host by name, address or port')}
                                size="sm"
                                style={{ flex: '1 1 220px' }}
                                value={query}
                            />
                            <Switch
                                checked={includeDisabled}
                                label={wt('Show disabled')}
                                onChange={(event) => setIncludeDisabled(event.currentTarget.checked)}
                                size="sm"
                            />
                            <Badge color="gray" variant="light">
                                {wt('Nodes')}: {graph.nodes} · {wt('Squads')}: {graph.squads} ·{' '}
                                {wt('Hosts')}: {graph.hosts}
                            </Badge>
                        </Group>
                    </Stack>
                </Card>

                {failed && (
                    <Alert color="red" variant="light">
                        {wt('Could not load nodes, profiles, squads or hosts. Try to refresh the page')}
                    </Alert>
                )}

                {loading ? (
                    <Skeleton h={480} radius="md" />
                ) : !graph.nodes ? (
                    <Alert color="blue" variant="light">
                        {wt('Choose at least one node')}
                    </Alert>
                ) : (
                    <WaveTopologyCanvas edges={graph.edges} vertices={graph.vertices} />
                )}

                {graph.cut && (
                    <Alert color="yellow" variant="light">
                        {wt(
                            'Only the first {n} cards are shown. Choose fewer nodes or search for hosts'
                        ).replace('{n}', String(MAX_VERTICES))}
                    </Alert>
                )}

                <Text c="dimmed" size="xs">
                    {wt(
                        'Node status and the number of users in squads come from the panel. The scheme only shows links and changes nothing'
                    )}
                </Text>
            </Stack>
        </Page>
    )
}
