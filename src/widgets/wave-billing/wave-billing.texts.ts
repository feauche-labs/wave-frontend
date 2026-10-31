import i18n from 'i18next'
import { IconType } from 'react-icons'
import { TbDots, TbKey, TbServer, TbShieldCheck, TbWorld } from 'react-icons/tb'

import {
    TWaveBillingCurrency,
    TWaveBillingDue,
    TWaveBillingItem,
    TWaveBillingKind,
    TWaveBillingTotal,
    TWaveBillingUnit
} from '@shared/api/hooks/wave/wave-billing.hooks'

/**
 * Wave: тексты биллинга (как в nodeservice). Фразы с числами собираются целиком на языке панели, поэтому
 * здесь tr(англ., рус.), а не словарь.
 */

const ru = () => (i18n.resolvedLanguage ?? i18n.language ?? 'ru').startsWith('ru')
export const tr = (en: string, russian: string) => (ru() ? russian : en)
const locale = () => (ru() ? 'ru-RU' : 'en-US')

/** «1 оплата», «2 оплаты», «5 оплат». */
export function plural(n: number, en: [string, string], russian: [string, string, string]) {
    if (!ru()) return `${n} ${n === 1 ? en[0] : en[1]}`
    const mod10 = n % 10
    const mod100 = n % 100
    const form =
        mod10 === 1 && mod100 !== 11
            ? russian[0]
            : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
              ? russian[1]
              : russian[2]
    return `${n} ${form}`
}

export const paymentsCount = (n: number) =>
    plural(n, ['payment', 'payments'], ['оплата', 'оплаты', 'оплат'])
export const nodesCount = (n: number) => plural(n, ['node', 'nodes'], ['нода', 'ноды', 'нод'])
export const daysCount = (n: number) => plural(n, ['day', 'days'], ['день', 'дня', 'дней'])

export const KIND_LABEL = (kind: TWaveBillingKind): string =>
    ({
        server: tr('Server', 'Сервер'),
        rent: tr('Rent', 'Аренда'),
        domain: tr('Domain', 'Домен'),
        cert: tr('Certificate', 'Сертификат'),
        other: tr('Other', 'Другое')
    })[kind]

export const KIND_HINT = (kind: TWaveBillingKind): string =>
    ({
        server: tr(
            'A server at a hosting company that runs a node.',
            'Сервер у хостера, на котором работает нода.'
        ),
        rent: tr(
            'Rent from a provider — for example, an entry point with a white IP.',
            'Аренда у провайдера или арендодателя — например, вход с белым IP.'
        ),
        domain: tr('Domain registration.', 'Регистрация домена.'),
        cert: tr(
            'A certificate: choose the node it is deployed on — that is where to renew it.',
            'Сертификат: укажите, на какой ноде он развёрнут — подскажет, где продлевать.'
        ),
        other: tr(
            'Everything else: subscriptions, IP addresses, backups.',
            'Всё остальное: подписки, IP, резервные копии.'
        )
    })[kind]

export const KIND_ICON: Record<TWaveBillingKind, IconType> = {
    server: TbServer,
    rent: TbKey,
    domain: TbWorld,
    cert: TbShieldCheck,
    other: TbDots
}

/** Цвет вида в статистике (цвета Mantine). */
export const KIND_COLOR: Record<TWaveBillingKind, string> = {
    server: 'cyan.6',
    rent: 'violet.5',
    domain: 'teal.6',
    cert: 'yellow.6',
    other: 'gray.6'
}

export const CURRENCY_SIGN: Record<TWaveBillingCurrency, string> = { RUB: '₽', USD: '$', EUR: '€' }

/** Сумма из копеек: «1 290 ₽», «€9.50», «$6». */
export function money(minor: number, currency: TWaveBillingCurrency): string {
    const v = minor / 100
    const digits = { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }
    if (currency === 'RUB') return `${v.toLocaleString('ru-RU', digits)} ₽`
    return `${CURRENCY_SIGN[currency]}${v.toLocaleString('en-US', digits)}`
}

/** Рубли целыми — для итогов и сумм «≈». */
export const rub = (minor: number) => money(Math.round(minor / 100) * 100, 'RUB')

/** «≈ 904 ₽» для $ и €, пусто для рублей. */
export function rubHint(item: Pick<TWaveBillingItem, 'amountRubTodayMinor' | 'currency'>) {
    if (item.currency === 'RUB' || item.amountRubTodayMinor === null) return null
    return `≈ ${rub(item.amountRubTodayMinor)}`
}

