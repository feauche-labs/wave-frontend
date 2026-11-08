import { Badge, Card, Group, Stack, Text, ThemeIcon } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { TbAlertTriangle, TbCircleCheck, TbCloud } from 'react-icons/tb'

import {
    TWaveDomain,
    TWaveDomainCert,
    TWaveDomainsOverview,
    TWaveDomainZone
} from '@shared/api/hooks/wave/wave-domains.hooks'

import {
    dateText,
    dayWord,
    daysText,
    mainCert,
    nameWithPort,
    problemShort,
    TONE_COLOR,
    toneText,
    usesText
} from './wave-domains.texts'

/** Wave: «Домены» — общие части: сводка, ячейки сертификата и срока домена, имя с меткой Cloudflare. */

export function CloudflareMark() {
    return (
        <Badge
            color="orange"
            leftSection={<TbCloud size={11} />}
            radius="sm"
            size="xs"
            style={{ flexShrink: 0 }}
            styles={{ label: { textTransform: 'none' } }}
            variant="light"
        >
            Cloudflare
        </Badge>
    )
}

/** Имя домена (порт — если не 443), метка Cloudflare, ниже — где используется. */
export function DomainName({ item, size = 'sm' }: { item: TWaveDomain; size?: 'md' | 'sm' }) {
    const uses = usesText(item)
    return (
        <Stack gap={0} miw={0}>
            <Group gap={6} wrap="nowrap">
                <Text c="white" fw={600} fz={size} truncate="end">
                    {item.name}
                    {item.port !== 443 ? (
                        <Text c="dimmed" component="span" fw={500} fz={size}>
                            :{item.port}
                        </Text>
                    ) : null}
                </Text>
                {item.front?.cloudflare && <CloudflareMark />}
            </Group>
            {uses && (
                <Text c="dimmed" fz={11.5} truncate="end">
                    {uses}
                </Text>
            )}
        </Stack>
    )
}

/** Сертификат в строке: дни и «до …», беда — коротко и чем. */
export function CertCell({ item }: { item: TWaveDomain }) {
    const cert = mainCert(item)
    if (!cert)
        return (
            <Text c="dimmed" fz="sm">
                {tr('Checking…', 'Проверяем…')}
            </Text>
        )
    const server = item.main === 'server'
    if (cert.problem && cert.problem !== 'expired')
        return (
            <Stack gap={0} miw={0}>
                <Text c="red.4" fw={600} fz="sm" lh={1.3}>
                    {problemShort(cert.problem)}
                </Text>
                <Text c="dimmed" fz={11.5} truncate="end">
                    {cellHint(cert, server)}
                </Text>
            </Stack>
        )
    return (
        <Stack gap={0} miw={0}>
            <Text c={toneText(cert.tone)} fw={600} fz="sm" lh={1.3}>
                {cert.days === null ? '—' : daysText(cert.days)}
            </Text>
            <Text c="dimmed" fz={11.5} truncate="end">
                {server ? tr('on the server · ', 'на сервере · ') : ''}
                {cert.cert ? `${tr('until', 'до')} ${dateText(cert.cert.notAfter)}` : ''}
            </Text>
        </Stack>
    )
}

function cellHint(cert: TWaveDomainCert, server: boolean) {
    const prefix = server ? tr('on the server · ', 'на сервере · ') : ''
    if (cert.problem === 'mismatch' && cert.cert)
        return `${prefix}${tr('for', 'выдан для')} ${cert.cert.names.slice(0, 2).join(', ')}`
    if (cert.problem === 'refused') return `${prefix}${tr('port closed', 'порт закрыт')}`
    if (cert.problem === 'timeout') return `${prefix}${tr('no answer', 'сервер не ответил')}`
    if (cert.problem === 'dns') return tr('the name has no address', 'у имени нет адреса')
    if (cert.problem === 'chain')
        return `${prefix}${tr('some apps fail', 'часть приложений не подключится')}`
    if (cert.problem === 'untrusted')
        return `${prefix}${cert.cert?.selfSigned ? tr('self-signed', 'самоподписанный') : tr('unknown issuer', 'неизвестный центр')}`
    return `${prefix}${tr('no secure connection', 'без защищённого соединения')}`
}

