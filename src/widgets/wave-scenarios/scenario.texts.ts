import { plural, tr } from '@widgets/wave-billing/wave-billing.texts'
import { num, verdictLabel } from '@widgets/wave-events/wave-events.texts'
import { IconType } from 'react-icons'
import {
    TbArrowsExchange,
    TbEyeOff,
    TbGauge,
    TbKey,
    TbPencil,
    TbPlugConnectedX,
    TbPlugX,
    TbRadar,
    TbShieldX,
    TbTrendingDown
} from 'react-icons/tb'

import {
    TWaveScenarioName,
    TWaveScenarioRun,
    TWaveScenarioRunStep,
    TWaveScenarioStep,
    TWaveScenarioTrigger
} from '@shared/api/hooks/wave/wave-scenarios.hooks'
import { ROUTES } from '@shared/constants'

/**
 * Wave: тексты сценариев — строки таблицы, шаги, пояснения, слова для каждого шага попытки (журнал, страница
 * события, «Что происходило»). Фразы с числами — целиком на языке панели, поэтому tr(англ., рус.).
 */

export const triggerMeta = (): {
    hint: string
    Icon: IconType
    title: string
    value: TWaveScenarioTrigger
}[] => [
    {
        value: 'node_down',
        title: tr('Node is not responding', 'Нода не на связи'),
        hint: tr('The panel lost the link with the node', 'Панель потеряла связь с нодой'),
        Icon: TbPlugConnectedX
    },
    {
        value: 'node_blocked',
        title: tr('Looks like a block', 'Похоже на блокировку'),
        hint: tr(
            'Does not open from Russia, opens from other countries',
            'Из России не открывается, из других стран — открывается'
        ),
        Icon: TbShieldX
    },
    {
        value: 'server_down',
        title: tr('Port is not responding', 'Порт не отвечает'),
        hint: tr(
            'The node port does not respond from any country',
            'Порт ноды не отвечает ни из одной страны'
        ),
        Icon: TbPlugX
    },
    {
        value: 'online_drop',
        title: tr('Online dropped', 'Онлайн упал'),
        hint: tr('Much fewer users on the node', 'Пользователей на ноде резко стало меньше'),
        Icon: TbTrendingDown
    },
    {
        value: 'overload',
        title: tr('Overload', 'Перегрузка'),
        hint: tr(
            'Processor, memory or channel above the threshold',
            'Процессор, память или канал выше порога'
        ),
        Icon: TbGauge
    }
]

export const triggerTitle = (trigger: TWaveScenarioTrigger) =>
    triggerMeta().find((item) => item.value === trigger)?.title ?? trigger

export const stepMeta = (): {
    color: string
    hint: string
    Icon: IconType
    short: string
    title: string
    value: TWaveScenarioStep
}[] => [
    {
        value: 'dpi',
        title: tr('Check the VPN by key', 'Проверить VPN по ключу'),
        short: tr('By key', 'По ключу'),
        hint: tr(
            'Paid, via DPI Checker, the result in 2–5 minutes. You can wait for the result: the VPN works — the rest is not done.',
            'Платно, через DPI Checker, итог через 2–5 минут. Можно дождаться итога: VPN работает — остальное не делать.'
        ),
        Icon: TbKey,
        color: 'grape'
    },
    {
        value: 'reserve',
        title: tr('Switch to a reserve IP', 'Перейти на резервный IP'),
        short: tr('Reserve IP', 'Резервный IP'),
        hint: tr(
            'The first reserve address that opens from everywhere, in the order of the list. Together with DNS and bridges.',
            'Первый резервный адрес, который открывается отовсюду, — по порядку списка. Вместе с DNS и мостами.'
        ),
        Icon: TbArrowsExchange,
        color: 'blue'
    },
    {
        value: 'disable',
        title: tr('Disable the node hosts', 'Отключить хосты ноды'),
        short: tr('Disable hosts', 'Отключить хосты'),
        hint: tr(
            'The server leaves the subscription while the node does not work.',
            'Сервер пропадает из подписки, пока нода не работает.'
        ),
        Icon: TbEyeOff,
        color: 'red'
    },
    {
        value: 'rename',
        title: tr('Change the host name', 'Изменить имя хоста'),
        short: tr('Host name', 'Имя хоста'),
        hint: tr(
            'A mark at the start or at the end of the server name — or a new name altogether. Users see it in the app.',
            'Пометка в начале или в конце названия сервера — или новое название целиком. Пользователи видят его в приложении.'
        ),
        Icon: TbPencil,
        color: 'yellow'
    }
]

