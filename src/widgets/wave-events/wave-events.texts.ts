import i18n from 'i18next'

import {
    TWaveIncident,
    TWaveIncidentKind,
    TWaveIncidentStep
} from '@shared/api/hooks/wave/wave-incidents.hooks'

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

export function incidentSummary(incident: TWaveIncident & { members?: TWaveIncident[] }): string {
    const d = incident.details
    switch (incident.kind) {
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

/** Шаг «Что происходило»: заголовок и строка подробностей. */
export function stepText(
    step: TWaveIncidentStep,
    kind: TWaveIncidentKind
): { detail?: string; title: string } {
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
