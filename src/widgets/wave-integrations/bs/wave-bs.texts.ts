import { plural, tr } from '@widgets/wave-billing/wave-billing.texts'

import { TBsRental, TBsRow, TBsRun, TBsWs } from '@shared/api/hooks/wave/wave-bs.hooks'

/** Wave: BS Checker — подписи, итоги и кредиты словами, общие для страницы и окон. */

/** «1 250 Cred» — кредиты BS Checker (1 Cred = 1 копейка). */
export const credits = (value: null | number | undefined) =>
    value === null || value === undefined
        ? '—'
        : `${value.toLocaleString(tr('en-US', 'ru-RU'))} Cred`

export const pointsCount = (n: number) =>
    plural(n, ['point', 'points'], ['точка', 'точки', 'точек'])

export const checksCount = (n: number) =>
    plural(n, ['check', 'checks'], ['проверка', 'проверки', 'проверок'])

/** Федеральные округа по порядку таблицы точек; Крым и Калининград — отдельно, как у сервиса. */
export const DISTRICTS: { code: string; label: () => string }[] = [
    { code: 'cfo', label: () => tr('Central', 'ЦФО') },
    { code: 'szfo', label: () => tr('North-West', 'СЗФО') },
    { code: 'yufo', label: () => tr('South', 'ЮФО') },
    { code: 'skfo', label: () => tr('North Caucasus', 'СКФО') },
    { code: 'pfo', label: () => tr('Volga', 'ПФО') },
    { code: 'urfo', label: () => tr('Ural', 'УФО') },
    { code: 'sfo', label: () => tr('Siberia', 'СФО') },
    { code: 'dfo', label: () => tr('Far East', 'ДФО') },
    { code: 'krym', label: () => tr('Crimea', 'Крым') },
    { code: 'kgd', label: () => tr('Kaliningrad', 'Калининград') }
]

const BY_NAME: Record<string, string> = {
    цфо: 'cfo',
    сзфо: 'szfo',
    юфо: 'yufo',
    скфо: 'skfo',
    пфо: 'pfo',
    уфо: 'urfo',
    сфо: 'sfo',
    дфо: 'dfo',
    крым: 'krym',
    калининград: 'kgd'
}

/** Код округа точки: из сервиса, иначе по названию. */
export const districtOf = (unit: { region: string; region_code: string }) =>
    unit.region_code || BY_NAME[unit.region.trim().toLowerCase()] || unit.region

/**
 * Открылась ли точка для VPN: решает TCP (пинг без TCP клиенту не поможет); TCP не проверяли — ICMP; SNI с выбранным
 * именем не прошёл — не открылась. null — замеров нет.
 */
export const rowOpen = (row: Pick<TBsRow, 'icmp' | 'sni' | 'tcp'>): boolean | null => {
    if (row.sni === false) return false
    if (row.tcp !== null) return row.tcp
    return row.icmp
}

/** Итог проверки: по точкам с белым списком, если они были, иначе по всем. */
export function runVerdict(run: Pick<TBsRun, 'rows' | 'status'>): {
    color: string
    known: number
    label: string
    open: number
    whitelist: boolean
} {
    if (run.status === 'running')
        return { color: 'cyan', label: tr('Running', 'Идёт'), known: 0, open: 0, whitelist: false }
    if (run.status === 'uncertain')
        return {
            color: 'orange',
            label: tr('Result pending', 'Результат уточняется'),
            known: 0,
            open: 0,
            whitelist: false
        }
    if (run.status === 'failed')
        return {
            color: 'gray',
            label: tr('Not done', 'Не выполнена'),
            known: 0,
            open: 0,
            whitelist: false
        }
    const count = (rows: TBsRow[]) => {
        const states = rows.map(rowOpen).filter((state): state is boolean => state !== null)
        return { known: states.length, open: states.filter(Boolean).length }
    }
    const whitelistRows = run.rows.filter((row) => row.dpi === 'on')
    const wl = count(whitelistRows)
    const base = wl.known ? wl : count(run.rows)
    if (!base.known)
        return {
            color: 'gray',
            label: tr('No data', 'Нет данных'),
            ...base,
            whitelist: wl.known > 0
        }
    const color = base.open === base.known ? 'teal' : base.open === 0 ? 'red' : 'yellow'
    return {
        color,
        label: wl.known
            ? tr(`Passes ${base.open} of ${base.known}`, `Пропускает ${base.open} из ${base.known}`)
            : tr(
                  `Opens ${base.open} of ${base.known}`,
                  `Открывается ${base.open} из ${base.known}`
              ),
        ...base,
        whitelist: wl.known > 0
    }
}

