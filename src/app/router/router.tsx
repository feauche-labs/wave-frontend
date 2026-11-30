import { LoginPage } from '@pages/auth/login'
import { Oauth2CallbackPage } from '@pages/auth/oauth2-callback/oauth2-callback.page'
import { ConfigProfilesPageConnector } from '@pages/dashboard/config-profiles/connectors'
import { ConfigProfileByUuidPageConnector } from '@pages/dashboard/config-profiles/connectors/config-profile-by-uuid.page.connector'
import { ExternalSquadsPageConnector } from '@pages/dashboard/external-squads/connectors'
import { HomePageConnector } from '@pages/dashboard/home/connectors'
import { HostsPageConnector } from '@pages/dashboard/hosts/ui/connectors'
import { HttpStatsPageConnector } from '@pages/dashboard/http-stats/ui/connectors/http-stats.page.connector'
import { HwidInspectorPageConnector } from '@pages/dashboard/hwid-inspector/ui/connectors'
import { InternalSquadsPageConnector } from '@pages/dashboard/internal-squads/connectors/internal-squads.page.connector'
import { NodePluginEditorPageConnector } from '@pages/dashboard/node-plugins/ui/connectors/node-plugin-editor-page.connector'
import { NodePluginsBasePageConnector } from '@pages/dashboard/node-plugins/ui/connectors/node-plugins-base-page.connector'
import { NodesMetricsPageConnector } from '@pages/dashboard/nodes-metrics/ui/connectors'
import { NodesPageConnector } from '@pages/dashboard/nodes/ui/connectors'
import { OpenEntityPage } from '@pages/dashboard/open-entity'
import { QuickOpenPage } from '@pages/dashboard/quick-open'
import { ResponseRulesPageConnector } from '@pages/dashboard/response-rules/connectors/response-rules.page.connector'
import { SessionsExplorerPageConnector } from '@pages/dashboard/sessions-explorer/ui/connectors/sessions-explorer.page.connector'
import { SrhInspectorPageConnector } from '@pages/dashboard/srh-inspector/ui/connectors'
import { StatisticNodesConnector } from '@pages/dashboard/statistic-nodes/connectors'
import { SubpageConfigBasePageConnector } from '@pages/dashboard/subpage-config/ui/connectors/subpage-config-base-page.connector'
import { SubpageConfigEditorPageConnector } from '@pages/dashboard/subpage-config/ui/connectors/subpage-config-editor-page.connector'
import { SubscriptionSettingsConnector } from '@pages/dashboard/subscription-settings/connectors'
import { TemplateBasePageConnector } from '@pages/dashboard/templates/ui/connectors/template-base-page.connector'
import { TemplateEditorPageConnector } from '@pages/dashboard/templates/ui/connectors/template-editor-page.connector'
import { TorrentBlockerReportsPageConnector } from '@pages/dashboard/torrent-blocker-reports/ui/connectors'
import { UsersPageConnector } from '@pages/dashboard/users/ui/connectors'
import { WaveAssistantPage } from '@pages/dashboard/wave-assistant/wave-assistant.page'
import { WaveBillingProvidersPage } from '@pages/dashboard/wave-billing/wave-billing-providers.page'
import { WaveBillingPage } from '@pages/dashboard/wave-billing/wave-billing.page'
import { WaveEventPage } from '@pages/dashboard/wave-events/wave-event.page'
import { WaveEventsPage } from '@pages/dashboard/wave-events/wave-events.page'
import {
    WaveCapacityPage,
    WaveHomePage,
    WaveStatsPage
} from '@pages/dashboard/wave-home/wave-home.page'
import { WaveBsPage } from '@pages/dashboard/wave-integrations/wave-bs.page'
import { WaveDnsPage } from '@pages/dashboard/wave-integrations/wave-dns.page'
import { WaveDomainsPage } from '@pages/dashboard/wave-integrations/wave-domains.page'
import { WaveDpiPage } from '@pages/dashboard/wave-integrations/wave-dpi.page'
import { WaveKnowledgePage } from '@pages/dashboard/wave-knowledge/wave-knowledge.page'
import { WaveLimiterSettingsPage } from '@pages/dashboard/wave-limiter/wave-limiter-settings.page'
import { WaveLimiterPage } from '@pages/dashboard/wave-limiter/wave-limiter.page'
import { WaveLogsPage } from '@pages/dashboard/wave-logs/wave-logs.page'
import { WaveScenariosPage } from '@pages/dashboard/wave-scenarios/wave-scenarios.page'
import { WaveSettingsPage } from '@pages/dashboard/wave-settings/wave-settings.page'
import { WaveTopologyPage } from '@pages/dashboard/wave-topology/wave-topology.page'
import { NotFoundPageComponent } from '@pages/errors/4xx-error'
import { ErrorPageComponent } from '@pages/errors/5xx-error'
import {
    createBrowserRouter,
    createRoutesFromElements,
    Navigate,
    Route,
    RouterProvider
} from 'react-router'