/** Срок домена в строке. */
export function ZoneCell({ zone }: { zone: null | TWaveDomainZone }) {
    if (!zone || zone.days === null)
        return (
            <Stack gap={0} miw={0}>
                <Text c="dimmed" fw={600} fz="sm">
                    —
                </Text>
                <Text c="dimmed" fz={11.5} truncate="end">
                    {zoneNote(zone)}
                </Text>
            </Stack>
        )
    return (
        <Stack gap={0} miw={0}>
            <Text c={toneText(zone.tone)} fw={600} fz="sm" truncate="end">
                {daysText(zone.days)}
            </Text>
            <Text c="dimmed" fz={11.5} truncate="end">
                {zone.expiresAt ? `${tr('until', 'до')} ${dateText(zone.expiresAt)}` : ''}
                {zone.fromBilling ? tr(' · from Payments', ' · из «Оплат»') : ''}
            </Text>
        </Stack>
    )
}

/** Почему срока домена нет. */
export function zoneNote(zone: null | TWaveDomainZone) {
    if (!zone || !zone.checkedAt) return tr('checking…', 'узнаём…')
    if (zone.source === 'missing')
        return tr('the registry does not know it', 'реестр не нашёл домен')
    if (zone.source === 'error') return tr('the registry did not answer', 'справка не ответила')
    return tr('the registry does not show it', 'реестр не показывает срок')
}

/** Одна строка сверху: всё ли в порядке, что ближе всего и когда проверяли. */
export function DomainsSummary({ data }: { data: TWaveDomainsOverview }) {
    const bad = data.items.filter((item) => item.tone === 'bad').length
    const soon = data.items.filter((item) => item.tone === 'soon').length
    const ok = data.items.length - bad - soon
    const tone = bad ? 'bad' : soon ? 'soon' : 'ok'
    const next = nearest(data)
    return (
        <Card p="md">
            <Group gap="md" justify="space-between" wrap="wrap">
                <Group gap="sm" wrap="nowrap">
                    <ThemeIcon color={TONE_COLOR[tone]} radius="md" size={36} variant="soft">
                        {tone === 'ok' ? (
                            <TbCircleCheck size={20} />
                        ) : (
                            <TbAlertTriangle size={20} />
                        )}
                    </ThemeIcon>
                    <Stack gap={0}>
                        <Text c="white" fw={600}>
                            {bad
                                ? tr(`Need attention: ${bad}`, `Требуют внимания: ${bad}`)
                                : soon
                                  ? tr(`Ending soon: ${soon}`, `Скоро истекают: ${soon}`)
                                  : tr('All fine', 'Всё в порядке')}
                        </Text>
                        <Text c="dimmed" fz="sm">
                            {tone === 'ok'
                                ? next
                                    ? tr(
                                          `Nearest term in ${dayWord(next.days)}: ${next.what} ${next.name}`,
                                          `Ближайший срок — через ${dayWord(next.days)}: ${next.what} ${next.name}`
                                      )
                                    : tr(
                                          'No terms yet — the check is running.',
                                          'Сроков пока нет — идёт проверка.'
                                      )
                                : [
                                      bad && soon
                                          ? tr(`ending soon: ${soon}`, `скоро истекают: ${soon}`)
                                          : null,
                                      tr(`fine: ${ok}`, `в порядке: ${ok}`)
                                  ]
                                      .filter(Boolean)
                                      .join(' · ')
                                      .replace(/^./, (c) => c.toUpperCase())}
                        </Text>
                    </Stack>
                </Group>
                <Text c="dimmed" fz={12.5}>
                    {data.checkedAt
                        ? tr(
                              `Checked ${when(Date.parse(data.checkedAt))} · every ${data.intervalHours} hours`,
                              `Проверено ${when(Date.parse(data.checkedAt))} · проверка каждые ${data.intervalHours} часов`
                          )
                        : tr(
                              `Checked every ${data.intervalHours} hours`,
                              `Проверка каждые ${data.intervalHours} часов`
                          )}
                </Text>
            </Group>
        </Card>
    )
}

/** Ближайший срок: сертификат или домен. */
function nearest(data: TWaveDomainsOverview): null | { days: number; name: string; what: string } {
    let best: null | { days: number; name: string; what: string } = null
    for (const item of data.items) {
        const cert = mainCert(item)
        if (
            cert?.days !== null &&
            cert?.days !== undefined &&
            !cert.problem &&
            (!best || cert.days < best.days)
        )
            best = {
                days: cert.days,
                name: nameWithPort(item.name, item.port),
                what: tr('certificate', 'сертификат')
            }
    }
    for (const zone of data.zones)
        if (zone.days !== null && (!best || zone.days < best.days))
            best = { days: zone.days, name: zone.zone, what: tr('domain', 'домен') }
    return best
}