export const stepTitle = (step: TWaveScenarioStep) =>
    stepMeta().find((item) => item.value === step)?.title ?? step

/** Check-Host в таблице — не шаг: Wave запускает его сам, по его итогу и открываются события о доступности. */
export const checkHostAbout = () => ({
    title: 'Check-Host',
    hint: tr(
        'A free check of the node port from Russia and other countries. No need to turn it on — Wave runs it itself:',
        'Бесплатная проверка порта ноды из России и других стран. Включать не нужно — Wave запускает её сам:'
    ),
    when: [
        tr('when the node stopped responding;', 'когда нода пропала со связи;'),
        tr('when the online dropped;', 'когда упал онлайн;'),
        tr(
            'every 5 minutes while a block event is open;',
            'каждые 5 минут, пока открыто событие о блокировке;'
        ),
        tr('once a day on schedule.', 'раз в сутки по плану.')
    ],
    guard: tr(
        'The guard at «Node is not responding»: if the port opens from Russia — do not touch the hosts. It means only the link between the panel and the node is lost, users connect.',
        'Защита у «Нода не на связи»: если порт открывается из России — хосты не трогать. Значит, пропала только связь панели с нодой, а пользователи подключаются.'
    ),
    Icon: TbRadar,
    color: 'cyan'
})

/** Что делает Check-Host в строке: защита — у «Нода не на связи», у остальных он уже был; у перегрузки — не нужен. */
export const CHECK_CELL: Record<TWaveScenarioTrigger, 'done' | 'guard' | 'none'> = {
    node_down: 'guard',
    node_blocked: 'done',
    server_down: 'done',
    online_drop: 'done',
    overload: 'none'
}

export const checkDoneHint = (trigger: TWaveScenarioTrigger) =>
    ({
        node_blocked: tr(
            'The event itself opened by the Check-Host result: does not open from Russia, opens from other countries.',
            'Событие и открылось по итогу Check-Host: из России не открывается, из других стран — открывается.'
        ),
        server_down: tr(
            'The event itself opened by the Check-Host result: the port does not respond from any country. SSH is checked too — whether the server is alive.',
            'Событие и открылось по итогу Check-Host: порт не отвечает ни из одной страны. Заодно проверен SSH — жив ли сам сервер.'
        ),
        online_drop: tr(
            'Check-Host checked the port when the online dropped: it opens. If it did not open from Russia, it would be «Looks like a block».',
            'Check-Host проверил порт при падении онлайна: он открывается. Если бы из России не открывался — было бы «Похоже на блокировку».'
        ),
        node_down: '',
        overload: ''
    })[trigger]

export const guardHint = () =>
    tr(
        'The port opens from Russia — do not touch the hosts: only the link between the panel and the node is lost, users connect.',
        'Порт открывается из России — хосты не трогать: пропала только связь панели с нодой, пользователи подключаются.'
    )

export const holdOptions = () =>
    ['0', '1', '2', '5', '10', '15'].map((value) => ({
        value,
        label: value === '0' ? tr('at once', 'сразу') : `${value} ${tr('min', 'мин')}`
    }))

export const modeText = (mode: TWaveScenarioName['mode']) =>
    ({
        prepend: tr('a mark at the start', 'пометка в начале'),
        append: tr('a mark at the end', 'пометка в конце'),
        replace: tr('a new name altogether', 'новое имя целиком')
    })[mode]

const FLAG = /^(\p{Regional_Indicator}{2}|\p{Extended_Pictographic})\s*/u

/**
 * Новое имя хоста (как на сервере): текст в начало (после флага), в конец или вместо всего имени — тогда флаг
 * остаётся, если не выключить. Пометка уже стоит — имя то же.
 */
