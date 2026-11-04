import { tr } from '@widgets/wave-billing/wave-billing.texts'

import { TWaveDnsChange, TWaveDnsRecord } from '@shared/api/hooks/wave/wave-integrations.hooks'

/** Wave: DNS-записи — состояния, подписи и правила, общие для страницы и окон. */

/**
 * match — ведёт на адрес ноды; diff — у ноды другой адрес; custom — связана с нодой, но адрес поставлен вручную
 * (это не расхождение); linked — связана, но это не IP (CNAME и т. п.); free — без ноды.
 */
export type TDnsState = 'custom' | 'diff' | 'free' | 'linked' | 'match'

export type TDnsFilter = 'all' | 'diff' | 'free' | 'linked'

export const isAddressRecord = (record: Pick<TWaveDnsRecord, 'type'>) =>
    record.type === 'A' || record.type === 'AAAA'

/** IPv6 в одном написании — «2001:DB8::1» и «2001:db8:0:0::1» один адрес. */
export function normalizeIp(value: string): string {
    const v = value.trim()
    if (!v.includes(':')) return v
    try {
        return new URL(`http://[${v}]`).hostname.slice(1, -1)
    } catch {
        return v.toLowerCase()
    }
}

export function recordState(record: TWaveDnsRecord): TDnsState {
    if (!record.nodes.length) return 'free'
    if (record.custom) return 'custom'
    const content = normalizeIp(record.content)
    if (record.nodes.some((node) => normalizeIp(node.address) === content)) return 'match'
    return isAddressRecord(record) ? 'diff' : 'linked'
}

/** Сначала расхождения, потом связанные, в конце — без ноды. */
export const STATE_ORDER: Record<TDnsState, number> = {
    diff: 0,
    match: 1,
    custom: 1,
    linked: 2,
    free: 3
}

export function stateView(state: TDnsState): { color: string; label: string; hint: string } {
    switch (state) {
        case 'match':
            return {
                color: 'teal',
                label: tr('Node address', 'Адрес ноды'),
                hint: tr('The record leads to the node address.', 'Запись ведёт на адрес ноды.')
            }
        case 'diff':
            return {
                color: 'orange',
                label: tr('Differs', 'Отличается'),
                hint: tr(
                    'The node has another address now — the record leads to the old one.',
                    'У ноды теперь другой адрес — запись ведёт на старый.'
                )
            }
        case 'custom':
            return {
                color: 'violet',
                label: tr('Own address', 'Свой адрес'),
                hint: tr(
                    'The address is set manually — automatic replacement does not touch it.',
                    'Адрес поставлен вручную — автозамена его не трогает.'
                )
            }
        case 'linked':
            return {
                color: 'blue',
                label: tr('Linked', 'Связана'),
                hint: tr(
                    'Linked to a node, but this is not an IP record (CNAME and the like).',
                    'Связана с нодой, но это не IP-запись (CNAME и т. п.).'
                )
            }
        default:
            return {
                color: 'gray',
                label: tr('No node', 'Без ноды'),
                hint: tr(
                    'The record is not linked to any node.',
                    'Запись не связана ни с одной нодой.'
                )
            }
    }
}

export const filterLabel = (filter: TDnsFilter) =>
    ({
        all: tr('All', 'Все'),
        linked: tr('With nodes', 'С нодами'),
        diff: tr('Differ', 'Отличаются'),
        free: tr('No node', 'Без ноды')
    })[filter]

export function matchesFilter(record: TWaveDnsRecord, filter: TDnsFilter): boolean {
    const state = recordState(record)
    if (filter === 'linked') return state !== 'free'
    if (filter === 'diff') return state === 'diff'
    if (filter === 'free') return state === 'free'
    return true
}

export function matchesSearch(record: TWaveDnsRecord, query: string): boolean {
    const needle = query.trim().toLowerCase()
    if (!needle) return true
    return [
        record.name,
        record.content,
        record.type,
        ...record.nodes.map((node) => node.name)
    ].some((value) => value.toLowerCase().includes(needle))
}

/** У Cloudflare TTL 1 — «авто» (5 минут). */
export const ttlText = (record: Pick<TWaveDnsRecord, 'provider' | 'ttl'>) =>
    record.provider === 'cloudflare' && record.ttl === 1
        ? tr('TTL auto', 'TTL авто')
        : `TTL ${record.ttl}`

export function ttlHint(record: Pick<TWaveDnsRecord, 'provider' | 'ttl'>): string {
    const seconds = record.provider === 'cloudflare' && record.ttl === 1 ? 300 : record.ttl
    return seconds <= 60
        ? tr('The new address works almost at once.', 'Новый адрес заработает почти сразу.')
        : tr(
              `Some people may see the old address for up to ${Math.ceil(seconds / 60)} min (${ttlText(record)}).`,
              `Старый адрес могут видеть ещё до ${Math.ceil(seconds / 60)} мин (${ttlText(record)}).`
          )
}

export const providerName = (provider: string) =>
    provider === 'cloudflare' ? 'Cloudflare' : provider === 'regru' ? 'REG.RU' : provider

/** Откуда замена и чем кончилась — пилюлей в истории. */
export function changeView(change: TWaveDnsChange): { color: string; label: string } {
    if (change.status === 'error') return { color: 'red', label: tr('Failed', 'Не вышло') }
    if (change.status === 'partial') return { color: 'orange', label: tr('Partly', 'Частично') }
    if (change.source === 'auto') return { color: 'teal', label: tr('Automatically', 'Автозамена') }
    if (change.source === 'switch')
        return { color: 'cyan', label: tr('Reserve IP switch', 'Переключение на резервный IP') }
    return change.custom
        ? { color: 'violet', label: tr('Own address', 'Свой адрес') }
        : { color: 'blue', label: tr('Manually', 'Вручную') }
}

/** Адрес подходит типу записи: IPv4 для A, IPv6 для AAAA. */
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/
export function fitsRecord(type: string, value: string): boolean {
    const v = value.trim()
    if (type === 'A') return IPV4.test(v)
    if (type !== 'AAAA' || !v.includes(':')) return false
    try {
        new URL(`http://[${v}]`)
        return true
    } catch {
        return false
    }
}
