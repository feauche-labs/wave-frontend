import { runStepText as scenarioStepText } from '@widgets/wave-scenarios/scenario.texts'
import i18n from 'i18next'

import {
    TWaveIncident,
    TWaveIncidentKind,
    TWaveIncidentStep
} from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'

/**
 * Wave: тексты событий нод — названия, шаги «Что происходило», длительности. Фразы с числами
 * собираются целиком на языке панели (в словарь wave-ru.json такие не положить).
 */

const ru = () => (i18n.resolvedLanguage ?? i18n.language ?? 'ru').startsWith('ru')
const tr = (en: string, russian: string) => (ru() ? russian : en)

export const num = (value: unknown, digits = 0): string => {
    const n = Number(value)
    if (value === null || value === undefined || !Number.isFinite(n)) return '—'
    return n.toLocaleString(ru() ? 'ru-RU' : 'en-US', { maximumFractionDigits: digits })
}

/** «1 нода», «2 ноды», «5 нод». */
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

/** Сколько длилось: «меньше минуты», «1 мин 30 с», «12 мин», «2 ч 5 мин», «3 дн 4 ч». */
export function duration(seconds: number): string {
    const sec = Math.max(0, Math.floor(seconds))
    const [m, s, h, d] = ru() ? ['мин', 'с', 'ч', 'дн'] : ['min', 's', 'h', 'd']
    if (sec < 60) return tr('less than a minute', 'меньше минуты')
    const min = Math.floor(sec / 60)
    if (min < 10) return sec % 60 ? `${min} ${m} ${sec % 60} ${s}` : `${min} ${m}`
    if (min < 60) return `${min} ${m}`
    const hours = Math.floor(min / 60)
    if (hours < 48) return min % 60 ? `${hours} ${h} ${min % 60} ${m}` : `${hours} ${h}`
    return `${Math.floor(hours / 24)} ${d} ${hours % 24} ${h}`
}

export function incidentDuration(incident: TWaveIncident): string {
    const end = incident.resolvedAt ? Date.parse(incident.resolvedAt) : Date.now()
    return duration((end - Date.parse(incident.openedAt)) / 1000)
}

export const kindTitle = (kind: TWaveIncidentKind): string =>
    ({
        node_down: tr('Node is not responding', 'Нода не на связи'),
        node_blocked: tr('Looks like a block', 'Похоже на блокировку'),
        server_down: tr('Port is not responding', 'Порт не отвечает'),
        cpu_high: tr('High load', 'Высокая нагрузка'),
        mem_high: tr('Memory is full', 'Память заполнена'),
        channel_high: tr('Channel overloaded', 'Канал перегружен'),
        online_drop: tr('Online dropped', 'Онлайн упал'),
        wave: tr('Wave', 'Волна')
    })[kind]

/** Короткая суть события — вторая строка в ленте. */
export interface IWavePaymentHint {
    itemId: string
    kind: 'rent' | 'server'
    overdue: boolean
    paidUntil: string
    providerName: null | string
    title: string
}

/** «Окно оплаты» у события «Нода не на связи»: оплата сервера или аренды просрочена или подходит к сроку. */
export function paymentHint(incident: TWaveIncident): IWavePaymentHint | null {
    const p = incident.details.payment as IWavePaymentHint | undefined
    return p && typeof p.paidUntil === 'string' && typeof p.itemId === 'string' ? p : null
}

/** Текст подсказки про оплату — дата срока, без «через час». */
export function paymentHintText(p: IWavePaymentHint): { text: string; title: string } {
    const when = new Date(p.paidUntil).toLocaleString(ru() ? 'ru-RU' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit'
    })
    const what =
        p.kind === 'rent' ? tr('Rent', 'Оплата аренды') : tr('Server payment', 'Оплата сервера')
    const where = `«${p.title}»${p.providerName ? ` · ${p.providerName}` : ''}`
    return p.overdue
        ? {
              title: `${what} ${tr('is overdue since', 'просрочена с')} ${when}`,
              text: `${tr('Check whether this is the reason the node is down.', 'Проверьте, не в этом ли причина сбоя.')} ${where}`
          }
        : {
              title: `${tr('Payment due', 'Срок оплаты')}: ${when}`,
              text: `${tr('Check the payment: the provider may cut off a bit earlier than written.', 'Проверьте оплату: у провайдера деньги могут кончиться чуть раньше записанного.')} ${where}`
          }
}

