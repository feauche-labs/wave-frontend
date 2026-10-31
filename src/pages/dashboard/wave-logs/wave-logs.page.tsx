import { WaveLogsTableWidget } from '@widgets/wave-logs/wave-logs-table.widget'

import { wt } from '@shared/i18n/wave-translate'
import { Page } from '@shared/ui'

/** Wave: «Логи» — журнал действий в панели (раньше был во вкладке настроек). */
export function WaveLogsPage() {
    return (
        <Page title={wt('Logs')}>
            <WaveLogsTableWidget />
        </Page>
    )
}
