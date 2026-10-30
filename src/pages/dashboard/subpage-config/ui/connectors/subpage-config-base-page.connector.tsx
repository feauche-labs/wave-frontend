import { useGetSubpageConfigs } from '@shared/api/hooks'
import { LoadingScreen } from '@shared/ui'

import { SubpageConfigBasePageComponent } from '../components/subpage-config-base-page.component'
import { wt } from '@shared/i18n/wave-translate'

export function SubpageConfigBasePageConnector() {
    const { data: subpageConfigs, isLoading: isSubpageConfigsLoading } = useGetSubpageConfigs({})

    if (isSubpageConfigsLoading || !subpageConfigs) {
        return <LoadingScreen text={wt('Loading subpage configs...')} />
    }

    return <SubpageConfigBasePageComponent configs={subpageConfigs.configs} />
}
