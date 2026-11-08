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
        hint: 'Failures, load, waves and node traffic',
        // Связь с нодой, нагрузку и волны отслеживает мониторинг Wave (ключи wave.*): с подтверждением,
        // восстановление приходит ответом. Мгновенные сообщения Ремны о связи выключены на сервере.
        events: [
            ['wave.node_down', 'Node is not responding'],
            ['wave.node_up', 'Node is back online (reply)'],
            ['wave.wave', 'Wave: several nodes down together'],
            ['wave.cpu_high', 'High load'],
            ['wave.mem_high', 'Memory is full'],
            ['wave.channel_high', 'Channel overloaded'],
            ['wave.online_drop', 'Online dropped'],
            ['wave.node_blocked', 'Looks like a block from Russia'],
            ['wave.server_down', 'Port is not responding anywhere'],
            ['wave.reserve_switched', 'Switch to a reserve IP'],
            ['wave.scenario', 'Scenario: hosts disabled, renamed or restored'],
            ['wave.reminder', 'Reminders about failures that are not over'],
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
        label: 'Billing',
        hint: 'Payment reminders',
        // Напоминания биллинга Wave (как в nodeservice): «скоро оплата» без звука, «просрочено» — со звуком и
        // раз в сутки, пока не продлят. Семь напоминаний Ремны (crm.infra_billing_*) выключены на сервере.
        events: [
            ['wave.billing_soon', 'Payment soon'],
            ['wave.billing_overdue', 'Payment overdue']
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
    },
    {
        key: 'integrations',
        env: 'TELEGRAM_NOTIFY_INTEGRATIONS',
        label: 'Integrations',
        hint: 'DNS records, domains, DPI Checker and BS Checker bridges',
        // Раздел Wave: замены DNS-записей — сама (адрес ноды сменился), вручную в панели и «не вышло»; домены —
        // сертификат или срок домена скоро кончится, сайт не открывается, снова в порядке; итоги
        // проверок DPI Checker, запущенных из панели (вручную и по расписанию); серверы мостов BS Checker — перестал
        // отвечать точке и снова работает (наблюдение в фоне).
        events: [
            ['wave.dns_auto', 'DNS record updated automatically'],
            ['wave.dns_manual', 'DNS record changed manually'],
            ['wave.dns_failed', 'DNS record not updated'],
            ['wave.domains', 'Domains: certificate or domain term ends soon, site does not open'],
            ['wave.dpi_result', 'DPI Checker check result'],
            ['wave.bs_down', 'BS Checker bridge server does not answer'],
            ['wave.bs_up', 'BS Checker bridge server works again']
        ]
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