export function renamed(name: string, rename: TWaveScenarioName): string {
    const mark = rename.text.trim()
    if (!mark) return name
    const flag = FLAG.exec(name)
    let next: string
    if (rename.mode === 'replace')
        next = flag && rename.keepFlag && !FLAG.test(mark) ? `${flag[1]} ${mark}` : mark
    else if (rename.mode === 'append') next = name.endsWith(mark) ? name : `${name} ${mark}`
    else {
        const rest = flag ? name.slice(flag[0].length) : name
        next = rest.startsWith(mark)
            ? name
            : flag
              ? `${flag[1]} ${mark} ${rest}`
              : `${mark} ${rest}`
    }
    return Array.from(next).slice(0, 100).join('')
}

/** Флаг страны по коду («TR» → 🇹🇷); неизвестный код — пусто. */
export const flagEmoji = (code: null | string | undefined) =>
    code && /^[a-z]{2}$/i.test(code) && code.toUpperCase() !== 'XX'
        ? String.fromCodePoint(
              ...[...code.toUpperCase()].map((char) => 0x1f1a5 + char.charCodeAt(0))
          )
        : ''

/** Первая буква строчная, остальное как есть: «Проверить VPN» → «проверить VPN». */
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** «у 1 хоста», «у 2 хостов», «из 5 хостов». */
const hosts = (n: number) => plural(n, ['host', 'hosts'], ['хоста', 'хостов', 'хостов'])

const time = (iso: unknown) =>
    typeof iso === 'string'
        ? new Date(iso).toLocaleString(tr('en-GB', 'ru-RU'), {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
          })
        : '—'

const counts = (d: Record<string, unknown>) =>
    d.ruTotal !== null && d.ruTotal !== undefined
        ? `${tr('Russia', 'Россия')} ${num(d.ruOk)} ${tr('of', 'из')} ${num(d.ruTotal)} · ${tr('other countries', 'другие страны')} ${num(d.foreignOk)} ${tr('of', 'из')} ${num(d.foreignTotal)}`
        : undefined

const sshAlive = (d: Record<string, unknown>) =>
    typeof d.ssh === 'string' && d.ssh !== 'port_unreachable' && d.ssh !== 'unknown'

const dpiLink = (check: unknown) =>
    typeof check === 'string' && check
        ? {
              label: tr('Open the check', 'Открыть проверку'),
              to: `${ROUTES.DASHBOARD.INTEGRATIONS.DPI}?check=${encodeURIComponent(check)}`
          }
        : undefined

export interface IRunStepText {
    detail?: string
    /** Снаружи панели (отчёт Check-Host) — в новой вкладке. */
    href?: string
    /** Подпись шага: «Check-Host», «По ключу», «Резервный IP»… */
    label: string
    link?: { label: string; to: string }
    /** Суть со строчной буквы — после подписи или «Сценарий: ». */
    text: string
}

