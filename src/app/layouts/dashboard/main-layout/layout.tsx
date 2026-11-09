import { useMediaQuery } from '@mantine/hooks'
import { WaveAssistantDrawer } from '@widgets/wave-assistant/wave-assistant-drawer'
import { WaveApplyOverlay } from '@widgets/wave-settings/wave-apply'
import { WaveSetupWizard } from '@widgets/wave-setup/wave-setup-wizard.widget'
import { WaveSitesControl } from '@widgets/wave-sites/wave-sites.control'

import { useIsMobile } from '@shared/hooks'
import { HeaderControls } from '@shared/ui/header-buttons'
import { QuickLauncher } from '@shared/ui/quick-launcher'

import { useExperimentalFeature } from '@entities/dashboard/view-preferences-store'

import { DASHBOARD_LINKS } from './layout-shared'
import { CompactLayout } from './layout-variants/compact.layout'
import { MobileLayout } from './layout-variants/mobile.layout'
import { SidebarLayout } from './layout-variants/sidebar.layout'
import { useQuickLauncherRoutes } from './menu-sections/use-quick-launcher-routes'

import '@shared/_modals/modal-registry'

export function MainLayout() {
    const isLegacyLayoutStyle = useExperimentalFeature('legacyLayoutStyle')

    const isMobile = useIsMobile()

    const isHiResDesktop = useMediaQuery(`(min-width: 2048px)`, undefined, {
        getInitialValueInEffect: false
    })

    const launcherRoutes = useQuickLauncherRoutes()

    const headerControls = (
        <HeaderControls
            {...DASHBOARD_LINKS}
            extra={<WaveSitesControl />}
            withGithub={!isMobile}
            withRecap={!isMobile}
        />
    )

    if (isMobile) {
        return (
            <>
                <MobileLayout headerControls={headerControls} isSocialButtons={isMobile} />
                <WaveSetupWizard />
                <WaveApplyOverlay />
                <WaveAssistantDrawer />
            </>
        )
    }

    return (
        <>
            {isLegacyLayoutStyle ? (
                <SidebarLayout headerControls={headerControls} />
            ) : (
                <CompactLayout headerControls={headerControls} isHiResDesktop={isHiResDesktop} />
            )}
            <QuickLauncher routes={launcherRoutes} />
            <WaveSetupWizard />
            <WaveApplyOverlay />
            <WaveAssistantDrawer />
        </>
    )
}
