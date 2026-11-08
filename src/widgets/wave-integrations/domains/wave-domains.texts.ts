import { plural, tr } from '@widgets/wave-billing/wave-billing.texts'

import {
    TWaveDomain,
    TWaveDomainCert,
    TWaveDomainProblem,
    TWaveDomainTone
} from '@shared/api/hooks/wave/wave-domains.hooks'

/** Wave: тексты и цвета раздела «Домены». */

export const TONE_COLOR: Record<TWaveDomainTone, string> = {
    bad: 'red',
    soon: 'orange',
    ok: 'teal'
}

/** Цвет числа дней: в порядке — обычный белый, беда — красный, скоро — оранжевый. */
export const toneText = (tone: TWaveDomainTone) =>
    tone === 'ok' ? 'white' : `${TONE_COLOR[tone]}.4`

export const dayWord = (n: number) => plural(n, ['day', 'days'], ['день', 'дня', 'дней'])

/** «2 дня», «меньше суток», «Истёк 3 дня назад». */
export function daysText(days: number) {
    if (days < 0) {
        const ago = -days - 1
        return ago < 1
            ? tr('Expired today', 'Истёк сегодня')
            : tr(`Expired ${dayWord(ago)} ago`, `Истёк ${dayWord(ago)} назад`)
    }
    if (days === 0) return tr('less than a day', 'меньше суток')
    return dayWord(days)
}

/** «10 ноября», в другом году (или по просьбе) — с годом. */
export function dateText(iso: string, withYear = false) {
    const date = new Date(iso)
    const sameYear = date.getFullYear() === new Date().getFullYear()
    return new Intl.DateTimeFormat(tr('en-GB', 'ru-RU'), {
        day: 'numeric',
        month: 'long',
        ...(sameYear && !withYear ? {} : { year: 'numeric' })
    })
        .format(date)
        .replace(' г.', '')
}

/** Коротко — в таблице. */
export function problemShort(problem: TWaveDomainProblem) {
    switch (problem) {
        case 'mismatch':
            return tr('Another domain', 'Чужой сертификат')
        case 'chain':
            return tr('Incomplete chain', 'Нет промежуточного')
        case 'untrusted':
            return tr('Not trusted', 'Не доверяют')
        case 'expired':
            return tr('Expired', 'Истёк')
        case 'dns':
            return tr('Not in DNS', 'Нет в DNS')
        default:
            return tr('Does not open', 'Не открылся')
    }
}

/** Подробно — в окне домена и под строкой таблицы. */
export function problemText(problem: TWaveDomainProblem, cert: TWaveDomainCert, port: number) {
    const names = cert.cert?.names.slice(0, 3).join(', ') ?? '—'
    switch (problem) {
        case 'dns':
            return tr('The name is not found in DNS.', 'Имя не найдено в DNS.')
        case 'refused':
            return tr(`Port ${port} is closed.`, `Порт ${port} закрыт.`)
        case 'timeout':
            return tr('The server did not answer in 10 seconds.', 'Сервер не ответил за 10 секунд.')
        case 'tls':
            return tr(
                'A secure connection could not be established.',
                'Не удалось установить защищённое соединение.'
            )
        case 'mismatch':
            return tr(`Issued for ${names}.`, `Выдан для ${names}.`)
        case 'chain':
            return tr(
                'The server does not send the intermediate certificate — some apps will not connect.',
                'Сервер не отдаёт промежуточный сертификат — часть приложений не подключится.'
            )
        case 'untrusted':
            return cert.cert?.selfSigned
                ? tr(
                      'Self-signed — browsers do not trust it.',
                      'Самоподписанный — браузеры ему не доверяют.'
                  )
                : tr(
                      'Issued by an unknown authority — browsers do not trust it.',
                      'Выдан неизвестным центром — браузеры ему не доверяют.'
                  )
        case 'expired':
            return tr('The certificate has expired.', 'Сертификат истёк.')
        default:
            return tr('The check failed.', 'Проверка не удалась.')
    }
}

/** Сертификат для таблицы: тот, что ближе к беде. */
export const mainCert = (item: TWaveDomain): null | TWaveDomainCert =>
    item.main === 'server' ? item.server : item.main === 'front' ? item.front : null

