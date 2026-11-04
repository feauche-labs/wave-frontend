import { Badge, Box, Group, Stack, Text, ThemeIcon } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { IconType } from 'react-icons'
import {
    TbCircleCheck,
    TbHelpCircle,
    TbPlugConnectedX,
    TbWorldOff,
    TbWorldQuestion
} from 'react-icons/tb'

import { TWaveCheckPoint, TWaveNodeCheck } from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

/** Wave: части окна проверки адреса — итог словами и что делать, точка Check-Host, подписи времени и источника. */

export interface IVerdictView {
    color: string
    hint: string
    Icon: IconType
    title: string
}

export function verdictView(
    check: Pick<TWaveNodeCheck, 'confirmed' | 'error' | 'ports' | 'verdict'>
): IVerdictView {
    const ssh = check.ports[1]
    // Проверка не состоялась — объясняем почему, а не «нет итога».
    if (check.error === 'not_public')
        return {
            color: 'gray',
            Icon: TbHelpCircle,
            title: tr('An internal address', 'Внутренний адрес'),
            hint: tr(
                'An address of an internal network — it cannot be checked from the internet.',
                'Адрес внутренней сети — из интернета его не проверить.'
            )
        }
    if (check.error === 'limit_exceeded')
        return {
            color: 'yellow',
            Icon: TbHelpCircle,
            title: tr('Check-Host asks to wait', 'Check-Host просит подождать'),
            hint: tr(
                'Too many checks in a row — check again in a couple of minutes.',
                'Слишком много проверок подряд — проверьте ещё раз через пару минут.'
            )
        }
    switch (check.verdict) {
        case 'reachable':
            return {
                color: 'teal',
                Icon: TbCircleCheck,
                title: tr('Opens from everywhere', 'Открывается отовсюду'),
                hint: tr(
                    'The port opens both from Russia and from other countries.',
                    'Порт открывается и из России, и из других стран.'
                )
            }
        case 'russia_unreachable':
            return {
                color: 'red',
                Icon: TbWorldOff,
                title: tr('Does not open from Russia', 'Не открывается из России'),
                hint: tr(
                    'Opens from other countries — looks like a block. Switch the node to a reserve IP.',
                    'Из других стран открывается — похоже на блокировку. Переведите ноду на резервный IP.'
                )
            }
        case 'russia_partial':
            return {
                color: 'yellow',
                Icon: TbWorldQuestion,
                title: tr('Opens not everywhere in Russia', 'Из России открывается не везде'),
                hint: check.confirmed
                    ? tr(
                          'Confirmed by a repeat check a minute later — some providers seem to block it.',
                          'Подтверждено повторной проверкой через минуту — похоже, часть провайдеров блокирует.'
                      )
                    : tr(
                          'This happens by chance — check again in a minute.',
                          'Бывает случайно — проверьте ещё раз через минуту.'
                      )
            }
        case 'port_unreachable':
            return {
                color: 'red',
                Icon: TbPlugConnectedX,
                title: tr('The port does not respond anywhere', 'Порт не отвечает нигде'),
                hint:
                    ssh && ssh.verdict !== 'port_unreachable' && ssh.verdict !== 'unknown'
                        ? tr(
                              'SSH responds — the server is alive, the connection port is closed or Xray is not running.',
                              'SSH отвечает — сервер жив, закрыт порт подключения или не запущен Xray.'
                          )
                        : tr(
                              'SSH does not respond either — the server looks switched off.',
                              'SSH тоже не отвечает — сервер, похоже, выключен.'
                          )
            }
        default:
            return {
                color: 'gray',
                Icon: TbHelpCircle,
                title: tr('No full result', 'Нет полного результата'),
                hint: tr(
                    'Check-Host gave no answer — check again.',
                    'Check-Host не дал ответа — проверьте ещё раз.'
                )
            }
    }
}