/** Первая буква строчная, остальное как есть: «Не открывается из России» → «не открывается из России». */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Итог проверки снаружи словами. */
export const verdictLabel = (verdict: unknown): string =>
    ({
        reachable: tr('Opens from everywhere', 'Открывается отовсюду'),
        russia_partial: tr('Partly unreachable from Russia', 'Из России открывается не везде'),
        russia_unreachable: tr('Unreachable from Russia', 'Не открывается из России'),
        port_unreachable: tr('Port is not responding anywhere', 'Порт не отвечает нигде')
    })[String(verdict)] ?? tr('No full result', 'Нет полного результата')

interface ICheckBriefPort {
    foreignOk: number
    foreignTotal: number
    link: null | string
    port: number
    ruOk: number
    ruTotal: number
}

/** «Порт 443 — Россия 0 из 3 · другие страны 3 из 3». */
export function portCounts(port: Partial<ICheckBriefPort> | null | undefined): string {
    if (!port || port.port === undefined) return ''
    return `${tr('Port', 'Порт')} ${port.port} — ${tr('Russia', 'Россия')} ${num(port.ruOk)} ${tr('of', 'из')} ${num(port.ruTotal)} · ${tr('other countries', 'другие страны')} ${num(port.foreignOk)} ${tr('of', 'из')} ${num(port.foreignTotal)}`
}

/** Главный порт проверки из details.check / details.outside / details.checkBack события. */
export const checkMainPort = (brief: unknown): ICheckBriefPort | null => {
    const ports = (brief as { ports?: ICheckBriefPort[] } | null | undefined)?.ports
    return Array.isArray(ports) && ports[0] ? ports[0] : null
}

export function incidentSummary(incident: TWaveIncident & { members?: TWaveIncident[] }): string {
    const d = incident.details
    switch (incident.kind) {
        case 'node_blocked':
        case 'server_down': {
            const check = d.check as { verdict?: string } | undefined
            const main = checkMainPort(check)
            return [verdictLabel(check?.verdict), main ? portCounts(main).split(' — ')[1] : null]
                .filter(Boolean)
                .join(' · ')
        }
        case 'node_down': {
            const base = d.reason
                ? String(d.reason)
                : tr('No answer from the node', 'Нода не отвечает')
            const payment = paymentHint(incident)
            return payment
                ? `${base} · ${payment.overdue ? tr('payment overdue', 'оплата просрочена') : tr('payment due soon', 'срок оплаты близко')}`
                : base
        }
        case 'cpu_high':
            return `${tr('Load', 'Нагрузка')} ${num(d.value, 2)} ${tr('per core', 'на ядро')} · ${tr('threshold', 'порог')} ${num(d.threshold, 1)}`
        case 'mem_high':
            return `${tr('Used', 'Занято')} ${num(d.value)} % · ${tr('threshold', 'порог')} ${num(d.threshold)} %`
        case 'channel_high':
            return `${num((Number(d.value) / 100) * Number(d.limitMbps))} ${tr('of', 'из')} ${num(d.limitMbps)} ${tr('Mbit/s', 'Мбит/с')} · ${num(d.value)} %`
        case 'online_drop':
            return `${num(d.baseline)} → ${num(d.low)} · ${tr('usually', 'обычно')} ${num(d.baseline)}`
        case 'wave': {
            const members = incident.members ?? []
            const down = members.filter((member) => member.status === 'open').length
            return incident.status === 'open'
                ? tr(
                      `Not responding: ${plural(down, ['node', 'nodes'], ['нода', 'ноды', 'нод'])} of the group`,
                      `Не на связи ${plural(down, ['node', 'nodes'], ['нода', 'ноды', 'нод'])} группы`
                  )
                : tr(
                      `${plural(members.length, ['node', 'nodes'], ['нода', 'ноды', 'нод'])} were affected`,
                      `Затронуто ${plural(members.length, ['node', 'nodes'], ['нода', 'ноды', 'нод'])}`
                  )
        }
        default:
            return ''
    }
}

