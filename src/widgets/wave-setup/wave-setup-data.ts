import i18n from 'i18next'

import { instance } from '@shared/api/axios'
import {
    TWaveEnvItems,
    waveEnvBool,
    waveEnvNumberList,
    waveEnvValue
} from '@shared/api/hooks/wave/wave-env.hooks'

import {
    WAVE_TELEGRAM_CATEGORIES,
    joinTelegramTarget,
    splitTelegramTarget
} from '../wave-settings/wave-telegram-events'
import { IWaveSetupValues, WAVE_SETUP_DEFAULTS } from './wave-setup-steps'

/**
 * Wave: данные мастера первой настройки — что уже настроено (значения подставляются в шаги)
 * и как превратить ответы мастера в настройки панели.
 */

export const WEEKDAY_NAMES = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday'
]

export const isSetupDone = async (): Promise<boolean> => {
    try {
        const { data } = await instance.get('/api/wave/setup')
        return data.response.done === true
    } catch {
        // Не узнали — не навязываем окно.
        return true
    }
}

export const markSetupDone = () => {
    // Первая настройка пройдена — отметка «только что зарегистрировались» больше не нужна
    // (после восстановления копии снова откроется полная настройка с шагом входа).
    try {
        sessionStorage.removeItem('wave-just-registered')
    } catch {
        // нет хранилища — нечего убирать
    }
    return instance.put('/api/wave/setup/done').catch(() => undefined)
}

/** Администратора только что создали в этом окне — шаг «Вход в панель» в первой настройке не нужен. */
const JUST_REGISTERED_KEY = 'wave-just-registered'
export const markJustRegistered = () => {
    try {
        sessionStorage.setItem(JUST_REGISTERED_KEY, '1')
    } catch {
        // без хранилища шаг просто останется
    }
}
export const wasJustRegistered = (): boolean => {
    try {
        return sessionStorage.getItem(JUST_REGISTERED_KEY) === '1'
    } catch {
        return false
    }
}

/** Значения для шагов: из настроек панели, копий и оформления страницы входа. */
export async function loadSetupValues(): Promise<IWaveSetupValues> {
    const [env, backups, settings] = await Promise.all([
        instance
            .get('/api/wave/settings/env')
            .then((r) => r.data.response.items as TWaveEnvItems)
            .catch(() => ({}) as TWaveEnvItems),
        instance
            .get('/api/wave/backups')
            .then((r) => r.data.response)
            .catch(() => null),
        instance
            .get('/api/remnawave-settings')
            .then((r) => r.data.response)
            .catch(() => null)
    ])

    const targets = WAVE_TELEGRAM_CATEGORIES.map((c) => waveEnvValue(env, c.env))
    const main = waveEnvValue(env, 'WAVE_TELEGRAM_DEFAULT_CHAT') || targets.find(Boolean) || ''
    const { chat, topic } = splitTelegramTarget(main)
    const anyTelegramTarget = targets.some(Boolean)
    const backup = backups?.settings
    const listOr = (key: string, fallback: string[]) => {
        const list = waveEnvNumberList(env, key)
        return list.length ? list : fallback
    }

    return {
        ...WAVE_SETUP_DEFAULTS,
        language: (i18n.resolvedLanguage ?? i18n.language ?? 'ru').startsWith('ru') ? 'ru' : 'en',
        panelName: settings?.brandingSettings?.title ?? WAVE_SETUP_DEFAULTS.panelName,
        logoUrl: settings?.brandingSettings?.logoUrl ?? '',
        tgEnabled: waveEnvBool(env, 'IS_TELEGRAM_NOTIFICATIONS_ENABLED'),
        tgTokenSaved: env.TELEGRAM_BOT_TOKEN?.hasValue ?? false,
        tgChat: chat,
        tgTopic: topic,
        tgSend: anyTelegramTarget
            ? WAVE_TELEGRAM_CATEGORIES.filter((_, index) => targets[index]).map((c) => c.key)
            : WAVE_SETUP_DEFAULTS.tgSend,
        bkFrequency: backup?.frequency ?? WAVE_SETUP_DEFAULTS.bkFrequency,
        bkEveryHours: backup?.everyHours ?? WAVE_SETUP_DEFAULTS.bkEveryHours,
        bkTime: backup?.time ?? WAVE_SETUP_DEFAULTS.bkTime,
        bkDay: WEEKDAY_NAMES[(backup?.weekday ?? 7) - 1] ?? 'Sunday',
        bkKeep: backup?.keep ?? WAVE_SETUP_DEFAULTS.bkKeep,
        bkToTelegram: backup ? backup.toTelegram : WAVE_SETUP_DEFAULTS.bkToTelegram,
        bkPasswordSaved: backup?.hasPassword ?? false,
        rmTraffic: waveEnvBool(env, 'BANDWIDTH_USAGE_NOTIFICATIONS_ENABLED'),
        rmTrafficValues: listOr(
            'BANDWIDTH_USAGE_NOTIFICATIONS_THRESHOLD',
            WAVE_SETUP_DEFAULTS.rmTrafficValues
        ),
        rmExpire: waveEnvBool(env, 'EXPIRATION_NOTIFICATIONS_ENABLED'),
        rmExpireValues: listOr('EXPIRATION_NOTIFICATIONS', WAVE_SETUP_DEFAULTS.rmExpireValues),
        rmNever: waveEnvBool(env, 'NOT_CONNECTED_USERS_NOTIFICATIONS_ENABLED'),
        rmNeverValues: listOr(
            'NOT_CONNECTED_USERS_NOTIFICATIONS_AFTER_HOURS',
            WAVE_SETUP_DEFAULTS.rmNeverValues
        )
    }
}

