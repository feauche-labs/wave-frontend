import i18n from 'i18next'

/**
 * Wave: число со словом для плиток — «1 инбаунд», «5 нод», «12 пользователей» (на английском — «1 inbound»).
 */
const FORMS = {
    inbounds: { en: ['inbound', 'inbounds'], ru: ['инбаунд', 'инбаунда', 'инбаундов'] },
    nodes: { en: ['node', 'nodes'], ru: ['нода', 'ноды', 'нод'] },
    users: { en: ['user', 'users'], ru: ['пользователь', 'пользователя', 'пользователей'] },
    cores: { en: ['core', 'cores'], ru: ['ядро', 'ядра', 'ядер'] }
} as const

export function waveCount(n: number, what: keyof typeof FORMS): string {
    const isRu = (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru')
    const value = n.toLocaleString(isRu ? 'ru-RU' : 'en-US')
    if (!isRu) return `${value} ${n === 1 ? FORMS[what].en[0] : FORMS[what].en[1]}`
    const mod10 = n % 10
    const mod100 = n % 100
    const form =
        mod10 === 1 && mod100 !== 11
            ? FORMS[what].ru[0]
            : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
              ? FORMS[what].ru[1]
              : FORMS[what].ru[2]
    return `${value} ${form}`
}