/** «12 000 ₽ · $190 · €48» — сколько в каких валютах. */
export const currencyLine = (total: TWaveBillingTotal) =>
    total.byCurrency.map((c) => money(c.amountMinor, c.currency)).join(' · ')

/** «каждые 3 дня», «раз в месяц», «каждые 2 года», «разово». */
export function periodLabel(unit: TWaveBillingUnit, count: number): string {
    if (unit === 'once') return tr('one-time', 'разово')
    if (!ru()) {
        if (count === 1) return unit === 'day' ? 'every day' : `every ${unit}`
        return `every ${count} ${unit}s`
    }
    const forms: Record<Exclude<TWaveBillingUnit, 'once'>, [string, string, string]> = {
        day: ['день', 'дня', 'дней'],
        week: ['неделю', 'недели', 'недель'],
        month: ['месяц', 'месяца', 'месяцев'],
        year: ['год', 'года', 'лет']
    }
    if (count === 1) return unit === 'day' ? 'каждый день' : `раз в ${forms[unit][0]}`
    return `каждые ${plural(count, ['', ''], forms[unit])}`
}

/** Готовые периоды для кнопок; «своё» — любое число дней/недель/месяцев/лет. */
export const PERIOD_PRESETS = (): { count: number; label: string; unit: TWaveBillingUnit }[] => [
    { unit: 'day', count: 1, label: tr('every day', 'каждый день') },
    { unit: 'day', count: 3, label: tr('every 3 days', 'каждые 3 дня') },
    { unit: 'week', count: 1, label: tr('week', 'неделя') },
    { unit: 'day', count: 30, label: tr('30 days', '30 дней') },
    { unit: 'month', count: 1, label: tr('month', 'месяц') },
    { unit: 'month', count: 3, label: tr('3 months', '3 месяца') },
    { unit: 'year', count: 1, label: tr('year', 'год') },
    { unit: 'once', count: 1, label: tr('one-time', 'разово') }
]

const DAY_MS = 86_400_000

/** «через 2 дня», «через 40 минут», «просрочено на 3 дня». */
export function dueWords(iso: string, now = Date.now()): string {
    const ms = Date.parse(iso) - now
    const abs = Math.abs(ms)
    const days = Math.floor(abs / DAY_MS)
    const hours = Math.floor(abs / 3_600_000)
    const minutes = Math.floor(abs / 60_000)
    const d = (n: number) => plural(n, ['day', 'days'], ['день', 'дня', 'дней'])
    const h = (n: number) => plural(n, ['hour', 'hours'], ['час', 'часа', 'часов'])
    const m = (n: number) => plural(n, ['minute', 'minutes'], ['минуту', 'минуты', 'минут'])
    if (ms <= 0) {
        const span = days >= 1 ? d(days) : hours >= 1 ? h(hours) : minutes >= 1 ? m(minutes) : null
        return span
            ? tr(`overdue by ${span}`, `просрочено на ${span}`)
            : tr('just overdue', 'просрочено только что')
    }
    // В будущее округляем: «через 1 день 23 часа» — это «через 2 дня».
    if (ms >= 20 * 3_600_000) {
        const ahead = Math.max(1, Math.round(ms / DAY_MS))
        return tr(`in ${d(ahead)}`, `через ${d(ahead)}`)
    }
    if (hours >= 1) return tr(`in ${h(hours)}`, `через ${h(hours)}`)
    if (minutes >= 1) return tr(`in ${m(minutes)}`, `через ${m(minutes)}`)
    return tr('in less than a minute', 'меньше чем через минуту')
}

/** «2 октября, 18:00»; другой год — с годом. */
export function formatDue(iso: string): string {
    const d = new Date(iso)
    const sameYear = d.getFullYear() === new Date().getFullYear()
    return new Intl.DateTimeFormat(locale(), {
        day: 'numeric',
        month: 'long',
        ...(sameYear ? {} : { year: 'numeric' }),
        hour: '2-digit',
        minute: '2-digit'
    })
        .format(d)
        .replace(' в ', ', ')
        .replace(' г.,', ',')
}

/** «29 сен» для компактных мест. */
export const shortDate = (iso: string) =>
    new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' })
        .format(new Date(iso))
        .replace('.', '')

/** Дата курса словами: «27 сентября». Полдень — чтобы пояс браузера не сдвинул число. */
export const rateDay = (date: string) =>
    new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(
        new Date(`${date}T12:00:00`)
    )

/** Московская дата YYYY-MM-DD: курс ЦБ устанавливается на неё. */
export const moscowDate = (at: number = Date.now()) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(at)