/** «Панель · Хост «Германия-1»». */
export function usesText(item: TWaveDomain) {
    return item.uses
        .map((use) =>
            use.kind === 'panel'
                ? tr('Panel', 'Панель')
                : use.kind === 'sub'
                  ? tr('Subscription page', 'Страница подписки')
                  : use.reality === 'site'
                    ? tr(
                          `Host «${use.label}» · disguise site (Reality)`,
                          `Хост «${use.label}» · сайт маскировки (Reality)`
                      )
                    : use.reality === 'address'
                      ? tr(`Host «${use.label}» (Reality)`, `Хост «${use.label}» (Reality)`)
                      : tr(`Host «${use.label}»`, `Хост «${use.label}»`)
        )
        .join(' · ')
}

export const nameWithPort = (name: string, port: number) =>
    port === 443 ? name : `${name}:${port}`

/** Бесплатные 90-дневные сертификаты продлеваются сами за 30 дней до конца. */
export const autoRenewing = (issuer: string) => /let's encrypt|zerossl|google trust/i.test(issuer)

/** Строка истории словами. */
export function eventText(event: { data: Record<string, unknown>; kind: string }) {
    const data = event.data
    const which = data.which === 'server' ? tr(' on the server', ' на сервере') : ''
    const when = (value: unknown) => (typeof value === 'string' ? dateText(value, true) : '—')
    switch (event.kind) {
        case 'added':
            return tr('Added to the list', 'Добавлен в список')
        case 'renewed':
            return tr(
                `Certificate${which} renewed: until ${when(data.to)}`,
                `Сертификат${which} обновлён: до ${when(data.to)}`
            )
        case 'problem':
            return `${problemShort(data.problem as TWaveDomainProblem)}${which}${
                typeof data.names === 'string'
                    ? tr(` — for ${data.names}`, ` — выдан для ${data.names}`)
                    : ''
            }`
        case 'recovered':
            return tr(`Fine again${which}`, `Снова в порядке${which}`)
        case 'zone_renewed':
            return tr(
                `Domain renewed: until ${when(data.to)}`,
                `Домен продлён: до ${when(data.to)}`
            )
        case 'notice': {
            const telegram = tr(' — Telegram message', ' — сообщение в Telegram')
            const zone = data.which === 'zone'
            switch (data.notice) {
                case 'days': {
                    const days = typeof data.days === 'number' ? daysText(data.days) : '—'
                    return zone
                        ? tr(`Domain: ${days} left`, `Домен: осталось ${days}`) + telegram
                        : tr(`${days} left${which}`, `Осталось ${days}${which}`) + telegram
                }
                case 'expired':
                    return (
                        (zone
                            ? tr('The domain term has ended', 'Срок домена закончился')
                            : tr(`Certificate${which} expired`, `Сертификат${which} истёк`)) +
                        telegram
                    )
                case 'problem':
                    return `${problemShort(data.problem as TWaveDomainProblem)}${which}${telegram}`
                case 'recovered':
                    return tr(`Fine again${which}`, `Снова в порядке${which}`) + telegram
                case 'renewed':
                    return (
                        (zone
                            ? tr('Domain renewed', 'Домен продлён')
                            : tr(`Certificate${which} renewed`, `Сертификат${which} обновлён`)) +
                        telegram
                    )
                default:
                    return tr('Telegram message', 'Сообщение в Telegram')
            }
        }
        default:
            return event.kind
    }
}

/** Цвет точки в истории. */
export function eventTone(event: { data: Record<string, unknown>; kind: string }) {
    if (event.kind === 'problem') return 'red'
    if (event.kind === 'renewed' || event.kind === 'recovered' || event.kind === 'zone_renewed')
        return 'teal'
    if (event.kind === 'notice') {
        if (event.data.notice === 'days') return 'orange'
        if (event.data.notice === 'recovered' || event.data.notice === 'renewed') return 'teal'
        return 'red'
    }
    return 'gray'
}

/** Почему имя не добавилось. */
export function invalidReason(reason: string) {
    switch (reason) {
        case 'ip':
            return tr('an IP address, not a domain', 'это IP, а не домен')
        case 'wildcard':
            return tr('a wildcard — add a specific name', 'звёздочка — укажите конкретное имя')
        case 'local':
            return tr('a local name', 'локальное имя')
        case 'port':
            return tr('wrong port', 'неверный порт')
        default:
            return tr('not a domain name', 'не похоже на домен')
    }
}
