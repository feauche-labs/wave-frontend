import { tr } from '@widgets/wave-billing/wave-billing.texts'

import { TWaveReserveCheck } from '@shared/api/hooks/wave/wave-node-reserve.hooks'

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