const numberList = (values: string[]) =>
    JSON.stringify(
        [...new Set(values.map((v) => Number(v.trim())).filter(Number.isInteger))].sort(
            (a, b) => a - b
        )
    )

/**
 * Настройки из .env, которые поменял мастер. Неизменённое и пропущенные шаги не трогаем —
 * иначе мастер затёр бы, например, отдельные чаты разделов, заданные на странице настроек.
 */
export function envChanges(
    values: IWaveSetupValues,
    initial: IWaveSetupValues,
    skipped: Set<string>
): Record<string, string> {
    const changes: Record<string, string> = {}

    if (!skipped.has('telegram')) {
        if (values.tgEnabled !== initial.tgEnabled) {
            changes.IS_TELEGRAM_NOTIFICATIONS_ENABLED = String(values.tgEnabled)
        }
        if (values.tgToken) changes.TELEGRAM_BOT_TOKEN = values.tgToken.trim()
        const targetChanged =
            values.tgChat !== initial.tgChat ||
            values.tgTopic !== initial.tgTopic ||
            values.tgSend.join() !== initial.tgSend.join()
        if (targetChanged) {
            const main = joinTelegramTarget(values.tgChat, values.tgTopic)
            changes.WAVE_TELEGRAM_DEFAULT_CHAT = main
            for (const category of WAVE_TELEGRAM_CATEGORIES) {
                changes[category.env] = values.tgSend.includes(category.key) ? main : ''
            }
        }
    }

    if (!skipped.has('reminders')) {
        const pairs = [
            [
                'rmTraffic',
                'rmTrafficValues',
                'BANDWIDTH_USAGE_NOTIFICATIONS_ENABLED',
                'BANDWIDTH_USAGE_NOTIFICATIONS_THRESHOLD'
            ],
            [
                'rmExpire',
                'rmExpireValues',
                'EXPIRATION_NOTIFICATIONS_ENABLED',
                'EXPIRATION_NOTIFICATIONS'
            ],
            [
                'rmNever',
                'rmNeverValues',
                'NOT_CONNECTED_USERS_NOTIFICATIONS_ENABLED',
                'NOT_CONNECTED_USERS_NOTIFICATIONS_AFTER_HOURS'
            ]
        ] as const
        for (const [on, list, enabledKey, listKey] of pairs) {
            if (values[on] !== initial[on] || values[list].join() !== initial[list].join()) {
                changes[enabledKey] = String(values[on])
                changes[listKey] = values[list].length ? numberList(values[list]) : ''
            }
        }
    }

    return changes
}