import { ErrorBoundaryHoc } from '@shared/hocs/error-boundary'
import { AuthGuard } from '@shared/hocs/guards/auth-guard'

import { ROUTES } from '../../shared/constants'
import { AuthLayout } from '../layouts/auth'
import { MainLayout } from '../layouts/dashboard/main-layout/layout'

const router = createBrowserRouter(
    createRoutesFromElements(
        <Route element={<ErrorBoundaryHoc FallbackComponent={ErrorPageComponent} />}>
            <Route element={<AuthLayout />} path={ROUTES.OAUTH2.ROOT}>
                <Route element={<Oauth2CallbackPage />} path={ROUTES.OAUTH2.ROOT} />
            </Route>
            <Route element={<AuthGuard />}>
                <Route element={<Navigate replace to={ROUTES.DASHBOARD.ROOT} />} path="/" />
                <Route element={<AuthLayout />} path={ROUTES.AUTH.ROOT}>
                    <Route element={<Navigate replace to={ROUTES.AUTH.LOGIN} />} index />
                    <Route element={<LoginPage />} path={ROUTES.AUTH.LOGIN} />
                </Route>

                <Route element={<MainLayout />} path={ROUTES.DASHBOARD.ROOT}>
                    <Route element={<Navigate replace to={ROUTES.DASHBOARD.HOME} />} index />
                    {/* Wave: главная — наша (только важное); статистика и ёмкость рядом; главная Ремны — по своему адресу. */}
                    <Route element={<WaveHomePage />} path={ROUTES.DASHBOARD.HOME} />
                    <Route element={<WaveStatsPage />} path={ROUTES.DASHBOARD.STATS} />
                    <Route element={<WaveCapacityPage />} path={ROUTES.DASHBOARD.CAPACITY} />
                    <Route element={<HomePageConnector />} path={ROUTES.DASHBOARD.HOME_ORIGINAL} />
                    <Route element={<WaveDnsPage />} path={ROUTES.DASHBOARD.INTEGRATIONS.DNS} />
                    <Route
                        element={<WaveDomainsPage />}
                        path={ROUTES.DASHBOARD.INTEGRATIONS.DOMAINS}
                    />
                    <Route element={<WaveDpiPage />} path={ROUTES.DASHBOARD.INTEGRATIONS.DPI} />
                    <Route element={<WaveAssistantPage />} path={ROUTES.DASHBOARD.ASSISTANT} />
                    <Route element={<WaveKnowledgePage />} path={ROUTES.DASHBOARD.KNOWLEDGE} />
                    <Route element={<WaveBsPage />} path={ROUTES.DASHBOARD.INTEGRATIONS.BS} />
                    <Route
                        element={<Navigate replace to={ROUTES.DASHBOARD.INTEGRATIONS.DNS} />}
                        path={ROUTES.DASHBOARD.INTEGRATIONS.ROOT}
                    />
                    <Route element={<OpenEntityPage />} path={ROUTES.DASHBOARD.OPEN_ENTITY} />

                    <Route path={ROUTES.DASHBOARD.MANAGEMENT.ROOT}>
                        <Route
                            element={<Navigate replace to={ROUTES.DASHBOARD.MANAGEMENT.USERS} />}
                            index
                        />
                        <Route
                            element={<UsersPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.USERS}
                        />
                        <Route
                            element={<HostsPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.HOSTS}
                        />
                        <Route
                            element={<NodesPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODES}
                        />
                        <Route
                            element={<StatisticNodesConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODES_STATS}
                        />
                        <Route
                            element={<SubscriptionSettingsConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.SUBSCRIPTION_SETTINGS}
                        />
                        <Route
                            element={<ConfigProfilesPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.CONFIG_PROFILES}
                        />
                        <Route
                            element={<ConfigProfileByUuidPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.CONFIG_PROFILE_BY_UUID}
                        />
                        <Route
                            element={<InternalSquadsPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.INTERNAL_SQUADS}
                        />
                        <Route
                            element={<ExternalSquadsPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.EXTERNAL_SQUADS}
                        />

                        <Route
                            element={<NodesMetricsPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODES_METRICS}
                        />
                        <Route
                            element={<ResponseRulesPageConnector />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.RESPONSE_RULES}
                        />

                        {/* Wave: события по нодам (мониторинг). */}
                        <Route
                            element={<WaveEventsPage />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS}
                        />
                        <Route
                            element={<WaveEventPage />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENT_BY_UUID}
                        />
                        {/* Wave: сценарии — что панель делает сама по событиям нод. */}
                        <Route
                            element={<WaveScenariosPage />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODE_SCENARIOS}
                        />
                        {/* Wave: схема связей нод, профилей, сквадов, inbound и хостов. */}
                        <Route
                            element={<WaveTopologyPage />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.NODE_TOPOLOGY}
                        />

                        {/* Wave: свои настройки (разделы слева) вместо страницы Remnawave. */}
                        <Route
                            element={<WaveSettingsPage />}
                            path={ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS}
                        />

                        <Route path={ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.ROOT}>
                            <Route element={<NodePluginsBasePageConnector />} index />

                            <Route
                                element={<NodePluginEditorPageConnector />}
                                path={ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.NODE_PLUGIN_BY_UUID}
                            />
                        </Route>
                    </Route>

                    <Route path={ROUTES.DASHBOARD.TOOLS.ROOT}>
                        <Route
                            element={<HwidInspectorPageConnector />}
                            path={ROUTES.DASHBOARD.TOOLS.HWID_INSPECTOR}
                        />
                        <Route
                            element={<SrhInspectorPageConnector />}
                            path={ROUTES.DASHBOARD.TOOLS.SRH_INSPECTOR}
                        />

                        <Route
                            element={<TorrentBlockerReportsPageConnector />}
                            path={ROUTES.DASHBOARD.TOOLS.TORRENT_BLOCKER_REPORTS}
                        />
                        <Route
                            element={<SessionsExplorerPageConnector />}
                            path={ROUTES.DASHBOARD.TOOLS.SESSIONS_EXPLORER}
                        />
                        <Route
                            element={<HttpStatsPageConnector />}
                            path={ROUTES.DASHBOARD.TOOLS.HTTP_STATS}
                        />
                        <Route element={<WaveLogsPage />} path={ROUTES.DASHBOARD.TOOLS.LOGS} />
                        {/* Wave: Limiter — ограничитель устройств */}
                        <Route
                            element={<WaveLimiterPage />}
                            path={ROUTES.DASHBOARD.TOOLS.LIMITER}
                        />
                        <Route
                            element={<WaveLimiterSettingsPage />}
                            path={ROUTES.DASHBOARD.TOOLS.LIMITER_SETTINGS}
                        />
                        <Route
                            element={<QuickOpenPage />}
                            path={ROUTES.DASHBOARD.TOOLS.QUICK_OPEN}
                        />
                    </Route>

                    <Route path={ROUTES.DASHBOARD.TEMPLATES.ROOT}>
                        <Route
                            element={<TemplateBasePageConnector />}
                            path={ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE}
                        />

                        <Route
                            element={<TemplateEditorPageConnector />}
                            path={ROUTES.DASHBOARD.TEMPLATES.TEMPLATE_EDITOR}
                        />
                    </Route>

                    <Route path={ROUTES.DASHBOARD.SUBPAGE_CONFIGS.ROOT}>
                        <Route element={<SubpageConfigBasePageConnector />} index />

                        <Route
                            element={<SubpageConfigEditorPageConnector />}
                            path={ROUTES.DASHBOARD.SUBPAGE_CONFIGS.SUBPAGE_CONFIG_BY_UUID}
                        />
                    </Route>

                    <Route path={ROUTES.DASHBOARD.CRM.ROOT}>
                        {/* Wave: биллинг как в nodeservice вместо инфра-биллинга Ремны. */}
                        <Route
                            element={<WaveBillingPage />}
                            path={ROUTES.DASHBOARD.CRM.INFRA_BILLING}
                        />
                        <Route
                            element={<WaveBillingProvidersPage />}
                            path={ROUTES.DASHBOARD.CRM.INFRA_PROVIDERS}
                        />
                    </Route>
                </Route>

                <Route element={<NotFoundPageComponent />} path="*" />
            </Route>
        </Route>
    )
)

export function Router() {
    return <RouterProvider router={router} />
}
