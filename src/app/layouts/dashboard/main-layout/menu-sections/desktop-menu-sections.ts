import { SUBSCRIPTION_TEMPLATE_TYPE } from '@remnawave/backend-contract'
import {
    DnsIcon,
    BsCheckerIcon,
    DpiCheckerIcon
} from '@widgets/wave-integrations/integration-icons'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { HiChartPie, HiServer } from 'react-icons/hi'
import { PiArrowsInCardinalFill, PiChartLine, PiListChecks, PiUsers } from 'react-icons/pi'
import {
    TbActivityHeartbeat,
    TbListDetails,
    TbApi,
    TbLink,
    TbCirclesRelation,
    TbCreditCard,
    TbDeviceAnalytics,
    TbFlame,
    TbFolder,
    TbChartBar,
    TbCertificate,
    TbBook2,
    TbMessageChatbot,
    TbGauge,
    TbHexagon,
    TbHierarchy3,
    TbLayoutDashboard,
    TbPackage,
    TbPlugConnected,
    TbRadar2,
    TbReportAnalytics,
    TbShieldCheck,
    TbRoute,
    TbRoute2,
    TbStar,
    TbTools,
    TbWebhook
} from 'react-icons/tb'

import { useGetWaveIncidentsSummary } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'
import { wt } from '@shared/i18n/wave-translate'
import { Logo } from '@shared/ui'
import { MihomoLogo, SingboxLogo, StashLogo, XrayLogo } from '@shared/ui/logos'

import { MenuItem } from './interfaces'

