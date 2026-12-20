import { tr } from '@widgets/wave-billing/wave-billing.texts'

import { TWaveReserveCheck, TWaveServerCheck } from '@shared/api/hooks/wave/wave-node-reserve.hooks'

/** «сегодня в 14:20», «вчера в 09:07», «2 нояб. в 10:00». */
export function whenLabel(iso: string, now = Date.now()): string {
    const date = new Date(iso)
    const time = date.toLocaleTimeString(tr('en-GB', 'ru-RU'), {
        hour: '2-digit',
        minute: '2-digit'
    })
    const dayStart = (value: Date) =>
        new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
    const days = Math.round((dayStart(new Date(now)) - dayStart(date)) / 86_400_000)
    if (days <= 0) return tr(`today at ${time}`, `сегодня в ${time}`)
    if (days === 1) return tr(`yesterday at ${time}`, `вчера в ${time}`)
    const day = date.toLocaleDateString(tr('en-GB', 'ru-RU'), { day: 'numeric', month: 'short' })
    return tr(`${day} at ${time}`, `${day} в ${time}`)
}

/** Ответ сервера словами. */
export function reserveError(error: unknown): string {
    const code = error instanceof Error ? error.message : ''
    const texts: Record<string, string> = {
        not_ip: tr('This is not an IP address.', 'Это не IP-адрес.'),
        not_public: tr(
            'This is a local address — only public ones can be reserves.',
            'Это локальный адрес — резервным может быть только публичный.'
        ),
        is_primary: tr(
            'This is already the working address of the node.',
            'Это и есть рабочий адрес ноды.'
        ),
        duplicate: tr('This address is already in the list.', 'Этот адрес уже в списке.'),
        too_many: tr('No more than 10 reserve addresses.', 'Не больше 10 резервных адресов.'),
        list_changed: tr(
            'The list has changed — the window shows the current one.',
            'Список успел измениться — в окне уже свежий.'
        ),
        switch_in_progress: tr('The node is already being switched.', 'Ноду уже переключают.'),
        address_is_domain: tr(
            'The node address is a domain — switch it in DNS.',
            'Адрес ноды — домен, переключают его в DNS.'
        ),
        not_reserve: tr(
            'This address is not in the reserve list.',
            'Этого адреса нет в резервных.'
        ),
        not_checked: tr(
            'Check the address first: switching only to an address that opened within the last day.',
            'Сначала проверьте адрес: переключить можно только на тот, что открывался при проверке за последние сутки.'
        ),
        no_reserves: tr(
            'Add at least one reserve address first.',
            'Сначала добавьте хотя бы один резервный адрес.'
        ),
        check_not_public: tr(
            'An address of an internal network — it cannot be checked from the internet.',
            'Адрес внутренней сети — из интернета его не проверить.'
        ),
        check_limit: tr(
            'Check-Host asks to wait — check again in a couple of minutes.',
            'Check-Host просит подождать — проверьте ещё раз через пару минут.'
        ),
        check_failed: tr(
            'Check-Host gave no result — try again in a couple of minutes.',
            'Check-Host не дал итога — попробуйте ещё раз через пару минут.'
        ),
        other_server: tr(
            'Right before switching, the check showed that this address leads to a different server. Open the switch again — it will offer «Switch anyway».',
            'Прямо перед переключением проверка показала, что адрес ведёт на другой сервер. Откройте переключение ещё раз — там будет «Всё равно переключить».'
        )
    }
    return texts[code] ?? (code || tr('Something went wrong.', 'Что-то пошло не так.'))
}

/** Состояние адреса: цвет, слово и строка подробностей. */
export function checkState(check: null | TWaveReserveCheck): {
    color: string
    label: string
    text: string
} {
    if (!check) return { color: 'gray', label: tr('Not checked', 'Не проверен'), text: '' }
    const counts = tr(
        `from Russia ${check.ruOk} of ${check.ruTotal}, from other countries ${check.foreignOk} of ${check.foreignTotal}`,
        `из России ${check.ruOk} из ${check.ruTotal}, из других стран ${check.foreignOk} из ${check.foreignTotal}`
    )
    switch (check.verdict) {
        case 'reachable':
            return { color: 'teal', label: tr('Responds', 'Отвечает'), text: counts }
        case 'russia_partial':
            return {
                color: 'yellow',
                label: tr('Partly', 'Частично'),
                text: tr('Not from every point in Russia', 'Отвечает не из всех точек России')
            }
        case 'russia_unreachable':
            return {
                color: 'red',
                label: tr('Blocked in Russia', 'Не отвечает из России'),
                text: tr(
                    'Responds abroad only — the address seems to be blocked too',
                    'Отвечает только из других стран — похоже, адрес тоже заблокирован'
                )
            }
        case 'port_unreachable':
            return {
                color: 'red',
                label: tr('No response', 'Не отвечает'),
                text: tr(
                    'No response from anywhere — the port is closed or the address is not on this server',
                    'Не отвечает ниоткуда — порт закрыт или адрес не на этом сервере'
                )
            }
        default:
            if (check.error === 'not_public') {
                return {
                    color: 'gray',
                    label: tr('Local address', 'Локальный адрес'),
                    text: tr(
                        'An internal network address — it cannot be checked from the internet',
                        'Адрес внутренней сети — из интернета его не проверить'
                    )
                }
            }
            if (check.error === 'limit_exceeded') {
                return {
                    color: 'yellow',
                    label: tr('Try later', 'Позже'),
                    text: tr(
                        'Check-Host asks to wait: too many checks in a row — check again in a couple of minutes',
                        'Check-Host просит подождать: слишком много проверок подряд — повторите через пару минут'
                    )
                }
            }
            return {
                color: 'yellow',
                label: tr('No answer', 'Нет ответа'),
                text: tr(
                    'Check-Host gave no answer — check again',
                    'Check-Host не дал ответа — проверьте ещё раз'
                )
            }
    }
}

