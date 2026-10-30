/** Wave: события для Telegram по разделам — для «Выбрать отдельные события». Ключ раздела = TELEGRAM_NOTIFY_*. */
export const WAVE_TELEGRAM_CATEGORIES = [
    {
        key: 'users',
        env: 'TELEGRAM_NOTIFY_USERS',
        label: 'Users',
        hint: 'Created, expired, traffic limits',
        events: [
            ['user.created', 'User created'],
            ['user.modified', 'User changed'],
            ['user.deleted', 'User deleted'],
            ['user.revoked', 'Subscription re-issued'],
            ['user.disabled', 'User disabled'],
            ['user.enabled', 'User enabled'],
            ['user.limited', 'Traffic limit reached'],
            ['user.expired', 'User expired'],
            ['user.traffic_reset', 'Traffic reset'],
            ['user.first_connected', 'First connection'],
            ['user.bandwidth_usage_threshold_reached', 'Traffic is running out'],
            ['user.expiration', 'Subscription ends'],
            ['user.not_connected', 'Never connected']
        ]
    },
    {
        key: 'nodes',
        env: 'TELEGRAM_NOTIFY_NODES',
        label: 'Nodes',
        hint: 'Node down and back online, node traffic',
        events: [
            ['node.connection_lost', 'Node unreachable'],
            ['node.connection_restored', 'Node back online'],
            ['node.traffic_notify', 'Node traffic limit'],
            ['node.created', 'Node created'],
            ['node.modified', 'Node changed'],
            ['node.disabled', 'Node disabled'],
            ['node.enabled', 'Node enabled'],
            ['node.deleted', 'Node deleted']
        ]
    },
    {
        key: 'crm',
        env: 'TELEGRAM_NOTIFY_CRM',
        label: 'Node payments',
        hint: 'Payment reminders',
        events: [
            ['crm.infra_billing_node_payment_in_7_days', 'Payment in 7 days'],
            ['crm.infra_billing_node_payment_in_48hrs', 'Payment in 48 hours'],
            ['crm.infra_billing_node_payment_in_24hrs', 'Payment in 24 hours'],
            ['crm.infra_billing_node_payment_due_today', 'Payment due today'],
            ['crm.infra_billing_node_payment_overdue_24hrs', 'Payment overdue by 24 hours'],
            ['crm.infra_billing_node_payment_overdue_48hrs', 'Payment overdue by 48 hours'],
            ['crm.infra_billing_node_payment_overdue_7_days', 'Payment overdue by 7 days']
        ]
    },
    {
        key: 'service',
        env: 'TELEGRAM_NOTIFY_SERVICE',
        label: 'Service',
        hint: 'Panel start, logins, API tokens',
        events: [
            ['service.panel_started', 'Panel started'],
            ['service.login_attempt_failed', 'Failed login'],
            ['service.login_attempt_success', 'Successful login'],
            ['service.api_token_created', 'API token created'],
            ['service.api_token_deleted', 'API token deleted'],
            ['service.subpage_config_changed', 'Subscription page changed']
        ]
    },
    {
        key: 'tblocker',
        env: 'TELEGRAM_NOTIFY_TBLOCKER',
        label: 'Torrent blocker',
        hint: 'Blocked torrent connections',
        events: [['torrent_blocker.report', 'Torrent blocker report']]
    }
] as const

export type TWaveTelegramCategory = (typeof WAVE_TELEGRAM_CATEGORIES)[number]['key']

/** «-100123:45» → { chat: '-100123', topic: '45' } */
export const splitTelegramTarget = (target: string) => {
    const [chat = '', topic = ''] = target.split(':')
    return { chat: chat.trim(), topic: topic.trim() }
}

export const joinTelegramTarget = (chat: string, topic: string) =>
    chat.trim() ? (topic.trim() ? `${chat.trim()}:${topic.trim()}` : chat.trim()) : ''