/** Чем кончилось — метка в ленте и на странице события. */
export function statusLabel(incident: TWaveIncident): {
    color: string
    label: string
} {
    if (incident.status === 'open') return { color: 'red', label: tr('Active', 'Активно') }
    const by = incident.resolvedBy ?? ''
    if (by === 'auto') return { color: 'teal', label: tr('Went away by itself', 'Прошло само') }
    if (by.startsWith('manual:'))
        return { color: 'gray', label: tr('Closed manually', 'Закрыто вручную') }
    const other: Record<string, string> = {
        disabled: tr('Node disabled', 'Нода отключена'),
        deleted: tr('Node deleted', 'Нода удалена'),
        maintenance: tr('Maintenance', 'Обслуживание'),
        node_down: tr('Node stopped responding', 'Нода перестала отвечать'),
        check_disabled: tr('Check turned off', 'Проверка выключена')
    }
    return { color: 'gray', label: other[by] ?? tr('Finished', 'Завершено') }
}

/** Ссылка из события на запись (или на страницу) DNS. */
const dnsLink = (record: unknown) => ({
    label: record ? tr('Open the record', 'Открыть запись') : tr('Open DNS', 'Открыть DNS'),
    to: `${ROUTES.DASHBOARD.INTEGRATIONS.DNS}${typeof record === 'string' && record ? `?record=${encodeURIComponent(record)}` : ''}`
})

/** Ссылка из события на итог проверки (или на страницу) DPI Checker. */
const dpiLink = (check: unknown) => ({
    label: check
        ? tr('Open the check', 'Открыть проверку')
        : tr('Open DPI Checker', 'Открыть DPI Checker'),
    to: `${ROUTES.DASHBOARD.INTEGRATIONS.DPI}${typeof check === 'string' && check ? `?check=${encodeURIComponent(check)}` : ''}`
})

/** Ссылка из события на итог проверки BS Checker. */
const bsLink = (run: unknown) => ({
    label: tr('Open the check', 'Открыть проверку'),
    to: `${ROUTES.DASHBOARD.INTEGRATIONS.BS}${typeof run === 'string' && run ? `?run=${encodeURIComponent(run)}` : ''}`
})

