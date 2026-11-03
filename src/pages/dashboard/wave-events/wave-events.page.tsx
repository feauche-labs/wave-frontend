import {
    Button,
    Card,
    Group,
    Loader,
    SegmentedControl,
    SimpleGrid,
    Stack,
    Text,
    TextInput,
    ThemeIcon
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { WaveEventRow } from '@widgets/wave-events/wave-event-row'
import classes from '@widgets/wave-events/wave-events.module.css'
import { dayLabel } from '@widgets/wave-events/wave-events.texts'
import { Fragment, useState } from 'react'
import {
    TbActivityHeartbeat,
    TbAlertTriangle,
    TbCircleCheck,
    TbHandStop,
    TbSearch,
    TbSettings,
    TbShieldCheck,
    TbTimeline,
    TbTrash
} from 'react-icons/tb'
import { useNavigate, useSearchParams } from 'react-router'

import {
    TWaveIncidentFilter,
    TWaveIncidentListItem,
    useGetWaveIncidents,
    useGetWaveIncidentsSummary,
    useWaveIncidentActions
} from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'
import { wt } from '@shared/i18n/wave-translate'
import { Page, PageHeaderShared } from '@shared/ui'
import { MetricCardShared } from '@shared/ui/metrics/metric-card'
import { WavePagination } from '@shared/ui/wave-pagination/wave-pagination'

const PAGE_SIZE_KEY = 'wave-events-page-size'

/** Сколько событий на странице — запоминается в этом браузере. */
const readPageSize = () => {
    try {
        const value = Number(localStorage.getItem(PAGE_SIZE_KEY))
        return [10, 25, 50, 100].includes(value) ? value : 25
    } catch {
        return 25
    }
}

const savePageSize = (value: number) => {
    try {
        localStorage.setItem(PAGE_SIZE_KEY, String(value))
    } catch {
        // Хранилище недоступно (приватный режим) — просто не запомним.
    }
}

/** Группы ленты: «Сейчас» — все активные (всегда сверху), дальше завершённые по дням. */
function groupFeed(items: TWaveIncidentListItem[]) {
    const active = items.filter((item) => item.status === 'open')
    const groups: { items: TWaveIncidentListItem[]; title: string }[] = active.length
        ? [{ title: wt('Now'), items: active }]
        : []
    for (const item of items) {
        if (item.status === 'open') continue
        const title = dayLabel(item.openedAt)
        const last = groups.at(-1)
        if (last && last.title === title && last.title !== wt('Now')) last.items.push(item)
        else groups.push({ title, items: [item] })
    }
    return groups
}

/** Wave: страница «События» — сбои и предупреждения по нодам, лента по дням. */
export function WaveEventsPage() {
    const navigate = useNavigate()
    const [filter, setFilter] = useState<TWaveIncidentFilter>('all')
    // ?q= — поиск сразу задан (например, «Все» из окна ноды открывает события этой ноды).
    const [searchParams] = useSearchParams()
    const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
    const [q] = useDebouncedValue(search.trim(), 400)
    const { data: summary, isLoading: summaryLoading } = useGetWaveIncidentsSummary()
    const [page, setPage] = useState(1)
    const [size, setSize] = useState(readPageSize)
    const { data, isLoading } = useGetWaveIncidents({
        filter,
        q,
        start: (page - 1) * size,
        size
    })
    const { removeResolved } = useWaveIncidentActions()

    const items = data?.items ?? []
    const groups = groupFeed(items)
    const today = new Date().toDateString()

    const confirmRemoveResolved = () =>
        modals.openConfirmModal({
            title: wt('Delete finished events?'),
            children: (
                <Text size="sm">
                    {wt('Active events stay. Finished ones are deleted for good.')}
                </Text>
            ),
            labels: { confirm: wt('Delete'), cancel: wt('Cancel') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: () => void removeResolved()
        })

    return (
        <Page title={wt('Events')}>
            <PageHeaderShared
                actions={
                    <Group gap="xs">
                        <Button
                            color="gray"
                            leftSection={<TbTrash size={16} />}
                            onClick={confirmRemoveResolved}
                            variant="light"
                        >
                            {wt('Delete finished')}
                        </Button>
                        <Button
                            color="gray"
                            leftSection={<TbSettings size={16} />}
                            onClick={() =>
                                navigate(
                                    `${ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS}?section=monitoring`
                                )
                            }
                            variant="light"
                        >
                            {wt('Monitoring settings')}
                        </Button>
                    </Group>
                }
                description={wt('Failures and warnings on nodes — the panel notices them itself')}
                icon={<TbActivityHeartbeat size={24} />}
                title={wt('Events')}
            />

            <Stack gap="md">
                <SimpleGrid cols={{ base: 1, xs: 2, xl: 4 }} spacing="xs">
                    <MetricCardShared
                        iconColor="red"
                        IconComponent={TbAlertTriangle}
                        iconVariant="soft"
                        isLoading={summaryLoading}
                        title={wt('Active now')}
                        value={summary?.active ?? 0}
                    />
                    <MetricCardShared
                        iconColor="cyan"
                        IconComponent={TbTimeline}
                        iconVariant="soft"
                        isLoading={summaryLoading}
                        title={wt('Events in 7 days')}
                        value={summary?.week ?? 0}
                    />
                    <MetricCardShared
                        iconColor="teal"
                        IconComponent={TbCircleCheck}
                        iconVariant="soft"
                        isLoading={summaryLoading}
                        title={wt('Went away by themselves')}
                        value={summary?.autoResolved ?? 0}
                    />
                    <MetricCardShared
                        iconColor="gray"
                        IconComponent={TbHandStop}
                        iconVariant="soft"
                        isLoading={summaryLoading}
                        title={wt('Closed manually')}
                        value={summary?.manual ?? 0}
                    />
                </SimpleGrid>

                <Group gap="sm" wrap="wrap">
                    <SegmentedControl
                        data={[
                            { value: 'all', label: wt('All') },
                            {
                                value: 'active',
                                label: summary?.active
                                    ? `${wt('Active events')} · ${summary.active}`
                                    : wt('Active events')
                            },
                            { value: 'resolved', label: wt('Finished') }
                        ]}
                        onChange={(value) => {
                            setFilter(value as TWaveIncidentFilter)
                            setPage(1)
                        }}
                        value={filter}
                    />
                    <TextInput
                        leftSection={<TbSearch size={16} />}
                        onChange={(event) => {
                            setSearch(event.currentTarget.value)
                            setPage(1)
                        }}
                        placeholder={wt('Search by node or provider')}
                        style={{ flex: 1, maxWidth: 360 }}
                        value={search}
                    />
                </Group>

                {isLoading ? (
                    <Group justify="center" py="xl">
                        <Loader color="cyan" type="dots" />
                    </Group>
                ) : items.length === 0 ? (
                    <Card p="xl">
                        <Group gap="md" justify="center" wrap="nowrap">
                            <ThemeIcon color="teal" radius="lg" size="xl" variant="soft">
                                <TbShieldCheck size={24} />
                            </ThemeIcon>
                            <Stack gap={2}>
                                <Text c="white" fw={600}>
                                    {filter === 'active' || !summary?.week
                                        ? wt('All is well — no active events')
                                        : wt('Nothing found')}
                                </Text>
                                <Text c="dimmed" size="sm">
                                    {wt(
                                        'The panel checks the nodes every 10 seconds. If something happens, the event appears here and in Telegram.'
                                    )}
                                </Text>
                            </Stack>
                        </Group>
                    </Card>
                ) : (
                    <div>
                        {groups.map((group) => (
                            <Fragment key={group.title}>
                                <Text
                                    c="dimmed"
                                    className={classes.groupTitle}
                                    fw={600}
                                    size="xs"
                                    tt="uppercase"
                                >
                                    {group.title}
                                </Text>
                                <Card className={classes.feed}>
                                    {group.items.map((item) => {
                                        const withDate =
                                            new Date(item.openedAt).toDateString() !== today
                                        return (
                                            <Fragment key={item.uuid}>
                                                <WaveEventRow incident={item} withDate={withDate} />
                                                {item.members?.map((member) => (
                                                    <WaveEventRow
                                                        incident={member}
                                                        key={member.uuid}
                                                        member
                                                        withDate={withDate}
                                                    />
                                                ))}
                                            </Fragment>
                                        )
                                    })}
                                </Card>
                            </Fragment>
                        ))}
                        <Card mt="md" py={4}>
                            <WavePagination
                                onPage={(next) => {
                                    setPage(next)
                                    window.scrollTo({ top: 0 })
                                }}
                                onSize={(next) => {
                                    setSize(next)
                                    setPage(1)
                                    savePageSize(next)
                                }}
                                page={page}
                                size={size}
                                total={data?.total ?? 0}
                            />
                        </Card>
                    </div>
                )}
            </Stack>
        </Page>
    )
}
