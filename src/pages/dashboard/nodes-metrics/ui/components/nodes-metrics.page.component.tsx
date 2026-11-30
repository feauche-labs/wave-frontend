import { NodeMetricsWidget } from '@widgets/dashboard/nodes/nodes-metrics'
import { WaveNodesHistoryWidget } from '@widgets/wave-nodes-history/wave-nodes-history.widget' // Wave
import { useTranslation } from 'react-i18next'
import { PiSpeedometer } from 'react-icons/pi'

import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'

import { IProps } from './interfaces'
import { wt } from '@shared/i18n/wave-translate'

export default function NodesMetricsPageComponent(props: IProps) {
    const { t } = useTranslation()
    const { isLoading } = props

    return (
        <Page title={t('constants.nodes-metrics')}>
            <PageHeaderShared icon={<PiSpeedometer size={24} />} title={wt('Metrics Overview')} />

            {/* Wave: история метрик нескольких нод и выгрузка в CSV */}
            <WaveNodesHistoryWidget />

            {isLoading ? <LoadingScreen height="80vh" /> : <NodeMetricsWidget />}
        </Page>
    )
}
