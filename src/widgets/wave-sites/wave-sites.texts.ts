import { tr } from '@widgets/wave-billing/wave-billing.texts'

/**
 * Wave: свои сайты — до пяти внешних ссылок под рукой (кабинеты хостеров, бот, сервисы). Правила общие для окна
 * правки и сервера: название до 40 знаков, ссылка — только обычный сайт по http(s).
 */

export const SITES_MAX = 5
export const SITE_NAME_MAX = 40
export const SITE_URL_MAX = 2048

export interface IWaveSite {
    id: string
    name: string
    url: string
}

/** «example.com» → «https://example.com»; чужой протокол оставляем как есть — проверка его не пропустит. */
export function normalizedUrl(value: string): string {
    const trimmed = value.trim()
    if (!trimmed || /^https?:\/\//i.test(trimmed)) return trimmed
    if (/^[a-z][a-z\d+.-]*:/i.test(trimmed)) return trimmed
    return `https://${trimmed}`
}

/** Ошибки строки окна правки; null — поле в порядке. */
export function siteErrors(site: Pick<IWaveSite, 'name' | 'url'>) {
    const name = site.name.trim()
    const url = normalizedUrl(site.url)
    let urlError: null | string = null
    if (!url) urlError = tr('Enter a link', 'Укажите ссылку')
    else if (url.length > SITE_URL_MAX)
        urlError = tr('The link is too long', 'Слишком длинная ссылка')
    else
        try {
            const parsed = new URL(url)
            if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.'))
                urlError = tr('A link like https://example.com', 'Ссылка вида https://example.com')
        } catch {
            urlError = tr('A link like https://example.com', 'Ссылка вида https://example.com')
        }
    return {
        name: !name
            ? tr('Enter a name', 'Укажите название')
            : name.length > SITE_NAME_MAX
              ? tr(`Up to ${SITE_NAME_MAX} characters`, `До ${SITE_NAME_MAX} знаков`)
              : null,
        url: urlError
    }
}

/** Адрес без протокола — коротко под названием: «my.aeza.net». */
export const shortUrl = (url: string) => {
    try {
        const parsed = new URL(url)
        return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}`
    } catch {
        return url
    }
}