/** Итог коротко — для строки истории; несостоявшаяся проверка называет причину, а не «нет итога». */
export const verdictShort = (
    check: Pick<TWaveNodeCheck, 'error' | 'verdict'>
): { color: string; label: string } => {
    if (check.error === 'not_public') return { color: 'gray', label: tr('Internal', 'Внутренний') }
    if (check.error === 'limit_exceeded') return { color: 'yellow', label: tr('Wait', 'Подождать') }
    return {
        reachable: { color: 'teal', label: tr('Opens', 'Открывается') },
        russia_unreachable: { color: 'red', label: tr('Not from Russia', 'Не из России') },
        russia_partial: { color: 'yellow', label: tr('Partly', 'Частично') },
        port_unreachable: { color: 'red', label: tr('No response', 'Не отвечает') },
        unknown: { color: 'gray', label: tr('No result', 'Нет итога') }
    }[check.verdict]
}

export const sourceLabel = (source: TWaveNodeCheck['source']) =>
    ({
        manual: tr('manually', 'вручную'),
        monitor: tr('on schedule', 'по расписанию'),
        drop: tr('online dropped', 'при падении онлайна'),
        down: tr('node is silent', 'нода не на связи'),
        reserve: tr('reserve address', 'резервный адрес'),
        auto: tr('before switching', 'перед переключением')
    })[source]

const CITIES: Record<string, string> = {
    Moscow: 'Москва',
    'Saint Petersburg': 'Санкт-Петербург',
    Novosibirsk: 'Новосибирск',
    Yekaterinburg: 'Екатеринбург',
    Ekaterinburg: 'Екатеринбург',
    Krasnodar: 'Краснодар',
    Kazan: 'Казань',
    Samara: 'Самара',
    'Rostov-on-Don': 'Ростов-на-Дону',
    Vladivostok: 'Владивосток',
    'Nizhny Novgorod': 'Нижний Новгород',
    Chelyabinsk: 'Челябинск',
    Omsk: 'Омск',
    Krasnoyarsk: 'Красноярск',
    Frankfurt: 'Франкфурт',
    Amsterdam: 'Амстердам',
    Helsinki: 'Хельсинки',
    Paris: 'Париж',
    London: 'Лондон',
    Warsaw: 'Варшава',
    Vienna: 'Вена',
    Sofia: 'София',
    'Sao Paulo': 'Сан-Паулу',
    Stockholm: 'Стокгольм',
    Istanbul: 'Стамбул',
    Milan: 'Милан',
    Madrid: 'Мадрид',
    Prague: 'Прага',
    Zurich: 'Цюрих',
    'New York': 'Нью-Йорк',
    Tokyo: 'Токио',
    Singapore: 'Сингапур',
    'Hong Kong': 'Гонконг',
    Almaty: 'Алматы',
    Kyiv: 'Киев',
    Vilnius: 'Вильнюс',
    Riga: 'Рига',
    Tallinn: 'Таллин',
    Bucharest: 'Бухарест',
    Belgrade: 'Белград',
    Budapest: 'Будапешт',
    Copenhagen: 'Копенгаген',
    Oslo: 'Осло',
    Dublin: 'Дублин',
    Brussels: 'Брюссель',
    'Tel Aviv': 'Тель-Авив',
    Dubai: 'Дубай',
    Seoul: 'Сеул',
    'Los Angeles': 'Лос-Анджелес',
    Dallas: 'Даллас',
    Chicago: 'Чикаго',
    Miami: 'Майами',
    Toronto: 'Торонто',
    Langen: 'Ланген',
    Nuremberg: 'Нюрнберг',
    Meppel: 'Меппел',
    Barcelona: 'Барселона',
    Vancouver: 'Ванкувер',
    Atlanta: 'Атланта',
    Reykjavik: 'Рейкьявик',
    Chisinau: 'Кишинёв',
    Maribor: 'Марибор',
    Viana: 'Виана',
    Nyiregyhaza: 'Ньиредьхаза',
    Karaganda: 'Караганда',
    Khmelnytskyi: 'Хмельницкий',
    Netanya: 'Нетания',
    Mumbai: 'Мумбаи',
    Jakarta: 'Джакарта',
    'Ho Chi Minh City': 'Хошимин'
}

