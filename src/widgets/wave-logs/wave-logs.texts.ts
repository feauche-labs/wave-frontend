import { ComponentType } from 'react'
import {
    TbActivityHeartbeat,
    TbArchive,
    TbCirclesRelation,
    TbCreditCard,
    TbDots,
    TbHexagon,
    TbKey,
    TbListCheck,
    TbLogin,
    TbServer,
    TbSettings,
    TbUsers
} from 'react-icons/tb'

import { TWaveAuditEntry } from '@shared/api/hooks/wave/wave-audit.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { XrayLogo } from '@shared/ui/logos'

/** Разделы журнала — как на сервере (wave-audit.sections.ts): название, значок, цвет. */
export const WAVE_LOG_SECTIONS: {
    color: string
    Icon: ComponentType<{ size?: number | string }>
    key: string
    label: string
}[] = [
    { key: 'users', label: 'Users', Icon: TbUsers, color: 'cyan' },
    { key: 'nodes', label: 'Nodes', Icon: TbServer, color: 'teal' },
    { key: 'hosts', label: 'Hosts', Icon: TbListCheck, color: 'indigo' },
    { key: 'profiles', label: 'Profiles', Icon: XrayLogo, color: 'violet' },
    { key: 'squads', label: 'Squads', Icon: TbCirclesRelation, color: 'grape' },
    { key: 'subscription', label: 'Subscription', Icon: TbHexagon, color: 'blue' },
    { key: 'auth', label: 'Login', Icon: TbLogin, color: 'orange' },
    { key: 'tokens', label: 'API tokens', Icon: TbKey, color: 'yellow' },
    { key: 'billing', label: 'Node payments', Icon: TbCreditCard, color: 'lime' },
    { key: 'backups', label: 'Backups', Icon: TbArchive, color: 'pink' },
    { key: 'events', label: 'Events', Icon: TbActivityHeartbeat, color: 'red' },
    { key: 'settings', label: 'Settings', Icon: TbSettings, color: 'gray' },
    { key: 'other', label: 'Other', Icon: TbDots, color: 'gray' }
]

export const sectionOf = (key: string) =>
    WAVE_LOG_SECTIONS.find((section) => section.key === key) ??
    WAVE_LOG_SECTIONS[WAVE_LOG_SECTIONS.length - 1]

export const logTime = (iso: string) =>
    new Date(iso).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    })

/** Настройки из .env — понятными названиями вместо служебных имён (одно название на группу). */
const SETTING_NAMES: [RegExp, string][] = [
    [
        /^(IS_TELEGRAM_NOTIFICATIONS_ENABLED|TELEGRAM_BOT_TOKEN|WAVE_TELEGRAM_DEFAULT_CHAT)$/,
        'Telegram: bot and chat'
    ],
    [/^TELEGRAM_NOTIFY_/, 'Telegram: sections and their chats'],
    [/^WAVE_NOTIFICATIONS_EVENTS$/, 'Telegram: events'],
    [/^TELEGRAM_BOT_(PROXY|API_ROOT)$/, 'Telegram: proxy'],
    [/^WEBHOOK_/, 'Webhook'],
    [/^BANDWIDTH_USAGE_NOTIFICATIONS_/, 'Reminder: traffic is running out'],
    [/^EXPIRATION_NOTIFICATIONS/, 'Reminder: subscription ends'],
    [/^NOT_CONNECTED_USERS_NOTIFICATIONS_/, 'Reminder: never connected'],
    [/^JWT_AUTH_LIFETIME$/, 'Login session length'],
    [/^SERVICE_(CLEAN_USAGE_HISTORY|DISABLE_USER_USAGE_RECORDS)$/, 'Traffic history'],
    [/^SHORT_UUID_/, 'Subscription link format'],
    [/^METRICS_/, 'Access to metrics']
]

const BACKUP_KIND: Record<string, string> = {
    schedule: 'On schedule',
    manual: 'Manual',
    upload: 'Uploaded',
    'before-restore': 'Before restore'
}

/** «wave-20261030163155-manual.tar.gz» → «Копия от 30.10, 22:31 (вручную)»; время в имени — UTC. */
const backupLabel = (name: string) => {
    const match =
        /^(wave|upload)-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})-(.+?)(\.tar\.gz)?(\.enc)?$/.exec(
            name
        )
    if (!match) return null
    const [, prefix, y, mo, d, h, mi, s, rest] = match
    const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`)
    if (Number.isNaN(date.getTime())) return null
    const kind = prefix === 'upload' ? 'upload' : rest
    const when = date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    })
    const label = BACKUP_KIND[kind]
    return `${wt('Backup from')} ${when}${label ? ` (${wt(label).toLocaleLowerCase('ru-RU')})` : ''}`
}

/** Над чем действие — понятными словами. Старые записи тоже: переводим при показе. */
export const targetLabel = (entry: TWaveAuditEntry): null | string => {
    const target = entry.target
    if (!target) return null
    if (entry.action === 'Changed panel settings') {
        const names = target
            .split(/,\s*/)
            .map((key) => SETTING_NAMES.find(([re]) => re.test(key))?.[1] ?? key)
        return [...new Set(names)].map((name) => wt(name)).join(', ')
    }
    return backupLabel(target) ?? target
}

/** Названия действий журнала — отдельным набором («audit: …»), чтобы не путать с такими же фразами в интерфейсе. */
export const actionLabel = (action: string) => {
    const key = `audit: ${action}`
    const translated = wt(key)
    return translated === key ? wt(action) : translated
}

export const actorKind = (entry: TWaveAuditEntry) =>
    entry.actorType === 'api'
        ? { label: wt('API token'), color: 'grape' }
        : entry.actorType === 'admin'
          ? { label: wt('Administrator'), color: 'cyan' }
          : entry.actorType === 'system'
            ? { label: wt('The panel itself'), color: 'teal' }
            : { label: wt('Login attempt'), color: 'gray' }
