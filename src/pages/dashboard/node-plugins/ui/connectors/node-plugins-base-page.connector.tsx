import { useGetNodePlugins, useGetNodes } from '@shared/api/hooks'
import { LoadingScreen } from '@shared/ui'

import { NodePluginsBasePageComponent } from '../components/node-plugins-base-page.component'
import { wt } from '@shared/i18n/wave-translate'

export function NodePluginsBasePageConnector() {
    const { data: plugins, isLoading: isPluginsLoading } = useGetNodePlugins({})
    const { data: nodes, isLoading: isNodesLoading } = useGetNodes()

    if (isPluginsLoading || isNodesLoading || !plugins || !nodes) {
        return <LoadingScreen text={wt('Loading node plugins...')} />
    }

    return <NodePluginsBasePageComponent nodes={nodes} plugins={plugins.nodePlugins} />
}
