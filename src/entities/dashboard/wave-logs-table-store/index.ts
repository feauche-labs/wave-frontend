import { createMrtTableStore } from '@shared/lib/mrt-table-store'

/** Wave: что выбрано в таблице «Логи» (страница, размер, фильтры, столбцы) — запоминается в браузере. */
export const useWaveLogsTableStore = createMrtTableStore({
    name: 'x-wave-logs-table',
    version: 1,
    defaults: {
        sorting: [{ id: 'createdAt', desc: true }]
    }
})

export const useWaveLogsTableStoreActions = () => useWaveLogsTableStore((store) => store.actions)