/** Состояние точки WebSocket словами и цветом; «активна», но настройки не готовы — «Не готова». */
export function wsStateView(point: Pick<TBsWs, 'ready' | 'state'>): {
    color: string
    label: string
} {
    if (point.state === 'active' && point.ready === false)
        return { color: 'yellow', label: tr('Not ready', 'Не готова') }
    const map: Record<string, { color: string; label: string }> = {
        active: { color: 'teal', label: tr('Works', 'Работает') },
        pending: { color: 'cyan', label: tr('Preparing', 'Готовится') },
        waiting: { color: 'gray', label: tr('Waiting to start', 'Ждёт запуска') },
        expired: { color: 'red', label: tr('Expired', 'Срок истёк') },
        admin: { color: 'orange', label: tr('Paused', 'Приостановлена') },
        maintenance: { color: 'orange', label: tr('Maintenance', 'Обслуживание') },
        gone: { color: 'gray', label: tr('Deleted', 'Удалена') },
        released: { color: 'gray', label: tr('Released', 'Освобождена') }
    }
    return map[point.state] ?? { color: 'gray', label: point.state }
}

/** Состояние сервера точки или выхода аренды: точка цвета и слово. */
export function exitStateView(state: null | string | undefined): { color: string; label: string } {
    switch (state) {
        case 'up':
            return { color: 'teal', label: tr('works', 'работает') }
        case 'degraded':
            return { color: 'yellow', label: tr('with interruptions', 'с перебоями') }
        case 'down':
            return { color: 'red', label: tr('does not answer', 'не отвечает') }
        case 'disabled':
            return { color: 'gray', label: tr('disabled', 'выключен') }
        case 'standby':
            return { color: 'gray', label: tr('on standby', 'в резерве') }
        case 'unknown':
            return { color: 'gray', label: tr('checking', 'проверяет') }
        default:
            return { color: 'gray', label: tr('no data', 'нет данных') }
    }
}

/** Состояние аренды: по статусу сервиса и здоровью выходов. */
export function rentalStateView(rental: Pick<TBsRental, 'health' | 'status'>): {
    color: string
    label: string
} {
    const map: Record<string, { color: string; label: string }> = {
        throttled: { color: 'yellow', label: tr('Speed limited', 'Скорость ограничена') },
        pending: { color: 'cyan', label: tr('Preparing', 'Готовится') },
        paused: { color: 'orange', label: tr('Paused', 'Приостановлена') },
        expired: { color: 'red', label: tr('Expired', 'Срок истёк') }
    }
    if (map[rental.status]) return map[rental.status]
    if (rental.health.up === false)
        return { color: 'red', label: tr('Exits do not answer', 'Выходы не отвечают') }
    if (rental.health.active === 'backup')
        return { color: 'yellow', label: tr('On the backup exit', 'На резервном выходе') }
    return { color: 'teal', label: tr('Active', 'Активна') }
}

/** «До 30 ноября» — срок точки. */
export const until = (iso: null | string | undefined) =>
    iso
        ? `${tr('until', 'до')} ${new Date(iso).toLocaleDateString(tr('en-US', 'ru-RU'), { day: 'numeric', month: 'long' })}`
        : null

/** Сколько дней осталось (для «скоро истекает»); null — срока нет. */
export const daysLeft = (iso: null | string | undefined, now = Date.now()) =>
    iso ? Math.ceil((Date.parse(iso) - now) / 86_400_000) : null

/**
 * Частный или служебный IP (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 100.64/10, fc00::/7, fe80::/10):
 * BS Checker до него не дотянется. Домены не трогаем — «10.example.com» обычное имя.
 */
export const privateAddress = (address: string) => {
    const value = address
        .trim()
        .replace(/^\[(.*)\]$/, '$1')
        .toLowerCase()
    if (value.includes(':')) return /^(::1?$|f[cd]|fe[89ab])/.test(value)
    const parts = value.split('.')
    if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return false
    const [a, b] = parts.map(Number)
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
    )
}