/** Шаг попытки словами — одинаково в журнале, на странице события и в «Что происходило». */
export function runStepText(
    step: Pick<TWaveScenarioRunStep, 'code' | 'data' | 'step'>
): IRunStepText {
    const d = (step.data ?? {}) as Record<string, unknown>
    const label =
        step.step === 'check'
            ? 'Check-Host'
            : step.step === 'restore'
              ? tr('Restore', 'Возврат')
              : (stepMeta().find((item) => item.value === step.step)?.short ?? step.step)
    const report = typeof d.link === 'string' && d.link ? d.link : undefined
    const shared =
        typeof d.shared === 'string' && d.shared
            ? tr(
                  `«${d.shared}» — shared with other nodes, not touched`,
                  `«${d.shared}» — общие с другими нодами, не тронуты`
              )
            : undefined
    const base = { label }
    switch (`${step.step}:${step.code}`) {
        case 'check:guard_open':
            return {
                ...base,
                text: tr(
                    'the port opens from Russia — the hosts are not touched',
                    'порт из России открывается — хосты не трогаем'
                ),
                detail: [counts(d), tr('users connect', 'пользователи подключаются')]
                    .filter(Boolean)
                    .join(' · '),
                href: report
            }
        case 'check:guard_closed':
            return {
                ...base,
                text: `${lowerFirst(verdictLabel(d.verdict))} — ${tr('the guard does not hold, doing the steps', 'защита не держит, делаем шаги')}`,
                detail: counts(d),
                href: report
            }
        case 'check:guard_failed':
            return {
                ...base,
                text: tr(
                    'gave no result — the guard is not checked',
                    'не дал итога — защита не проверена'
                ),
                detail: tr('The steps go as without the guard.', 'Шаги идут как без защиты.')
            }
        case 'check:outside':
        case 'check:opened':
            return {
                ...base,
                text: lowerFirst(verdictLabel(d.verdict)),
                detail: [
                    counts(d),
                    sshAlive(d)
                        ? tr('SSH responds — the server is alive', 'SSH отвечает — сервер жив')
                        : null
                ]
                    .filter(Boolean)
                    .join(' · '),
                href: report
            }
        case 'check:closed':
            return {
                ...base,
                label: tr('Event', 'Событие'),
                text: tr('is over — did not go further', 'закончилось — дальше не пошли')
            }
        case 'check:error':
            return { ...base, label: tr('Failure', 'Сбой'), text: String(d.why ?? '—') }
        case 'dpi:not_connected':
            return {
                ...base,
                text: tr(
                    'DPI Checker is not connected — the check did not start',
                    'DPI Checker не подключён — проверка не запущена'
                ),
                link: { label: tr('Connect', 'Подключить'), to: ROUTES.DASHBOARD.INTEGRATIONS.DPI }
            }
        case 'dpi:no_key_user':
            return {
                ...base,
                text: tr(
                    'the user for keys is not set — the key comes from their subscription',
                    'не указан пользователь для ключей — ключ берётся из его подписки'
                ),
                link: { label: tr('Set it', 'Указать'), to: ROUTES.DASHBOARD.INTEGRATIONS.DPI }
            }
        case 'dpi:reused':
            return {
                ...base,
                text: tr(
                    `took a fresh check by key (${time(d.at)})`,
                    `взяли свежую проверку по ключу (${time(d.at)})`
                ),
                link: dpiLink(d.check)
            }
        case 'dpi:too_soon':
            return {
                ...base,
                text: tr(
                    `not more often than once in ${num(d.hours)} h — the last one ${time(d.at)}`,
                    `не чаще раза в ${num(d.hours)} ч — последняя ${time(d.at)}`
                )
            }
        case 'dpi:not_started':
            return {
                ...base,
                text: tr('the check did not start', 'проверка не запущена'),
                detail: typeof d.why === 'string' ? d.why : undefined
            }
        case 'dpi:limit':
            return {
                ...base,
                text: tr(
                    `the daily limit is ${num(d.limit, 2)} $ — already spent ${num(d.spent, 3)} $, the check costs ${num(d.cost, 3)} $`,
                    `дневной лимит ${num(d.limit, 2)} $ — уже потрачено ${num(d.spent, 3)} $, проверка стоит ${num(d.cost, 3)} $`
                )
            }
        case 'dpi:no_money':
            return {
                ...base,
                text: tr(
                    `not enough on the DPI Checker balance: ${num(d.cost, 3)} $ needed`,
                    `на балансе DPI Checker не хватает: нужно ${num(d.cost, 3)} $`
                )
            }
        case 'dpi:started':
            return {
                ...base,
                text: tr(
                    `the check started · ${num(d.pops)} points · ${num(d.cost, 3)} $`,
                    `проверка запущена · ${num(d.pops)} точек · ${num(d.cost, 3)} $`
                ),
                link: dpiLink(d.check)
            }
        case 'dpi:works':
            return {
                ...base,
                text: tr(
                    `the VPN opens at all ${num(d.known)} points — not going further`,
                    `VPN открывается во всех ${num(d.known)} точках — дальше не идём`
                ),
                link: dpiLink(d.check)
            }
        case 'dpi:blocked':
            return {
                ...base,
                text: tr(
                    `the VPN does not open at any of ${num(d.known)} points`,
                    `VPN не открывается ни в одной из ${num(d.known)} точек`
                ),
                link: dpiLink(d.check)
            }
        case 'dpi:partial':
            return {
                ...base,
                text: tr(
                    `the VPN opens at ${num(d.success)} of ${num(d.known)} points`,
                    `VPN открывается в ${num(d.success)} из ${num(d.known)} точек`
                ),
                link: dpiLink(d.check)
            }
        case 'dpi:none':
            return {
                ...base,
                text: tr('no result — doing the rest', 'итога нет — делаем остальное'),
                link: dpiLink(d.check)
            }
        case 'dpi:no_result':
            return {
                ...base,
                text: tr(
                    'the result did not come in 10 minutes — doing the rest',
                    'итог не пришёл за 10 минут — делаем остальное'
                ),
                link: dpiLink(d.check)
            }
        case 'reserve:domain':
            return {
                ...base,
                text: tr(
                    'the node address is a domain — its IP is changed in DNS',
                    'адрес ноды — домен, его IP меняют в DNS'
                )
            }
        case 'reserve:no_reserves':
            return { ...base, text: tr('the node has no reserve IPs', 'у ноды нет резервных IP') }
        case 'reserve:too_soon':
            return {
                ...base,
                text: tr(
                    `not more often than once in ${num(d.hours)} h — the last switch ${time(d.at)}`,
                    `не чаще раза в ${num(d.hours)} ч — последнее переключение ${time(d.at)}`
                )
            }
        case 'reserve:not_needed':
            return {
                ...base,
                text: tr(
                    'the address opens again — no need to switch',
                    'адрес снова открывается — переключать не нужно'
                )
            }
        case 'reserve:switched':
            return {
                ...base,
                text: `${d.from} → ${d.to}`,
                detail: [
                    d.hosts !== null && d.hosts !== undefined
                        ? `${tr('hosts', 'хосты')}: ${num(d.hosts)}`
                        : null,
                    Number(d.dns) ? `DNS: ${num(d.dns)}` : null,
                    Number(d.bs) ? `${tr('bridges', 'мосты')}: ${num(d.bs)}` : null,
                    d.server === 'same'
                        ? tr('the same server', 'тот же сервер')
                        : d.server === 'unknown'
                          ? tr('server not confirmed', 'сервер не подтверждён')
                          : null
                ]
                    .filter(Boolean)
                    .join(' · ')
            }
        case 'reserve:retry':
            return {
                ...base,
                text: tr(
                    `Check-Host did not check the reserve IPs — again in 10 min (${num(d.try)} of ${num(d.of)})`,
                    `Check-Host не проверил резервные IP — повтор через 10 мин (${num(d.try)} из ${num(d.of)})`
                )
            }
        case 'reserve:none_reachable':
            return {
                ...base,
                text: tr(
                    `no reserve IP opens from everywhere — checked ${num(d.tried)}`,
                    `ни один резервный IP не открывается отовсюду — проверено ${num(d.tried)}`
                )
            }
        case 'reserve:other_server':
            return {
                ...base,
                text: tr(
                    `the responding reserve IPs lead to a different server — not switched (checked ${num(d.tried)})`,
                    `отвечающие резервные IP ведут на другой сервер — не переключили (проверено ${num(d.tried)})`
                )
            }
        case 'reserve:not_switched':
        case 'reserve:failed':
            return {
                ...base,
                text: tr('not switched', 'не переключили'),
                detail: typeof d.why === 'string' ? d.why : undefined
            }
        case 'disable:done':
            return {
                ...base,
                text: Number(d.changed)
                    ? tr(
                          `disabled ${num(d.changed)} of ${num(d.total)} — the server left the subscription`,
                          `отключены ${num(d.changed)} из ${num(d.total)} — сервер пропал из подписки`
                      )
                    : tr('all hosts were already disabled', 'все хосты уже были отключены'),
                detail: shared
            }
        case 'rename:done':
            return {
                ...base,
                text: Number(d.changed)
                    ? tr(
                          `changed for ${hosts(Number(d.changed))} of ${num(d.total)}`,
                          `изменено у ${hosts(Number(d.changed))} из ${num(d.total)}`
                      )
                    : tr('the mark is already there', 'пометка уже стоит'),
                detail: [d.from && d.to ? `«${d.from}» → «${d.to}»` : null, shared]
                    .filter(Boolean)
                    .join(' · ')
            }
        case 'disable:partial':
        case 'rename:partial':
            return {
                ...base,
                text: tr(
                    `done for ${num(d.changed)} of ${num(d.total)}, failed — ${num(d.failed)}`,
                    `вышло у ${num(d.changed)} из ${num(d.total)}, не вышло — ${num(d.failed)}`
                ),
                detail: shared
            }
        case 'disable:failed':
        case 'rename:failed':
            return {
                ...base,
                text: tr(
                    `failed for all ${hosts(Number(d.failed))}`,
                    `не вышло ни у одного из ${hosts(Number(d.failed))}`
                )
            }
        case 'disable:no_hosts':
        case 'rename:no_hosts':
            return {
                ...base,
                text: tr('the node has no hosts of its own', 'своих хостов у ноды нет'),
                detail: shared
            }
        case 'disable:brake':
            return {
                ...base,
                text: tr(
                    `not disabled: the hosts are already disabled at ${num(d.nodes)} nodes — maybe the trouble is with the panel`,
                    `не отключены: хосты уже отключены у ${num(d.nodes)} нод — вдруг беда у самой панели`
                )
            }
        case 'disable:wave':
        case 'rename:wave':
            return {
                ...base,
                text: tr(
                    'not touched: the node is in a wave — most likely the provider fails',
                    'не трогаем: нода в волне — скорее всего, сбой у провайдера'
                )
            }
        case 'disable:guard':
        case 'rename:guard':
            return {
                ...base,
                text: tr(
                    'skipped: users connect (the guard worked)',
                    'пропущено: пользователи подключаются (сработала защита)'
                )
            }
        case 'disable:after_switch':
        case 'rename:after_switch':
            return {
                ...base,
                text: tr(
                    'not needed: the node is on the new address',
                    'не нужно: нода на новом адресе'
                )
            }
        case 'disable:off':
        case 'rename:off':
            return {
                ...base,
                text: tr(
                    'not touched: restored by hand until the end of the event',
                    'не трогаем: вернули вручную до конца события'
                )
            }
        case 'restore:done':
        case 'restore:manual': {
            const parts = [
                Number(d.enabled)
                    ? tr(`hosts enabled: ${num(d.enabled)}`, `хосты включены: ${num(d.enabled)}`)
                    : null,
                Number(d.renamed)
                    ? tr(`names back: ${num(d.renamed)}`, `имена прежние: ${num(d.renamed)}`)
                    : null
            ].filter(Boolean)
            return {
                ...base,
                text: `${step.code === 'manual' ? tr(`restored by ${d.by}`, `вернул ${d.by}`) : tr('restored everything', 'вернул как было')}${parts.length ? `: ${parts.join(', ')}` : ''}`,
                detail: [
                    typeof d.manual === 'string' && d.manual
                        ? tr(
                              `edited by hand — not touched: «${d.manual}»`,
                              `правили вручную — не трогали: «${d.manual}»`
                          )
                        : null,
                    Number(d.held)
                        ? tr(
                              `${num(d.held)} more are held by another event of the node`,
                              `${num(d.held)} держит ещё одно событие ноды — вернётся, когда закончится и оно`
                          )
                        : null,
                    Number(d.failed)
                        ? tr(
                              `failed to restore ${num(d.failed)} — the panel will try again`,
                              `не вышло вернуть ${num(d.failed)} — панель повторит`
                          )
                        : null
                ]
                    .filter(Boolean)
                    .join(' · ')
            }
        }
        case 'restore:off':
            return {
                ...base,
                text: tr(
                    'automatic restore is off — the hosts stay as they are',
                    'возврат выключен — хосты остаются как есть'
                ),
                detail: tr(
                    '«Restore now» is on the event page.',
                    '«Вернуть сейчас» — на странице события.'
                )
            }
        default:
            return { ...base, text: step.code }
    }
}

/** Итог попытки — метка в журнале. */
export const outcomeView = (run: Pick<TWaveScenarioRun, 'outcome' | 'stage' | 'status'>) => {
    if (run.status === 'waiting' && run.stage === 'guard')
        return { color: 'gray', label: tr('waiting', 'ждёт') }
    if (run.status !== 'done') return { color: 'cyan', label: tr('in progress', 'идёт') }
    return (
        {
            ok: { color: 'teal', label: tr('all done', 'всё вышло') },
            partial: { color: 'yellow', label: tr('partly', 'вышло частично') },
            failed: { color: 'red', label: tr('did not work', 'не вышло') },
            skipped: { color: 'gray', label: tr('false alarm', 'ложная тревога') }
        }[run.outcome ?? 'skipped'] ?? { color: 'gray', label: '—' }
    )
}

export const toneColor = (tone: TWaveScenarioRunStep['tone']) =>
    ({ ok: 'teal', warn: 'yellow', bad: 'red', info: 'gray', wait: 'cyan' })[tone]
