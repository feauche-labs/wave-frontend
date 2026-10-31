import {
    MantineReactTable,
    MRT_ShowHideColumnsButton,
    MRT_ToggleDensePaddingButton,
    MRT_ToggleFullScreenButton,
    useMantineReactTable
} from '@kastov/mantine-react-table-open'
import { ActionIcon, ActionIconGroup, Group, SegmentedControl, Tooltip } from '@mantine/core'
import { useState } from 'react'
import { TbFilterOff, TbListDetails, TbRefresh, TbRestore } from 'react-icons/tb'

import { TWaveAuditPeriod, useGetWaveAuditTable } from '@shared/api/hooks/wave/wave-audit.hooks'
import { usePreventTableBackScroll } from '@shared/hooks'
import { wt } from '@shared/i18n/wave-translate'
import { DEFAULT_PAGINATION_STATE, useMrtTableBinding } from '@shared/lib/mrt-table-store'
import { DataTableShared } from '@shared/ui/table'

import {
    useWaveLogsTableStore,
    useWaveLogsTableStoreActions
} from '@entities/dashboard/wave-logs-table-store'

import { useWaveLogsColumns } from './use-wave-logs-columns'

const FILTERS = ['section', 'actorName', 'action', 'target', 'ip', 'status'] as const

/**
 * Wave: «Логи» — кто, что и когда менял в панели (администратор или токены API). Таблица как у Ремны:
 * листание по страницам, фильтры по столбцам, настройки таблицы запоминаются.
 */
export function WaveLogsTableWidget() {
    const [period, setPeriod] = useState<TWaveAuditPeriod>('7d')
    const actions = useWaveLogsTableStoreActions()
    const { state, handlers } = useMrtTableBinding(useWaveLogsTableStore)

    const filter = Object.fromEntries(
        state.columnFilters
            .filter((item) => (FILTERS as readonly string[]).includes(item.id))
            .map((item) => [item.id, String(item.value)])
    ) as Partial<Record<(typeof FILTERS)[number], string>>

    const { data, isError, isFetching, isLoading, refetch } = useGetWaveAuditTable({
        period,
        start: state.pagination.pageIndex * state.pagination.pageSize,
        size: state.pagination.pageSize,
        section: filter.section,
        actor: filter.actorName,
        action: filter.action,
        target: filter.target,
        ip: filter.ip,
        result: filter.status
    })

    const columns = useWaveLogsColumns({
        actions: data?.actions ?? [],
        actors: data?.actors ?? []
    })

    usePreventTableBackScroll()

    const table = useMantineReactTable({
        columns,
        data: data?.items ?? [],
        enableFullScreenToggle: true,
        enableSorting: false,
        enableGlobalFilter: false,
        enableColumnFilterModes: false,
        enableColumnOrdering: true,
        enableColumnResizing: true,
        enableRowSelection: false,
        // Действие и объект растягиваются — таблица во всю ширину.
        layoutMode: 'grid',
        initialState: {
            density: 'xxs',
            pagination: DEFAULT_PAGINATION_STATE
        },
        manualFiltering: true,
        manualPagination: true,
        manualSorting: true,
        ...handlers,
        rowCount: data?.total ?? 0,
        positionToolbarAlertBanner: 'top',
        mantineToolbarAlertBannerProps: isError
            ? { color: 'red', children: wt('Could not load the logs') }
            : undefined,
        state: {
            ...state,
            isLoading,
            showColumnFilters: true,
            showAlertBanner: isError,
            showProgressBars: isFetching
        },
        mantineFilterTextInputProps: () => ({ placeholder: wt('Filter by...') }),
        mantineTopToolbarProps: { style: { '--mrt-base-background-color': '#1b2027' } },
        mantineTableHeadProps: { style: { '--mrt-base-background-color': '#1b2027' } },
        mantineBottomToolbarProps: { style: { '--mrt-base-background-color': '#1b2027' } },
        mantinePaperProps: {
            style: { '--paper-radius': 'var(--mantine-radius-xs)' },
            withBorder: false
        },
        getRowId: (row) => row.id,
        renderToolbarInternalActions: ({ table: instance }) => (
            <>
                <MRT_ToggleDensePaddingButton table={instance} />
                <MRT_ToggleFullScreenButton table={instance} />
                <MRT_ShowHideColumnsButton table={instance} />
            </>
        )
    })

    return (
        <DataTableShared.Container>
            <DataTableShared.Title
                actions={
                    <Group gap="sm" wrap="nowrap">
                        <SegmentedControl
                            data={[
                                { value: 'today', label: wt('Today') },
                                { value: '7d', label: wt('7 days') },
                                { value: '30d', label: wt('30 days') },
                                { value: '90d', label: wt('90 days') }
                            ]}
                            onChange={(value) => {
                                setPeriod(value as TWaveAuditPeriod)
                                table.resetPageIndex(false)
                            }}
                            value={period}
                        />
                        <ActionIconGroup>
                            <Tooltip label={wt('Refresh')} withArrow>
                                <ActionIcon
                                    loading={isFetching}
                                    onClick={() => void refetch()}
                                    size="input-md"
                                    variant="soft"
                                >
                                    <TbRefresh size="24px" />
                                </ActionIcon>
                            </Tooltip>
                            <Tooltip label={wt('Clear filters')} withArrow>
                                <ActionIcon
                                    color="gray"
                                    onClick={() => {
                                        table.resetPageIndex(false)
                                        table.resetColumnFilters(true)
                                    }}
                                    size="input-md"
                                    variant="soft"
                                >
                                    <TbFilterOff size="24px" />
                                </ActionIcon>
                            </Tooltip>
                            <Tooltip label={wt('Reset the table')} withArrow>
                                <ActionIcon
                                    color="gray"
                                    onClick={() => {
                                        actions.resetState()
                                        table.resetPageIndex(false)
                                        table.resetPagination(false)
                                        table.resetColumnFilters(true)
                                    }}
                                    size="input-md"
                                    variant="soft"
                                >
                                    <TbRestore size="24px" />
                                </ActionIcon>
                            </Tooltip>
                        </ActionIconGroup>
                    </Group>
                }
                description={wt(
                    'Who changed what and when — you or API tokens. Kept for 90 days, passwords are never written.'
                )}
                icon={<TbListDetails size={24} />}
                iconProps={{ color: 'cyan', variant: 'soft' }}
                title={wt('Logs')}
            />
            <DataTableShared.Content>
                <MantineReactTable table={table} />
            </DataTableShared.Content>
        </DataTableShared.Container>
    )
}