/** Шаг «Что происходило»: заголовок и строка подробностей. */
export function stepText(
    step: TWaveIncidentStep,
    kind: TWaveIncidentKind
): { detail?: string; link?: { label: string; to: string }; title: string } {
    const d = step.data ?? {}
    const unit =
        kind === 'cpu_high'
            ? ` ${tr('per core', 'на ядро')}`
            : kind === 'mem_high' || kind === 'channel_high'
              ? ' %'
              : ''
    const what =
        kind === 'cpu_high'
            ? tr('Load', 'Нагрузка')
            : kind === 'mem_high'
              ? tr('Memory', 'Память')
              : tr('Channel', 'Канал')

    switch (step.step) {
        case 'stopped':
            return {
                title: tr('Node stopped responding', 'Нода перестала отвечать'),
                detail: d.reason ? `${tr('Reason', 'Причина')}: ${d.reason}` : undefined
            }
        case 'confirmed':
            return {
                title: tr(
                    `Confirmed: ${plural(Number(d.checks), ['check', 'checks'], ['проверка', 'проверки', 'проверок'])} in a row without an answer`,
                    `Подтверждено: ${plural(Number(d.checks), ['check', 'checks'], ['проверка', 'проверки', 'проверок'])} подряд без ответа`
                ),
                detail: tr('The event was opened', 'Открыто событие')
            }
        case 'recovered':
            return {
                title: tr('Node is back online', 'Нода снова на связи'),
                detail: [
                    `${tr('Was down', 'Не было связи')}: ${duration(Number(d.downForSec))}`,
                    d.online !== null && d.online !== undefined
                        ? `${tr('online', 'онлайн')} ${num(d.online)}`
                        : null
                ]
                    .filter(Boolean)
                    .join(' · ')
            }
        case 'over':
            return {
                title: tr(`${what} above the threshold`, `${what} выше порога`),
                detail: `${num(d.value, 2)}${unit} · ${tr('threshold', 'порог')} ${num(d.threshold, 2)}${unit}`
            }
        case 'over_confirmed':
            return {
                title: tr(
                    `Lasts longer than ${num(d.minutes)} min — event opened`,
                    `Держится дольше ${num(d.minutes)} мин — открыто событие`
                )
            }
        case 'normal':
            return {
                title: tr('Back to normal', 'Вернулось в норму'),
                detail: `${tr('Now', 'Сейчас')} ${num(d.value, 2)}${unit} · ${tr('peak', 'пик')} ${num(d.peak, 2)}${unit}`
            }
        case 'drop':
            return {
                title: tr('Online dropped', 'Онлайн упал'),
                detail: `${num(d.baseline)} → ${num(d.now)} (−${num(d.percent)} %)`
            }
        case 'online_back':
            return {
                title: tr('Online is back', 'Онлайн вернулся'),
                detail: `${tr('Now', 'Сейчас')} ${num(d.now)} · ${tr('was', 'было')} ${num(d.low)} · ${tr('usually', 'обычно')} ${num(d.baseline)}`
            }
        case 'joined_wave':
            return { title: tr(`Joined the wave «${d.group}»`, `Вошла в волну «${d.group}»`) }
        case 'wave_start':
            return {
                title: tr('The wave started', 'Началась волна'),
                detail: tr(
                    `${plural(Number(d.nodes), ['node', 'nodes'], ['нода', 'ноды', 'нод'])} stopped responding within ${num(d.minutes)} min`,
                    `За ${num(d.minutes)} мин не на связи ${plural(Number(d.nodes), ['node', 'nodes'], ['нода', 'ноды', 'нод'])}`
                )
            }
        case 'wave_join':
            return { title: tr(`${d.node} is not responding too`, `${d.node} тоже не на связи`) }
        case 'wave_node_back':
            return { title: tr(`${d.node} is back online`, `${d.node} снова на связи`) }
        case 'wave_node_closed':
            return { title: tr(`${d.node} — closed manually`, `${d.node} — закрыто вручную`) }
        case 'wave_end':
            return {
                title: tr(
                    'All nodes are back — the wave is over',
                    'Все ноды снова на связи — волна закончилась'
                )
            }
        case 'outside_check': {
            const partial = d.verdict === 'russia_partial' && Number(d.confirmed) === 1
            return {
                title: `${tr('Outside check', 'Проверка снаружи')}: ${lowerFirst(verdictLabel(d.verdict))}${
                    partial
                        ? ` · ${tr('confirmed by a repeat check', 'подтверждено повтором')}`
                        : ''
                }`,
                detail: portCounts(d as Partial<ICheckBriefPort>) || undefined
            }
        }
        case 'address_changed':
            return {
                title: tr('The node address was changed', 'Адрес ноды изменён'),
                detail: `${d.from} → ${d.to} · ${tr('checking the new address', 'проверяем новый адрес')}`
            }
        case 'port_back_online_low':
            return {
                title: tr(
                    'The port opens again — waiting for the online to come back',
                    'Порт снова открывается — ждём, когда вернётся онлайн'
                ),
                detail: `${tr('Online', 'Онлайн')} ${num(d.online)} · ${tr('needed', 'нужно')} ${num(d.need)}`
            }
        case 'reach_back':
            return {
                title: tr('The node is reachable again', 'Нода снова доступна'),
                detail: [
                    portCounts(d as Partial<ICheckBriefPort>),
                    d.online !== null && d.online !== undefined
                        ? `${tr('online', 'онлайн')} ${num(d.online)}`
                        : null
                ]
                    .filter(Boolean)
                    .join(' · ')
            }
        case 'reserve_switched':
            return {
                title: tr('Switched to a reserve IP', 'Переключена на резервный IP'),
                detail: `${d.from} → ${d.to} · ${
                    d.by === 'auto'
                        ? tr('by a scenario', 'сценарием')
                        : `${tr('manually', 'вручную')}${d.user ? ` · ${d.user}` : ''}`
                }${d.dns ? ` · DNS: ${num(d.dns)}` : ''}${d.bs ? ` · ${tr('bridges', 'мосты')}: ${num(d.bs)}` : ''}${
                    d.server === 'unknown'
                        ? ` · ${tr('server not confirmed', 'сервер не подтверждён')}`
                        : d.server === 'other' || d.server === 'not_here'
                          ? ` · ${tr('the check showed a different server', 'проверка показала другой сервер')}`
                          : ''
                }`
            }
        case 'reserve_failed':
            return {
                title: tr(
                    'Reserve IPs do not respond — not switched',
                    'Резервные IP не отвечают — не переключено'
                ),
                detail:
                    d.reason && d.reason !== 'none_reachable'
                        ? `${tr('Remnawave did not change the address', 'Ремна не сменила адрес')}: ${d.reason}`
                        : `${tr('Checked addresses', 'Проверено адресов')}: ${num(d.tried)}`
            }
        case 'dns_auto':
            return {
                title: tr(
                    `DNS record ${d.domain} updated automatically`,
                    `DNS-запись ${d.domain} обновлена сама`
                ),
                detail: `${d.from} → ${d.to}`
            }
        case 'dns_auto_failed':
            return {
                title: tr(
                    `Could not update DNS record ${d.domain}`,
                    `Не удалось обновить DNS-запись ${d.domain}`
                ),
                detail: `${d.why ?? ''} ${tr('The panel will try again in a minute.', 'Панель повторит через минуту.')}`.trim(),
                link: dnsLink(d.record)
            }
        case 'dns_old':
            return {
                title: tr(
                    `DNS record ${d.domain} leads to the old address`,
                    `DNS-запись ${d.domain} ведёт на старый адрес`
                ),
                detail: tr(
                    `Automatic replacement is off for it. Replace ${d.from} with ${d.to} by hand or turn automatic replacement on.`,
                    `Автозамена для неё не включена. Замените ${d.from} на ${d.to} вручную или включите автозамену.`
                ),
                link: dnsLink(d.record)
            }
        case 'dns_other':
            return {
                title: tr(
                    `DNS record ${d.domain} leads to another address: ${d.content}`,
                    `DNS-запись ${d.domain} ведёт на другой адрес: ${d.content}`
                ),
                detail: tr(
                    'This is neither the old nor the new node address — check whether the record is needed.',
                    'Это не прежний и не новый адрес ноды — проверьте, нужна ли запись.'
                ),
                link: dnsLink(d.record)
            }
        case 'dns_custom':
            return {
                title: tr(
                    `DNS record ${d.domain} keeps its own address`,
                    `DNS-запись ${d.domain} оставлена со своим адресом`
                ),
                detail: tr(
                    `The node address is now ${d.address}, and the record leads to ${d.content} — it was set by hand.`,
                    `Адрес ноды теперь ${d.address}, а запись ведёт на ${d.content} — его поставили вручную.`
                ),
                link: dnsLink(d.record)
            }
        case 'dns_already':
            return {
                title: tr(
                    `DNS record ${d.domain} already leads to the new address`,
                    `DNS-запись ${d.domain} уже ведёт на новый адрес`
                )
            }
        case 'dns_none':
            return {
                title: tr(
                    'The connected DNS accounts have no records of this node',
                    'В подключённых DNS-аккаунтах нет записей этой ноды'
                )
            }
        case 'dns_read_failed':
            return {
                title: tr('Could not read the DNS records', 'Не удалось прочитать DNS-записи'),
                detail: `${d.why ?? ''} ${tr('The panel will try again in a minute.', 'Панель повторит через минуту.')}`.trim(),
                link: dnsLink(null)
            }
        case 'dns_manual':
            return {
                title: tr(
                    `DNS record ${d.domain} changed manually`,
                    `DNS-запись ${d.domain} изменена вручную`
                ),
                detail: `${d.from} → ${d.to}`
            }
        case 'dns_own':
            return {
                title: tr(
                    `DNS record ${d.domain}: own address set`,
                    `DNS-запись ${d.domain}: поставлен свой адрес`
                ),
                detail: tr(
                    `${d.from} → ${d.to} · instead of the address of node ${d.node}`,
                    `${d.from} → ${d.to} · вместо адреса ноды ${d.node}`
                )
            }
        case 'dpi_started':
            return {
                title: tr('DPI Checker check started', 'Запущена проверка DPI Checker'),
                detail: [
                    d.mode === 'vpn' ? tr('by VLESS key', 'по ключу VLESS') : tr('by IP', 'по IP'),
                    Number(d.pops) > 0
                        ? `${tr('points', 'точек')}: ${num(d.pops)}`
                        : tr('optimal points', 'оптимальные точки'),
                    d.cost !== null && d.cost !== undefined ? `${num(d.cost, 3)} $` : null
                ]
                    .filter(Boolean)
                    .join(' · '),
                link: dpiLink(d.check)
            }
        case 'dpi_result':
            return {
                title: `${tr('DPI Checker result', 'Итог DPI Checker')}: ${d.verdict ?? '—'}`,
                detail: [
                    d.mode === 'vpn' ? tr('by VLESS key', 'по ключу VLESS') : tr('by IP', 'по IP'),
                    d.source === 'schedule'
                        ? tr('on schedule', 'по расписанию')
                        : d.source === 'scenario'
                          ? tr('started by a scenario', 'запустил сценарий')
                          : tr('from the panel', 'из панели')
                ].join(' · '),
                link: dpiLink(d.check)
            }
        case 'bs_result':
            return {
                title: `${tr('BS Checker result', 'Итог BS Checker')}: ${d.verdict ?? '—'}`,
                detail: tr(
                    'Mobile operators, whitelist check',
                    'Мобильные операторы, проверка белых списков'
                ),
                link: bsLink(d.run)
            }
        case 'reserve_retry':
            return {
                title: tr(
                    'Check-Host did not answer — reserve IPs not checked',
                    'Check-Host не ответил — резервные IP не проверены'
                ),
                detail: tr(
                    'The panel will try again in 10 minutes',
                    'Панель попробует ещё раз через 10 минут'
                )
            }
        case 'scenario': {
            // Шаг сценария — теми же словами, что в журнале попыток.
            const text = scenarioStepText({
                step: String(d.s ?? 'check') as Parameters<typeof scenarioStepText>[0]['step'],
                code: String(d.code ?? ''),
                data: d
            })
            return {
                title: `${tr('Scenario', 'Сценарий')} · ${text.label}: ${text.text}`,
                detail: text.detail || undefined,
                link: text.link
            }
        }
        case 'closed_manual':
            return { title: tr('Closed manually', 'Закрыто вручную'), detail: step.by }
        case 'closed_disabled':
            return {
                title: tr(
                    'Node disabled in the panel — event closed',
                    'Нода отключена в панели — событие закрыто'
                )
            }
        case 'closed_deleted':
            return { title: tr('Node deleted — event closed', 'Нода удалена — событие закрыто') }
        case 'closed_maintenance':
            return {
                title: tr(
                    'Node went into maintenance — event closed',
                    'Нода ушла на обслуживание — событие закрыто'
                )
            }
        case 'closed_node_down':
            return {
                title: tr(
                    'Node stopped responding — event closed',
                    'Нода перестала отвечать — событие закрыто'
                ),
                detail: tr('Now the panel watches the connection', 'Дальше следим за связью')
            }
        case 'closed_check_disabled':
            return {
                title: tr(
                    'Check turned off in settings — event closed',
                    'Проверка выключена в настройках — событие закрыто'
                )
            }
        case 'closed_monitoring_off':
            return {
                title: tr(
                    'Monitoring turned off — event closed',
                    'Мониторинг выключен — событие закрыто'
                )
            }
        default:
            return { title: step.step }
    }
}

export const groupTitle = (incident: TWaveIncident): string =>
    `${tr('Wave', 'Волна')} · ${incident.groupName ?? '—'}`

/** Время в ленте: сегодня — «17:12», раньше — «28.10, 17:12». */
export function timeLabel(iso: string, withDate: boolean): string {
    return new Date(iso).toLocaleString(ru() ? 'ru-RU' : 'en-GB', {
        ...(withDate ? { day: '2-digit', month: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit'
    })
}

/** Группа ленты по дню: «Сегодня», «Вчера», «28 октября». */
export function dayLabel(iso: string): string {
    const date = new Date(iso)
    const today = new Date()
    const start = (value: Date) =>
        new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
    const diff = Math.round((start(today) - start(date)) / 86_400_000)
    if (diff === 0) return tr('Today', 'Сегодня')
    if (diff === 1) return tr('Yesterday', 'Вчера')
    return date.toLocaleDateString(ru() ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long' })
}

export const texts = { tr }
