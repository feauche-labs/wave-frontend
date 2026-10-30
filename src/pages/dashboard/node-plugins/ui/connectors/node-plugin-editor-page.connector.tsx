import { useNavigate, useParams } from 'react-router'

import { useGetNodePlugin } from '@shared/api/hooks'
import { ROUTES } from '@shared/constants'
import { LoadingScreen } from '@shared/ui'

import { NodePluginEditorPageComponent } from '../components/node-plugin-editor-page.component'
import { wt } from '@shared/i18n/wave-translate'

export function NodePluginEditorPageConnector() {
    const { uuid } = useParams()
    const navigate = useNavigate()

    const { data: plugin, isLoading: isPluginLoading } = useGetNodePlugin({
        route: {
            uuid: uuid as string
        },
        rQueryParams: {
            enabled: !!uuid
        }
    })

    if (!uuid) {
        navigate(ROUTES.DASHBOARD.HOME, { replace: true })
        return null
    }

    if (isPluginLoading || !plugin) {
        return <LoadingScreen text={wt('Loading plugin...')} />
    }

    return <NodePluginEditorPageComponent plugin={plugin} />
}
