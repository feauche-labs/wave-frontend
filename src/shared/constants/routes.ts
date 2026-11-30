export const ROUTES = {
    AUTH: {
        ROOT: '/auth',
        LOGIN: '/auth/login'
    },
    OAUTH2: {
        ROOT: '/oauth2/callback/:provider'
    },
    DASHBOARD: {
        ROOT: '/dashboard',
        HOME: '/dashboard/home',
        // Wave: статистика и ёмкость — пункты «Главной»; главная Ремны, как была, — там же, последним пунктом.
        STATS: '/dashboard/stats',
        CAPACITY: '/dashboard/capacity',
        HOME_ORIGINAL: '/dashboard/home-original',
        // Wave: ассистент — беседы по данным панели
        ASSISTANT: '/dashboard/assistant',
        // Wave: база знаний ассистента — статьи, «О вашей панели», словарь
        KNOWLEDGE: '/dashboard/knowledge',
        OPEN_ENTITY: '/dashboard/open/:entity/:id',
        MANAGEMENT: {
            ROOT: '/dashboard/management',
            USERS: '/dashboard/management/users',
            HOSTS: '/dashboard/management/hosts',
            NODES: '/dashboard/management/nodes',
            NODES_STATS: '/dashboard/management/stats/nodes',
            NODES_METRICS: '/dashboard/management/metrics/nodes',
            // Wave: события по нодам (мониторинг)
            NODE_EVENTS: '/dashboard/management/events',
            NODE_EVENT_BY_UUID: '/dashboard/management/events/:uuid',
            // Wave: сценарии — что панель делает сама по событиям нод
            NODE_SCENARIOS: '/dashboard/management/scenarios',
            // Wave: схема связей нода → профиль → сквад → inbound → хост
            NODE_TOPOLOGY: '/dashboard/management/topology',
            SUBSCRIPTION_SETTINGS: '/dashboard/management/subscription-settings',
            RESPONSE_RULES: '/dashboard/management/response-rules',
            CONFIG_PROFILES: '/dashboard/management/config-profiles',
            CONFIG_PROFILE_BY_UUID: '/dashboard/management/config-profiles/:uuid',
            INTERNAL_SQUADS: '/dashboard/management/internal-squads',
            EXTERNAL_SQUADS: '/dashboard/management/external-squads',
            REMNAWAVE_SETTINGS: '/dashboard/management/settings',
            NODE_PLUGINS: {
                ROOT: '/dashboard/management/plugins',
                NODE_PLUGIN_BY_UUID: '/dashboard/management/plugins/:uuid'
            }
        },
        TOOLS: {
            ROOT: '/dashboard/tools',
            HWID_INSPECTOR: '/dashboard/tools/hwid-inspector',
            SRH_INSPECTOR: '/dashboard/tools/srh-inspector',
            // Wave: Limiter — ограничитель устройств
            LIMITER: '/dashboard/tools/limiter',
            LIMITER_SETTINGS: '/dashboard/tools/limiter/settings',
            TORRENT_BLOCKER_REPORTS: '/dashboard/tools/torrent-blocker-reports',
            SESSIONS_EXPLORER: '/dashboard/tools/sessions-explorer',
            HTTP_STATS: '/dashboard/tools/http-stats',
            // Wave: журнал действий
            LOGS: '/dashboard/tools/logs',
            QUICK_OPEN: '/dashboard/tools/quick-open'
        },
        // Wave: интеграции — DNS-записи (первым), домены, DPI Checker, BS Checker
        INTEGRATIONS: {
            ROOT: '/dashboard/integrations',
            DNS: '/dashboard/integrations/dns',
            DOMAINS: '/dashboard/integrations/domains',
            DPI: '/dashboard/integrations/dpi',
            BS: '/dashboard/integrations/bschecker'
        },
        TEMPLATES: {
            ROOT: '/dashboard/templates',
            TEMPLATES_BY_TYPE: '/dashboard/templates/:type',
            TEMPLATE_EDITOR: '/dashboard/templates/:type/:uuid'
        },
        SUBPAGE_CONFIGS: {
            ROOT: '/dashboard/subpage',
            SUBPAGE_CONFIG_BY_UUID: '/dashboard/subpage/:uuid'
        },
        CRM: {
            ROOT: '/dashboard/crm',
            INFRA_BILLING: '/dashboard/crm/infra-billing',
            INFRA_PROVIDERS: '/dashboard/crm/infra-billing/providers'
        }
    }
} as const

export const OPEN_ENTITY = {
    HOST: 'host',
    CONFIG_PROFILE: 'config-profile',
    EXTERNAL_SQUAD: 'external-squad',
    INTERNAL_SQUAD: 'internal-squad',
    NODE: 'node',
    NODE_PLUGIN: 'node-plugin',
    SUBPAGE_CONFIG: 'subpage-config',
    USER: 'user'
} as const

export type TOpenEntity = (typeof OPEN_ENTITY)[keyof typeof OPEN_ENTITY]

export const buildOpenEntityUrl = (entity: TOpenEntity, id: number | string) =>
    `${window.location.origin}${ROUTES.DASHBOARD.OPEN_ENTITY.replace(':entity', entity).replace(':id', String(id))}`
