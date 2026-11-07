import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { duration, num, timeLabel } from '@widgets/wave-events/wave-events.texts'

import { useGetWaveIncident } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { TWaveNodeCheck } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { ROUTES } from '@shared/constants'

/**
 * Wave: «Восстановление» на странице события (как в nodeservice) — что ждём до закрытия, по шагам с отметками:
 * связь с панелью, порт из России, новый адрес, DNS, мосты, онлайн, нагрузка. Только у открытого события.
 */

export type TEventDetail = NonNullable<ReturnType<typeof useGetWaveIncident>['data']>

/** good — готово, wait — ждём, warn — нужно внимание, bad — плохо, info — сведения. */
export type TEventTone = 'bad' | 'good' | 'info' | 'wait' | 'warn'

export interface IEventRow {
    at?: string
    /** Снаружи панели (отчёт Check-Host) — в новой вкладке. */
    href?: string
    key: string
    label: string
    link?: { label: string; to: string }
    linkLabel?: string
    tone: TEventTone
    value: string
}

const counts = (main: TWaveNodeCheck['ports'][number] | undefined) =>
    main
        ? `${tr('Russia', 'Россия')} ${main.ruOk} ${tr('of', 'из')} ${main.ruTotal}, ${tr('other countries', 'другие страны')} ${main.foreignOk} ${tr('of', 'из')} ${main.foreignTotal}`
        : ''

/** Порт по проверке Check-Host: открывается ли, цифры, ссылка на отчёт. */
function portRow(check: null | TWaveNodeCheck | undefined, label: string): IEventRow {
    const main = check?.ports[0]
    const report = main?.link ?? undefined
    const base = { key: 'port', label, href: report, linkLabel: tr('Report', 'Отчёт') }
    if (!check || check.error || check.verdict === 'unknown')
        return {
            ...base,
            tone: 'info',
            value: check
                ? tr('Check-Host gave no full answer', 'Check-Host не дал полного ответа')
                : tr('not checked yet', 'ещё не проверяли')
        }
    switch (check.verdict) {
        case 'reachable':
            return {
                ...base,
                tone: 'good',
                value: `${tr('opens from everywhere', 'открывается отовсюду')} · ${counts(main)}`
            }
        case 'russia_partial':
            return {
                ...base,
                tone: 'warn',
                value: `${tr('opens not everywhere in Russia', 'из России открывается не везде')} · ${counts(main)}`
            }
        case 'russia_unreachable':
            return {
                ...base,
                tone: 'bad',
                value: `${tr('does not open from Russia', 'не открывается из России')} · ${counts(main)}`
            }
        default:
            return {
                ...base,
                tone: 'bad',
                value: `${tr('does not respond anywhere', 'не отвечает нигде')} · ${counts(main)}`
            }
    }
}

const sshAlive = (check: null | TWaveNodeCheck | undefined) => {
    const ssh = check?.ports[1]
    return ssh ? ssh.verdict !== 'port_unreachable' && ssh.verdict !== 'unknown' : null
}

function linkRow(data: TEventDetail): IEventRow {
    const node = data.node
    const since = Date.parse(data.incident.openedAt)
    return node?.isConnected
        ? {
              key: 'link',
              label: tr('Link with the panel', 'Связь с панелью'),
              tone: 'good',
              value: tr('online', 'на связи')
          }
        : {
              key: 'link',
              label: tr('Link with the panel', 'Связь с панелью'),
              tone: 'bad',
              value: `${tr('no link', 'нет связи')} · ${duration((Date.now() - since) / 1000)}`
          }
}