/** «сегодня» или «на 27 сентября», если курс не сегодняшний. */
export function rateDayPhrase(date: null | string | undefined): string {
    if (!date || date >= moscowDate()) return tr('today', 'сегодня')
    return tr(`on ${rateDay(date)}`, `на ${rateDay(date)}`)
}

/** «Обновлено 14:00», «Обновлено вчера, 09:07», «Обновлено 27 сентября». */
export function ratesUpdatedLabel(fetchedAt: string, now = Date.now()): string {
    const d = new Date(fetchedAt)
    const today = new Date(now)
    const time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
    const dayStart = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
    const days = Math.round((dayStart(today) - dayStart(d)) / DAY_MS)
    if (days <= 0) return tr(`Updated ${time}`, `Обновлено ${time}`)
    if (days === 1) return tr(`Updated yesterday, ${time}`, `Обновлено вчера, ${time}`)
    const date = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(d)
    return tr(`Updated ${date}`, `Обновлено ${date}`)
}

/** Цвет срока (Mantine). */
export const DUE_COLOR: Record<TWaveBillingDue, string> = {
    overdue: 'red',
    today: 'red',
    soon: 'yellow',
    ok: 'teal',
    archived: 'gray'
}

export const DUE_LABEL = (state: TWaveBillingDue): string =>
    ({
        overdue: tr('Overdue', 'Просрочено'),
        today: tr('Less than a day left', 'Меньше суток до оплаты'),
        soon: tr('Payment soon', 'Скоро оплата'),
        ok: tr('Paid', 'Оплачено'),
        archived: tr('Archived', 'В архиве')
    })[state]

function zonedParts(at: Date, timeZone: string) {
    try {
        const p = Object.fromEntries(
            new Intl.DateTimeFormat('en-US', {
                timeZone,
                hourCycle: 'h23',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            })
                .formatToParts(at)
                .map((x) => [x.type, x.value])
        )
        const n = (key: string) => Number(p[key] ?? 0)
        return {
            y: n('year'),
            m: n('month'),
            d: n('day'),
            h: n('hour'),
            min: n('minute'),
            s: n('second')
        }
    } catch {
        return {
            y: at.getUTCFullYear(),
            m: at.getUTCMonth() + 1,
            d: at.getUTCDate(),
            h: at.getUTCHours(),
            min: at.getUTCMinutes(),
            s: at.getUTCSeconds()
        }
    }
}

function zonedMoment(p: ReturnType<typeof zonedParts>, ms: number, timeZone: string): Date {
    const wall = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s, ms)
    const offset = (at: Date) => {
        const z = zonedParts(at, timeZone)
        return Date.UTC(z.y, z.m - 1, z.d, z.h, z.min, z.s) - Math.floor(at.getTime() / 1000) * 1000
    }
    const first = wall - offset(new Date(wall))
    return new Date(wall - offset(new Date(first)))
}

/** Следующая дата по календарю пояса оплаты (как на сервере): месяц — то же число, 31-е сохраняется. */
export function addPeriod(
    from: Date,
    unit: TWaveBillingUnit,
    count: number,
    timeZone = 'UTC',
    billingDay?: null | number
): Date {
    const p = zonedParts(from, timeZone)
    if (unit === 'day' || unit === 'week') {
        const shifted = new Date(Date.UTC(p.y, p.m - 1, p.d + count * (unit === 'week' ? 7 : 1)))
        return zonedMoment(
            {
                ...p,
                y: shifted.getUTCFullYear(),
                m: shifted.getUTCMonth() + 1,
                d: shifted.getUTCDate()
            },
            from.getUTCMilliseconds(),
            timeZone
        )
    }
    if (unit === 'month' || unit === 'year') {
        const months = unit === 'month' ? count : 12 * count
        const target = new Date(Date.UTC(p.y, p.m - 1 + months, 1))
        const last = new Date(
            Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
        ).getUTCDate()
        return zonedMoment(
            {
                ...p,
                y: target.getUTCFullYear(),
                m: target.getUTCMonth() + 1,
                d: Math.min(billingDay ?? p.d, last)
            },
            from.getUTCMilliseconds(),
            timeZone
        )
    }
    return new Date(from)
}

/** Короткие названия месяцев: «янв» … «дек». */
export const monthShort = (month: number) =>
    new Intl.DateTimeFormat(locale(), { month: 'short' })
        .format(new Date(2026, month - 1, 15))
        .replace('.', '')

/** «Октябрь». */
export const monthLong = (month: number, year = new Date().getFullYear()) => {
    const name = new Intl.DateTimeFormat(locale(), { month: 'long' }).format(
        new Date(year, month - 1, 15)
    )
    return name.charAt(0).toUpperCase() + name.slice(1)
}