export const useDesktopMenuSections = (): MenuItem[] => {
    const { t } = useTranslation()
    // Wave: сколько событий по нодам активно — счётчик у «События» и точка у «Ноды».
    const activeEvents = useGetWaveIncidentsSummary().data?.active ?? 0

    return useMemo<MenuItem[]>(
        () => [
            {
                header: t('constants.home'),
                id: 'home',
                icon: TbStar,
                section: [
                    // Wave: наша главная, статистика и ёмкость; главная Ремны, как была, — последним пунктом.
                    {
                        name: t('constants.home'),
                        href: ROUTES.DASHBOARD.HOME,
                        icon: TbStar,
                        id: 'home'
                    },
                    {
                        name: wt('Statistics'),
                        href: ROUTES.DASHBOARD.STATS,
                        icon: TbChartBar,
                        id: 'home-stats'
                    },
                    {
                        name: wt('Capacity'),
                        href: ROUTES.DASHBOARD.CAPACITY,
                        icon: TbGauge,
                        id: 'home-capacity'
                    },
                    {
                        name: wt('Original home'),
                        href: ROUTES.DASHBOARD.HOME_ORIGINAL,
                        icon: TbLayoutDashboard,
                        id: 'home-original'
                    }
                ]
            },
            {
                header: t('constants.users'),
                id: 'users',
                icon: PiUsers,
                section: [
                    {
                        name: t('constants.users'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.USERS,
                        icon: PiUsers,
                        id: 'users'
                    },
                    {
                        name: t('constants.internal-squads'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.INTERNAL_SQUADS,
                        icon: TbCirclesRelation,
                        id: 'internal-squads'
                    },
                    {
                        name: t('constants.external-squads'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.EXTERNAL_SQUADS,
                        icon: TbWebhook,
                        id: 'external-squads'
                    }
                ]
            },
            {
                header: t('constants.nodes'),
                id: 'nodes',
                alert: activeEvents > 0,
                icon: HiServer,
                section: [
                    {
                        name: t('constants.nodes'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODES,
                        icon: HiServer,
                        id: 'nodes-management'
                    },
                    {
                        name: wt('Events'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENTS,
                        icon: TbActivityHeartbeat,
                        id: 'node-events',
                        badge: activeEvents
                    },
                    {
                        name: wt('Scenarios'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODE_SCENARIOS,
                        icon: TbRoute2,
                        id: 'node-scenarios'
                    },
                    // Wave: схема связей
                    {
                        name: wt('Connection scheme'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODE_TOPOLOGY,
                        icon: TbHierarchy3,
                        id: 'node-topology'
                    },
                    {
                        name: `${t('constants.node-plugins')} β`,
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODE_PLUGINS.ROOT,
                        icon: TbPackage,
                        id: 'node-plugins'
                    },
                    {
                        name: t('constants.nodes-statistics'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODES_STATS,
                        icon: HiChartPie,
                        id: 'nodes-statistics'
                    },
                    {
                        name: t('constants.infra-billing'),
                        href: ROUTES.DASHBOARD.CRM.INFRA_BILLING,
                        icon: TbCreditCard,
                        id: 'infra-billing'
                    },
                    {
                        name: t('constants.nodes-metrics'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.NODES_METRICS,
                        icon: PiChartLine,
                        id: 'nodes-metrics'
                    }
                ]
            },
            {
                header: t('constants.config-profiles'),
                id: 'profiles',
                icon: XrayLogo,
                section: [
                    {
                        name: t('constants.config-profiles'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.CONFIG_PROFILES,
                        icon: XrayLogo,
                        id: 'config-profiles'
                    }
                ]
            },
            {
                header: t('constants.subscription'),
                id: 'subscription',
                icon: TbHexagon,
                section: [
                    {
                        name: t('constants.hosts'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.HOSTS,
                        icon: PiListChecks,
                        id: 'hosts'
                    },
                    {
                        name: t('constants.templates'),
                        href: ROUTES.DASHBOARD.TEMPLATES.ROOT,
                        icon: TbFolder,
                        id: 'templates',
                        dropdownItems: [
                            {
                                name: 'Xray JSON',
                                href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(
                                    ':type',
                                    SUBSCRIPTION_TEMPLATE_TYPE.XRAY_JSON
                                ),
                                icon: XrayLogo,
                                id: 'xray-json'
                            },
                            {
                                name: 'Mihomo',
                                href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(
                                    ':type',
                                    SUBSCRIPTION_TEMPLATE_TYPE.MIHOMO
                                ),
                                icon: MihomoLogo,
                                id: 'mihomo'
                            },
                            {
                                name: 'Stash',
                                href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(
                                    ':type',
                                    SUBSCRIPTION_TEMPLATE_TYPE.STASH
                                ),
                                icon: StashLogo,
                                id: 'stash'
                            },
                            {
                                name: 'Singbox',
                                href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(
                                    ':type',
                                    SUBSCRIPTION_TEMPLATE_TYPE.SINGBOX
                                ),
                                icon: SingboxLogo,
                                id: 'singbox'
                            },
                            {
                                name: 'Clash',
                                href: ROUTES.DASHBOARD.TEMPLATES.TEMPLATES_BY_TYPE.replace(
                                    ':type',
                                    SUBSCRIPTION_TEMPLATE_TYPE.CLASH
                                ),
                                icon: MihomoLogo,
                                id: 'clash'
                            }
                        ]
                    },
                    {
                        name: t('constants.subscription-settings'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.SUBSCRIPTION_SETTINGS,
                        icon: TbHexagon,
                        id: 'subscription-settings'
                    },
                    {
                        name: t('constants.response-rules'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.RESPONSE_RULES,
                        icon: TbRoute,
                        id: 'response-rules'
                    },
                    {
                        name: wt('Subscription Page'),
                        href: ROUTES.DASHBOARD.SUBPAGE_CONFIGS.ROOT,
                        icon: PiArrowsInCardinalFill,
                        id: 'subscription-page'
                    }
                ]
            },
            {
                header: t('constants.tools'),
                id: 'tools',
                icon: TbTools,
                section: [
                    {
                        name: wt('Logs'),
                        href: ROUTES.DASHBOARD.TOOLS.LOGS,
                        icon: TbListDetails,
                        id: 'wave-logs'
                    },
                    {
                        name: 'Limiter',
                        href: ROUTES.DASHBOARD.TOOLS.LIMITER,
                        icon: TbShieldCheck,
                        id: 'wave-limiter'
                    },
                    {
                        name: t('constants.hwid-inspector'),
                        href: ROUTES.DASHBOARD.TOOLS.HWID_INSPECTOR,
                        icon: TbDeviceAnalytics,
                        id: 'hwid-inspector'
                    },
                    {
                        name: t('constants.srh-inspector'),
                        href: ROUTES.DASHBOARD.TOOLS.SRH_INSPECTOR,
                        icon: TbReportAnalytics,
                        id: 'srh-inspector'
                    },
                    {
                        name: t('constants.tb-reports'),
                        href: ROUTES.DASHBOARD.TOOLS.TORRENT_BLOCKER_REPORTS,
                        icon: TbFlame,
                        id: 'torrent-blocker-reports'
                    },
                    {
                        name: t('constants.sessions-explorer'),
                        href: ROUTES.DASHBOARD.TOOLS.SESSIONS_EXPLORER,
                        icon: TbRadar2,
                        id: 'sessions-explorer'
                    },
                    {
                        name: t('constants.http-stats'),
                        href: ROUTES.DASHBOARD.TOOLS.HTTP_STATS,
                        icon: TbApi,
                        id: 'http-stats'
                    },
                    {
                        name: t('constants.quick-open'),
                        href: ROUTES.DASHBOARD.TOOLS.QUICK_OPEN,
                        icon: TbLink,
                        id: 'quick-open'
                    }
                ]
            },
            {
                header: wt('Integrations'),
                id: 'integrations',
                icon: TbPlugConnected,
                section: [
                    {
                        name: wt('DNS records'),
                        href: ROUTES.DASHBOARD.INTEGRATIONS.DNS,
                        icon: DnsIcon,
                        id: 'integrations-dns'
                    },
                    {
                        name: wt('Domains'),
                        href: ROUTES.DASHBOARD.INTEGRATIONS.DOMAINS,
                        icon: TbCertificate,
                        id: 'integrations-domains'
                    },
                    {
                        name: 'DPI Checker',
                        href: ROUTES.DASHBOARD.INTEGRATIONS.DPI,
                        icon: DpiCheckerIcon,
                        id: 'integrations-dpi'
                    },
                    {
                        name: 'BS Checker',
                        href: ROUTES.DASHBOARD.INTEGRATIONS.BS,
                        icon: BsCheckerIcon,
                        id: 'integrations-bs'
                    }
                ]
            },
            // Wave: ассистент — после интеграций
            {
                header: wt('Assistant'),
                id: 'assistant',
                icon: TbMessageChatbot,
                section: [
                    {
                        name: wt('Assistant'),
                        href: ROUTES.DASHBOARD.ASSISTANT,
                        icon: TbMessageChatbot,
                        id: 'assistant'
                    },
                    {
                        name: wt('Knowledge base'),
                        href: ROUTES.DASHBOARD.KNOWLEDGE,
                        icon: TbBook2,
                        id: 'knowledge'
                    }
                ]
            },
            {
                header: t('constants.subscription-settings'),
                id: 'settings',
                icon: Logo,
                section: [
                    {
                        name: t('constants.remnawave-settings'),
                        href: ROUTES.DASHBOARD.MANAGEMENT.REMNAWAVE_SETTINGS,
                        icon: Logo,
                        id: 'remnawave-settings'
                    }
                ]
            }
        ],
        [t, activeEvents]
    )
}