/** Онлайн: сколько сейчас и сколько ждём (половина от обычного — или от «до падения»). */
function onlineRow(data: TEventDetail): IEventRow {
    const d = data.incident.details
    const online = data.node?.online ?? null
    const need = data.need?.online ?? null
    const usual = data.need?.usual ?? null
    const label = tr('Online', 'Онлайн')
    if (!data.node?.isConnected)
        return {
            key: 'online',
            label,
            tone: 'info',
            value: `${tr('the node sends no data', 'нода не присылает данные')}${
                d.onlineBefore !== null && d.onlineBefore !== undefined
                    ? ` · ${tr('before the failure', 'до сбоя')} ${num(d.onlineBefore)}`
                    : ''
            }`
        }
    if (need === null)
        return { key: 'online', label, tone: 'info', value: online === null ? '—' : num(online) }
    const ok = online !== null && online >= need
    return {
        key: 'online',
        label,
        tone: ok ? 'good' : 'wait',
        value: `${online === null ? '—' : num(online)} · ${ok ? tr('not lower than', 'не ниже') : tr('waiting for not lower than', 'жду не ниже')} ${num(need)}${
            usual ? `, ${tr('usually about', 'обычно около')} ${num(usual)}` : ''
        }`
    }
}

/** Шаги «Восстановления» и строка снизу — когда событие закроется само. */
export function recoveryOf(data: TEventDetail): null | { footer: string; rows: IEventRow[] } {
    const { incident } = data
    if (incident.status !== 'open' || incident.kind === 'wave') return null
    const d = incident.details
    const timeline = incident.timeline
    const current = data.checks?.current ?? null
    const port = current?.ports[0]?.port ?? null
    const portLabel = (suffix = '') => `${tr('Port', 'Порт')}${port ? ` ${port}` : ''}${suffix}`

    switch (incident.kind) {
        case 'node_down': {
            const rows = [linkRow(data)]
            if (current || d.outside)
                rows.push(portRow(current, portLabel(` ${tr('from Russia', 'из России')}`)))
            rows.push(onlineRow(data))
            return {
                rows,
                footer: tr(
                    `The event closes by itself when the node answers the panel ${data.need?.downChecks ?? 3} checks in a row.`,
                    `Событие закроется само, когда нода ответит панели ${data.need?.downChecks ?? 3} проверки подряд.`
                )
            }
        }
        case 'node_blocked': {
            const rows: IEventRow[] = []
            const switched = [...timeline]
                .reverse()
                .find((step) => step.step === 'reserve_switched')
            const changed = [...timeline].reverse().find((step) => step.step === 'address_changed')
            if (switched || changed) {
                const to = String((switched ?? changed)?.data?.to ?? '')
                const at = (switched ?? changed)?.at
                rows.push({
                    key: 'address',
                    label: tr('New address', 'Новый адрес'),
                    tone: 'good',
                    value: `${to} · ${
                        switched
                            ? switched.data?.by === 'auto'
                                ? tr('changed by a scenario', 'изменён сценарием')
                                : tr('changed by hand', 'изменён вручную')
                            : tr('changed', 'изменён')
                    } ${at ? `${tr('at', 'в')} ${timeLabel(at, false)}` : ''}`.trim()
                })
            }
            rows.push(
                portRow(
                    current,
                    portLabel(
                        switched || changed
                            ? ` ${tr('on the new address', 'на новом адресе')}`
                            : ` ${tr('from Russia', 'из России')}`
                    )
                )
            )
            const dns = [...timeline].reverse().find((step) => step.step.startsWith('dns_'))
            if (dns)
                rows.push({
                    key: 'dns',
                    label: tr('DNS record', 'DNS-запись'),
                    tone: dns.step === 'dns_auto' || dns.step === 'dns_already' ? 'good' : 'warn',
                    value:
                        dns.step === 'dns_auto' || dns.step === 'dns_already'
                            ? tr('updated by itself', 'обновлена сама')
                            : dns.step === 'dns_old'
                              ? tr('leads to the old address', 'ведёт на старый адрес')
                              : tr('needs a look', 'нужно посмотреть'),
                    link: {
                        label: tr('Open the record', 'Открыть запись'),
                        to: `${ROUTES.DASHBOARD.INTEGRATIONS.DNS}${typeof dns.data?.record === 'string' ? `?record=${encodeURIComponent(dns.data.record)}` : ''}`
                    }
                })
            if (switched && Number(switched.data?.bs))
                rows.push({
                    key: 'bs',
                    label: tr('Bridges', 'Мосты'),
                    tone: 'good',
                    value: tr(
                        `${num(switched.data?.bs)} bridges moved`,
                        `мостов переехало: ${num(switched.data?.bs)}`
                    )
                })
            rows.push(linkRow(data), onlineRow(data))
            return {
                rows,
                footer: tr(
                    'The event closes by itself when all the steps are done.',
                    'Событие закроется само, когда все шаги будут выполнены.'
                )
            }
        }
        case 'server_down': {
            const rows = [portRow(current, portLabel())]
            const ssh = sshAlive(current)
            if (ssh !== null)
                rows.push({
                    key: 'ssh',
                    label: 'SSH (22)',
                    tone: ssh ? 'good' : 'bad',
                    value: ssh
                        ? tr('responds — the server is alive', 'отвечает — сервер жив')
                        : tr(
                              'does not respond either — the server looks off',
                              'тоже не отвечает — сервер, похоже, выключен'
                          )
                })
            rows.push(linkRow(data), onlineRow(data))
            return {
                rows,
                footer: tr(
                    'The event closes by itself when the port opens and the online comes back.',
                    'Событие закроется само, когда порт откроется и онлайн вернётся.'
                )
            }
        }
        case 'online_drop': {
            const rows = [portRow(current, portLabel())]
            const dpi = data.dpi
            if (dpi && dpi.mode === 'vpn')
                rows.push({
                    key: 'dpi',
                    label: tr('VPN by key', 'VPN по ключу'),
                    tone: ['pending', 'active', 'running'].includes(dpi.status)
                        ? 'wait'
                        : dpi.verdict.level === 'good'
                          ? 'good'
                          : dpi.verdict.level === 'bad'
                            ? 'bad'
                            : 'warn',
                    value: ['pending', 'active', 'running'].includes(dpi.status)
                        ? tr('the check is running', 'проверка идёт')
                        : dpi.verdict.text,
                    link: {
                        label: tr('Open the check', 'Открыть проверку'),
                        to: `${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?check=${encodeURIComponent(dpi.id)}`
                    }
                })
            rows.push(onlineRow(data))
            return {
                rows,
                footer: tr(
                    'The event closes by itself when the online comes back.',
                    'Событие закроется само, когда онлайн вернётся.'
                )
            }
        }
        case 'cpu_high':
        case 'mem_high':
        case 'channel_high': {
            const what =
                incident.kind === 'cpu_high'
                    ? tr('Load', 'Нагрузка')
                    : incident.kind === 'mem_high'
                      ? tr('Memory', 'Память')
                      : tr('Channel', 'Канал')
            const unit = incident.kind === 'cpu_high' ? ` ${tr('per core', 'на ядро')}` : ' %'
            const now =
                incident.kind === 'cpu_high'
                    ? (data.node?.load ?? null)
                    : incident.kind === 'mem_high'
                      ? (data.node?.memPercent ?? null)
                      : null
            const value = now ?? Number(d.value)
            const below = data.need?.below ?? null
            const ok = below !== null && Number.isFinite(value) && value < below
            return {
                rows: [
                    {
                        key: 'load',
                        label: what,
                        tone: ok ? 'good' : 'wait',
                        value: `${num(value, 2)}${unit}${below !== null ? ` · ${ok ? tr('below', 'ниже') : tr('waiting for below', 'жду ниже')} ${num(below, 2)}${unit}` : ''}`
                    }
                ],
                footer: tr(
                    `The event closes by itself when the value stays below the threshold for ${data.need?.minutes ?? 2} min.`,
                    `Событие закроется само, когда значение ${data.need?.minutes ?? 2} мин продержится ниже порога.`
                )
            }
        }
        default:
            return null
    }
}
