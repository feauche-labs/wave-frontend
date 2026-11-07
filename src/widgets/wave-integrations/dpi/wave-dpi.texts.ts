import { tr } from '@widgets/wave-billing/wave-billing.texts'

import { TDpiCheck, TDpiLocation, TDpiOverview } from '@shared/api/hooks/wave/wave-dpi.hooks'

/** Wave: DPI Checker — подписи, итоги и деньги словами, общие для страницы и окон. */

export const RUNNING = ['pending', 'active', 'running']
export const isRunning = (check: Pick<TDpiCheck, 'status'>) => RUNNING.includes(check.status)

export const locationName = (location: string) =>
    ({
        russia: tr('Russia', 'Россия'),
        china: tr('China', 'Китай'),
        iran: tr('Iran', 'Иран'),
        turkmenistan: tr('Turkmenistan', 'Туркменистан')
    })[location as TDpiLocation] ?? location

export const locationIn = (location: string) =>
    ({
        russia: tr('in Russia', 'в России'),
        china: tr('in China', 'в Китае'),
        iran: tr('in Iran', 'в Иране'),
        turkmenistan: tr('in Turkmenistan', 'в Туркменистане')
    })[location as TDpiLocation] ?? location

export const modeName = (mode: string) =>
    mode === 'vpn' ? tr('by VLESS key', 'по ключу VLESS') : tr('by IP', 'по IP')

/** Откуда запущена: из панели (вручную, по расписанию, сценарием), с сайта, из бота, монитором DPI Checker. */
export function sourceLabel(check: Pick<TDpiCheck, 'panel' | 'source'>): string {
    if (check.panel === 'schedule') return tr('on schedule', 'по расписанию')
    if (check.panel === 'scenario') return tr('by a scenario', 'сценарием')
    if (check.panel === 'manual') return tr('from the panel', 'из панели')
    const source = (check.source ?? '').toLowerCase()
    if (source === 'web' || source === 'site') return tr('from the site', 'с сайта')
    if (source === 'bot' || source === 'telegram') return tr('from the bot', 'из бота')
    if (source === 'monitor') return tr('DPI monitor', 'монитор DPI')
    if (source === 'api') return tr('by API', 'по API')
    return source || '—'
}

/** Итог проверки значком: цвет и подпись. 0 из 0 — «нет данных», а не «недоступна». */
export function verdictView(check: TDpiCheck): { color: string; label: string } {
    if (check.status === 'pending') return { color: 'gray', label: tr('Queued', 'В очереди') }
    if (isRunning(check))
        return {
            color: 'cyan',
            label: check.progress
                ? `${tr('Running', 'Идёт')} · ${Math.round(check.progress.percent)} %`
                : tr('Running', 'Идёт')
        }
    if (check.status === 'cancelled') return { color: 'gray', label: tr('Cancelled', 'Отменена') }
    if (check.status === 'failed')
        return { color: 'orange', label: tr('Check failed', 'Сбой проверки') }
    const known = check.success === null ? 0 : check.total - check.unknown
    if (check.success === null || known <= 0)
        return { color: 'gray', label: tr('No data', 'Нет данных') }
    if (check.success === 0) return { color: 'red', label: tr('Not reachable', 'Недоступна') }
    if (check.success === known) return { color: 'teal', label: tr('Reachable', 'Доступна') }
    return {
        color: 'yellow',
        label: tr(`Partly ${check.success} of ${known}`, `Частично ${check.success} из ${known}`)
    }
}

/** Пояснение итога одной строкой — для окна итога. */
export function verdictHint(check: TDpiCheck): string {
    const view = verdictView(check)
    if (view.color === 'teal')
        return tr(
            'The node opens at home providers in every checked region.',
            'Нода открывается у домашних провайдеров во всех проверенных регионах.'
        )
    if (view.color === 'red')
        return tr('No point could open the node.', 'Ни одна точка не смогла открыть ноду.')
    if (view.color === 'yellow')
        return tr('Some points could not open the node.', 'Часть точек не смогла открыть ноду.')
    if (check.status === 'pending')
        return tr(
            'The check is queued. A check that has not started can be cancelled — the money returns.',
            'Проверка в очереди. Не начатую проверку можно отменить — деньги вернутся.'
        )
    if (isRunning(check))
        return tr(
            'Waiting for the first answers of the points — the window refreshes by itself.',
            'Ждём первые ответы точек — окно обновляется само.'
        )
    return ''
}

/** Деньги в долларах: «0,007 $», «1,25 $». */
export function usd(value: null | number | undefined): string {
    if (value === null || value === undefined) return '—'
    const digits = value !== 0 && Math.abs(value) < 0.1 ? 3 : 2
    return `${value.toLocaleString(tr('en-US', 'ru-RU'), { minimumFractionDigits: digits, maximumFractionDigits: digits })} $`
}

/** Сколько IP-проверок по «оптимальному» набору хватит баланса. */
export function checksLeft(
    data: Pick<TDpiOverview, 'balance' | 'optimal' | 'prices'>
): null | number {
    const balance = Number(data.balance)
    if (!data.prices || !Number.isFinite(balance)) return null
    const one = data.optimal * data.prices.ipPop + data.prices.ipResource
    return one > 0 ? Math.floor(balance / one) : null
}

/** Цена одной IP-проверки на столько точек — для расписания (расписание только по IP). */
export const ipCheckPrice = (prices: TDpiOverview['prices'], pops: number) =>
    prices ? pops * prices.ipPop + prices.ipResource : null

export const SCHEDULE_STEPS = [15, 30, 60, 180, 360, 720, 1440, 10_080]

export function everyLabel(minutes: number): string {
    if (minutes < 60) return tr(`every ${minutes} min`, `раз в ${minutes} мин`)
    if (minutes === 60) return tr('every hour', 'раз в час')
    if (minutes < 1440) return tr(`every ${minutes / 60} h`, `раз в ${minutes / 60} ч`)
    if (minutes === 1440) return tr('once a day', 'раз в сутки')
    return tr('once a week', 'раз в неделю')
}

/** Сколько шла проверка: «2 мин», «35 с». */
export function duration(check: Pick<TDpiCheck, 'completedAt' | 'createdAt'>): null | string {
    if (!check.completedAt) return null
    const seconds = Math.round((Date.parse(check.completedAt) - Date.parse(check.createdAt)) / 1000)
    if (!Number.isFinite(seconds) || seconds < 0) return null
    return seconds < 90
        ? tr(`${seconds} s`, `${seconds} с`)
        : tr(`${Math.round(seconds / 60)} min`, `${Math.round(seconds / 60)} мин`)
}