/** Город точки по-русски; незнакомый — как есть, а страна — словами языка панели. */
export function placeOf(point: TWaveCheckPoint): { city: string; country: string } {
    let country = point.countryName ?? point.country.toUpperCase()
    try {
        country =
            new Intl.DisplayNames([tr('en', 'ru')], { type: 'region' }).of(
                point.country.toUpperCase()
            ) ?? country
    } catch {
        // Код страны не распознан — оставляем как прислал Check-Host.
    }
    const city = point.city ?? ''
    return { city: tr(city, CITIES[city] ?? city), country }
}

const ERRORS = (error: TWaveCheckPoint['error']) =>
    error === 'refused'
        ? tr('refused', 'отказ')
        : error === 'unreachable'
          ? tr('no route', 'нет маршрута')
          : tr('no response', 'нет ответа')

/** Точка Check-Host строкой: флаг, город, итог справа. */
export function PointRow({ point }: { point: TWaveCheckPoint }) {
    const place = placeOf(point)
    return (
        <Group gap={8} justify="space-between" py={5} wrap="nowrap">
            <Group gap={8} miw={0} wrap="nowrap">
                <CountryFlag countryCode={point.country.toUpperCase()} />
                <Text c="gray.2" fz={13} truncate="end">
                    {place.city || place.country}
                </Text>
            </Group>
            {point.ok === null ? (
                <Text c="dimmed" fz={12.5}>
                    {tr('no answer', 'не успела')}
                </Text>
            ) : point.ok ? (
                <Text c="teal.4" fw={600} fz={12.5} style={{ whiteSpace: 'nowrap' }}>
                    ✓ {point.ms ?? '—'} {tr('ms', 'мс')}
                </Text>
            ) : (
                <Text c="red.4" fw={600} fz={12.5} style={{ whiteSpace: 'nowrap' }}>
                    ✗ {ERRORS(point.error)}
                </Text>
            )}
        </Group>
    )
}

/** Итог проверки цветной плашкой: значок, главное словами, пояснение, строка «порт · когда · откуда». */
export function VerdictBanner({ check }: { check: TWaveNodeCheck }) {
    const view = verdictView(check)
    const main = check.ports[0]
    return (
        <Box
            p="md"
            style={{
                borderRadius: 'var(--mantine-radius-md)',
                background: `color-mix(in srgb, var(--mantine-color-${view.color}-6) 10%, transparent)`,
                border: `1px solid color-mix(in srgb, var(--mantine-color-${view.color}-6) 35%, transparent)`
            }}
        >
            <Group align="flex-start" gap="md" wrap="nowrap">
                <ThemeIcon color={view.color} radius="md" size={40} variant="soft">
                    <view.Icon size={24} />
                </ThemeIcon>
                <Stack gap={4} miw={0}>
                    <Text c="white" fw={700} fz={17}>
                        {view.title}
                    </Text>
                    <Text c="gray.3" fz={13.5} lh={1.45}>
                        {view.hint}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {main ? `${tr('Port', 'Порт')} ${main.port} · ` : ''}
                        {whenText(check.at)} · {sourceLabel(check.source)} · {check.address}
                    </Text>
                </Stack>
            </Group>
        </Box>
    )
}

/** «сегодня в 19:20», «вчера в 21:10», «31.10 в 09:00». */
export function whenText(iso: string): string {
    const date = new Date(iso)
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const time = date.toLocaleTimeString(tr('en-GB', 'ru-RU'), {
        hour: '2-digit',
        minute: '2-digit'
    })
    if (date.getTime() >= start.getTime()) return `${tr('today at', 'сегодня в')} ${time}`
    if (date.getTime() >= start.getTime() - 86_400_000)
        return `${tr('yesterday at', 'вчера в')} ${time}`
    return `${date.toLocaleDateString(tr('en-GB', 'ru-RU'), { day: '2-digit', month: '2-digit' })} ${tr('at', 'в')} ${time}`
}

export function VerdictBadge({ check }: { check: Pick<TWaveNodeCheck, 'error' | 'verdict'> }) {
    const view = verdictShort(check)
    return (
        <Badge
            color={view.color}
            radius="sm"
            size="sm"
            style={{ textTransform: 'none', flexShrink: 0 }}
            variant="light"
        >
            {view.label}
        </Badge>
    )
}