/**
 * Тот же ли сервер на резервном адресе: цвет, слово и пояснение. Панель спрашивает ноду её каналом управления по этому
 * адресу и по рабочему и сравнивает сертификат ноды и время запуска сервера.
 */
export function serverState(server: null | TWaveServerCheck): {
    color: string
    label: string
    text: string
} {
    if (!server)
        return {
            color: 'dimmed',
            label: tr('Server not checked', 'Сервер не проверялся'),
            text: tr(
                'Press «Check»: the panel will make sure this address leads to the same server.',
                'Нажмите «Проверить»: панель убедится, что адрес ведёт на этот же сервер.'
            )
        }
    switch (server.verdict) {
        case 'same':
            return {
                color: 'teal.4',
                label: tr('The same server', 'Тот же сервер'),
                text:
                    server.reason === 'baseline'
                        ? tr(
                              'The working address did not answer the panel — the node was matched with how it looked at the previous check.',
                              'Рабочий адрес не ответил панели — ноду сверили с тем, какой она была при прошлой проверке.'
                          )
                        : tr(
                              'The panel asked the node via this address and via the working one — it is the same server.',
                              'Панель спросила ноду по этому адресу и по рабочему — это один и тот же сервер.'
                          )
            }
        case 'other':
            return {
                color: 'red.4',
                label: tr('A different server', 'Другой сервер'),
                text:
                    server.reason === 'foreign_tls'
                        ? tr(
                              'Something else answers on this address: the server did not accept the panel key — it is not this node.',
                              'На этом адресе отвечает не ваша нода: сервер не принял ключ панели.'
                          )
                        : server.reason === 'same_key_other_server'
                          ? tr(
                                'The node key is the same, but it is another server — the key seems to be copied to two servers.',
                                'Ключ ноды тот же, но это другой сервер — похоже, ключ скопирован на два сервера.'
                            )
                          : server.otherNode
                            ? tr(
                                  `This address leads to the node «${server.otherNode}», not to this one.`,
                                  `Этот адрес ведёт на ноду «${server.otherNode}», а не на эту.`
                              )
                            : tr(
                                  'This address leads to another node of this panel.',
                                  'Этот адрес ведёт на другую ноду этой панели.'
                              )
            }
        case 'not_here':
            return {
                color: 'red.4',
                label: tr('Not this server', 'Не этот сервер'),
                text: tr(
                    'Via the working address the node answers the panel, via this one it does not. The address seems to belong to another server, or the node port is closed on it.',
                    'По рабочему адресу нода отвечает панели, а по этому — нет. Похоже, адрес принадлежит другому серверу или порт ноды на нём закрыт.'
                )
            }
        default:
            return {
                color: 'yellow.4',
                label: tr('Server not confirmed', 'Сервер не подтверждён'),
                text:
                    server.reason === 'rebooted'
                        ? tr(
                              'The node key matches, but the server seems to have restarted since the previous check — it cannot be confirmed.',
                              'Ключ ноды совпадает, но сервер, похоже, перезагружался после прошлой проверки — подтвердить нельзя.'
                          )
                        : server.reason === 'no_baseline'
                          ? tr(
                                'The working address did not answer the panel, and there is nothing to compare with yet.',
                                'Рабочий адрес не ответил панели, а сравнить пока не с чем.'
                            )
                          : tr(
                                'The panel could not reach the node either via this address or via the working one.',
                                'Панель не достучалась до ноды ни по этому адресу, ни по рабочему.'
                            )
            }
    }
}

/** Ручное переключение на такой адрес — только кнопкой «Всё равно переключить». */
export const needsForce = (server: null | TWaveServerCheck) =>
    !!server && (server.verdict === 'other' || server.verdict === 'not_here')
