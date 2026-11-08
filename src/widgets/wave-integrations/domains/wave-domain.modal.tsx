import {
    Anchor,
    Box,
    Button,
    Card,
    Collapse,
    Divider,
    Group,
    Modal,
    NumberInput,
    Progress,
    Skeleton,
    Stack,
    Text,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { money, tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { ReactNode, useState } from 'react'
import {
    TbAlertTriangle,
    TbChevronDown,
    TbChevronRight,
    TbCreditCard,
    TbRefresh,
    TbTrash
} from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { TWaveBillingCurrency } from '@shared/api/hooks/wave/wave-billing.hooks'
import {
    TWaveDomain,
    TWaveDomainCert,
    TWaveDomainZone,
    useGetWaveDomainHistory,
    waveDomains
} from '@shared/api/hooks/wave/wave-domains.hooks'
import { ROUTES } from '@shared/constants'
import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { CloudflareMark, zoneNote } from './wave-domains-parts'
import classes from './wave-domains.module.css'
import {
    autoRenewing,
    dateText,
    dayWord,
    daysText,
    eventText,
    eventTone,
    mainCert,
    nameWithPort,
    problemShort,
    problemText,
    TONE_COLOR,
    toneText,
    usesText
} from './wave-domains.texts'

/**
 * Wave: окно домена — совет «что делать», сертификат (у доменов за Cloudflare — и на самом сервере), срок домена
 * и «Оплаты», где используется, история, «Как проверять» (порт, адрес сервера), «Проверить сейчас» и «Удалить».
 */

const failText = (error: unknown) =>
    error instanceof Error && error.message
        ? error.message
        : tr('The panel did not answer.', 'Панель не ответила.')

const NAMES_SHOWN = 6

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Совет сверху: самое важное, что сейчас не так, и что с этим делать. */
function advice(
    item: TWaveDomain,
    zone: null | TWaveDomainZone
): null | { color: string; text: string } {
    const cert = mainCert(item)
    const host = item.uses.find((use) => use.kind === 'host')
    const onlyReality =
        item.uses.length > 0 &&
        item.uses.every((use) => use.kind === 'host' && use.reality === 'address')
    if (onlyReality && cert?.problem === 'mismatch')
        return {
            color: 'orange',
            text: tr(
                `Host «${host?.label}» works on Reality: it has no certificate of its own, the check sees the disguise site. Better remove this domain from the list.`,
                `Хост «${host?.label}» работает на Reality: своего сертификата у него нет, проверка видит сайт для маскировки. Такой домен лучше убрать из списка.`
            )
        }
    const where = host
        ? tr(`on the server of node «${host.label}»`, `на сервере ноды «${host.label}»`)
        : item.main === 'server'
          ? tr('on your server', 'на вашем сервере')
          : tr('on the site server', 'на сервере сайта')
    if (cert?.problem === 'mismatch')
        return {
            color: 'red',
            text: tr(
                'A certificate for another domain answers at this address — browsers show a warning. The domain probably leads to the wrong server, or the site there is off.',
                'На этом адресе отвечает чужой сертификат — браузер покажет предупреждение. Похоже, домен ведёт не на тот сервер или сайт на нём выключен.'
            )
        }
    if (cert?.problem === 'chain')
        return {
            color: 'red',
            text: tr(
                `The server sends only its own certificate, without the intermediate one. Browsers often cope, but VPN apps and phones may not connect. Set the full chain (fullchain) ${where}.`,
                `Сервер отдаёт только свой сертификат, без промежуточного. Браузеры часто справляются, а VPN-приложения и телефоны могут не подключиться. Поставьте полную цепочку (fullchain) ${where}.`
            )
        }
    if (cert?.problem === 'untrusted')
        return {
            color: 'red',
            text: tr(
                'Browsers and apps do not trust this certificate. Issue one from a public authority, for example Let’s Encrypt.',
                'Браузеры и приложения не доверяют этому сертификату. Выпустите сертификат в публичном центре, например Let’s Encrypt.'
            )
        }
    if (cert?.problem && cert.problem !== 'expired')
        return {
            color: 'red',
            text: tr(
                `The site did not open from the panel server: ${lowerFirst(problemText(cert.problem, cert, item.port))} Check that the server works and the port is open. If there is no site or service with a certificate at this address (only a VPN), there is nothing to check — remove the domain from the list.`,
                `Сайт не открылся с сервера панели: ${lowerFirst(problemText(cert.problem, cert, item.port))} Проверьте, работает ли сервер и открыт ли порт. Если по этому адресу нет сайта или сервиса с сертификатом (только VPN), проверять тут нечего — уберите домен из списка.`
            )
        }
    if (cert?.cert && cert.tone !== 'ok') {
        const days = cert.days ?? 0
        return {
            color: TONE_COLOR[cert.tone],
            text:
                days < 0
                    ? tr(
                          `The certificate has expired — browsers and apps refuse to connect. Renew it ${where}.`,
                          `Сертификат истёк — браузеры и приложения не подключаются. Обновите его ${where}.`
                      )
                    : autoRenewing(cert.cert.issuer)
                      ? tr(
                            `Such a certificate usually renews itself 30 days before the end. With ${dayWord(days)} left, renewal seems broken — check it ${where}.`,
                            `Такой сертификат обычно обновляется сам за 30 дней до конца. Раз осталось ${dayWord(days)}, продление, похоже, сломалось — проверьте его ${where}.`
                        )
                      : tr(
                            `The certificate ends in ${dayWord(days)}. Renew it ${where} in advance.`,
                            `Сертификат закончится через ${dayWord(days)}. Обновите его ${where} заранее.`
                        )
        }
    }
    if (zone && zone.days !== null && zone.tone !== 'ok')
        return {
            color: TONE_COLOR[zone.tone],
            text: tr(
                `Time to renew the domain${zone.registrar ? ` with ${zone.registrar}` : ' with the registrar'}. Otherwise everything on it stops working, even with a fresh certificate.`,
                `Домен пора продлить у регистратора${zone.registrar ? ` — ${zone.registrar}` : ''}. Если не продлить, перестанет работать всё на этом домене, даже со свежим сертификатом.`
            )
        }
    return null
}

function Line({ children, label }: { children: ReactNode; label: string }) {
    return (
        <Group align="flex-start" gap="sm" wrap="nowrap">
            <Text c="dimmed" fz="sm" style={{ flexShrink: 0 }} w={120}>
                {label}
            </Text>
            <Box c="gray.2" fz="sm" miw={0} style={{ overflowWrap: 'anywhere' }}>
                {children}
            </Box>
        </Group>
    )
}

function Section({ children, title }: { children: ReactNode; title: string }) {
    return (
        <Stack gap="xs">
            <Text c="white" fw={700}>
                {title}
            </Text>
            {children}
        </Stack>
    )
}

function CertBlock({
    cert,
    port,
    title
}: {
    cert: TWaveDomainCert
    port: number
    title?: ReactNode
}) {
    const info = cert.cert
    // Полоска — какая доля срока осталась (дни считает сервер на момент ответа).
    const span = info ? (Date.parse(info.notAfter) - Date.parse(info.notBefore)) / 86_400_000 : 0
    const left =
        span > 0 && cert.days !== null ? Math.max(0, Math.min(100, (cert.days / span) * 100)) : 0
    return (
        <Stack gap="xs">
            {title}
            {cert.problem && cert.problem !== 'expired' ? (
                <Stack gap={2}>
                    <Text c="red.4" fw={700} fz="lg">
                        {problemShort(cert.problem)}
                    </Text>
                    <Text c="red.3" fz="sm">
                        {problemText(cert.problem, cert, port)}
                    </Text>
                </Stack>
            ) : info && cert.days !== null ? (
                <>
                    <Group align="baseline" gap="xs" justify="space-between">
                        <Text c={toneText(cert.tone)} fw={700} fz="lg">
                            {cert.days < 0
                                ? daysText(cert.days)
                                : tr(
                                      `${daysText(cert.days)} left`,
                                      `Осталось ${daysText(cert.days)}`
                                  )}
                        </Text>
                        <Text c="dimmed" fz="sm">
                            {tr('until', 'до')} {dateText(info.notAfter, true)}
                        </Text>
                    </Group>
                    <Progress color={TONE_COLOR[cert.tone]} radius="xl" size="sm" value={left} />
                </>
            ) : null}
            {info && (
                <>
                    <Line label={tr('Issued by', 'Выдал')}>{info.issuer}</Line>
                    <Line label={tr('For names', 'На имена')}>
                        {/* У больших сайтов имён бывают десятки — показываем первые. */}
                        {info.names.slice(0, NAMES_SHOWN).join(', ') || '—'}
                        {info.names.length > NAMES_SHOWN
                            ? tr(
                                  ` and ${info.names.length - NAMES_SHOWN} more`,
                                  ` и ещё ${info.names.length - NAMES_SHOWN}`
                              )
                            : ''}
                    </Line>
                </>
            )}
            {cert.address && (
                <Line label={tr('Address', 'Адрес')}>
                    {cert.address.includes(':') ? `[${cert.address}]` : cert.address}:{port}
                    {cert.addresses > 1
                        ? tr(
                              ` · the name has ${cert.addresses} addresses, the worst is shown`,
                              ` · адресов у имени ${cert.addresses}, показан худший`
                          )
                        : ''}
                </Line>
            )}
        </Stack>
    )
}

function CertSection({ item, onSetup }: { item: TWaveDomain; onSetup: () => void }) {
    if (!item.front && !item.server)
        return (
            <Text c="dimmed" fz="sm">
                {tr('Not checked yet.', 'Ещё не проверяли.')}
            </Text>
        )
    const front = item.front && !item.frontSkipped ? item.front : null
    const cloudflare = !!item.front?.cloudflare
    return (
        <Stack gap="md">
            {item.server && (
                <CertBlock
                    cert={item.server}
                    port={item.port}
                    title={
                        front ? (
                            <Text c="dimmed" fz="sm">
                                {cloudflare
                                    ? tr(
                                          'On your server — only Cloudflare sees it',
                                          'На вашем сервере — его видит только Cloudflare'
                                      )
                                    : tr('On the server', 'На сервере')}
                            </Text>
                        ) : item.frontSkipped ? (
                            <Text c="dimmed" fz="sm">
                                {tr(
                                    'The name has no address in DNS — checking at the server address.',
                                    'У имени нет адреса в DNS — проверяем по адресу сервера.'
                                )}
                            </Text>
                        ) : undefined
                    }
                />
            )}
            {item.server && front && <Divider variant="dashed" />}
            {front && (
                <CertBlock
                    cert={front}
                    port={item.port}
                    title={
                        item.server ? (
                            <Text c="dimmed" fz="sm">
                                {cloudflare
                                    ? tr(
                                          'Visitors see — Cloudflare renews it itself',
                                          'Видят посетители — его Cloudflare продлевает сам'
                                      )
                                    : tr('Visitors see', 'Видят посетители')}
                            </Text>
                        ) : undefined
                    }
                />
            )}
            {item.needsServer && (
                <Text c="dimmed" fz={12.5}>
                    {tr(
                        'The domain is behind Cloudflare: this is the Cloudflare certificate. To check the certificate on your server too, enter the server address in ',
                        'Домен за Cloudflare: это сертификат Cloudflare. Чтобы проверять и сертификат на вашем сервере, впишите адрес сервера в '
                    )}
                    <Anchor component="button" fz={12.5} onClick={onSetup} type="button">
                        {tr('«How to check»', '«Как проверять»')}
                    </Anchor>
                    .
                </Text>
            )}
        </Stack>
    )
}

function ZoneSection({ zone }: { zone: null | TWaveDomainZone }) {
    const navigate = useNavigate()
    if (!zone) return null
    const billing = zone.billing
    const differs =
        !!billing &&
        !zone.fromBilling &&
        !!zone.expiresAt &&
        Math.abs(Date.parse(billing.paidUntil) - Date.parse(zone.expiresAt)) > 2 * 86_400_000
    return (
        <Section title={tr(`Domain ${zone.zone}`, `Домен ${zone.zone}`)}>
            {zone.days !== null && zone.expiresAt ? (
                <>
                    <Group align="baseline" gap="xs" justify="space-between">
                        <Text c={toneText(zone.tone)} fw={700} fz="lg">
                            {zone.days < 0
                                ? tr('The term has ended', 'Срок закончился')
                                : tr(
                                      `Paid for ${dayWord(zone.days)}`,
                                      `Оплачен ещё ${dayWord(zone.days)}`
                                  )}
                        </Text>
                        <Text c="dimmed" fz="sm">
                            {tr('until', 'до')} {dateText(zone.expiresAt, true)}
                        </Text>
                    </Group>
                    {zone.registrar && (
                        <Line label={tr('Registrar', 'Регистратор')}>{zone.registrar}</Line>
                    )}
                    <Line label={tr('Date from', 'Откуда дата')}>
                        {zone.fromBilling
                            ? tr(
                                  'Payments — the registry does not show the term',
                                  '«Оплаты» — реестр срок не показывает'
                              )
                            : zone.source === 'error'
                              ? tr(
                                    'the public registry record; the registry did not answer the last time',
                                    'открытая справка реестра; в прошлый раз реестр не ответил'
                                )
                              : tr('the public registry record', 'открытая справка реестра')}
                    </Line>
                </>
            ) : (
                <Text c="dimmed" fz="sm">
                    {zone.source === 'missing'
                        ? tr(
                              `The registry did not find ${zone.zone}. The domain term cannot be read here.`,
                              `Реестр не нашёл ${zone.zone}. Срок домена тут не узнать.`
                          )
                        : zone.source === 'error'
                          ? tr(
                                'The registry did not answer. The panel will ask again in an hour.',
                                'Справка реестра не ответила. Панель спросит снова через час.'
                            )
                          : `${zoneNote(zone).replace(/^./, (c) => c.toUpperCase())}. ${tr('Add the domain to Payments — the panel will take the date from there.', 'Заведите домен в «Оплатах» — панель возьмёт дату оттуда.')}`}
                </Text>
            )}
            {billing && (
                <Group gap="xs" justify="space-between" wrap="nowrap">
                    <Group gap={6} miw={0} wrap="nowrap">
                        <TbCreditCard
                            color="var(--mantine-color-dimmed)"
                            size={16}
                            style={{ flexShrink: 0 }}
                        />
                        <Text c="gray.3" fz="sm" truncate="end">
                            {tr('In Payments', 'В «Оплатах»')}: {tr('until', 'до')}{' '}
                            {dateText(billing.paidUntil, true)} ·{' '}
                            {money(billing.amountMinor, billing.currency as TWaveBillingCurrency)}
                        </Text>
                    </Group>
                    <Button
                        color="gray"
                        onClick={() =>
                            navigate(`${ROUTES.DASHBOARD.CRM.INFRA_BILLING}?item=${billing.id}`)
                        }
                        size="compact-sm"
                        variant="subtle"
                    >
                        {tr('Open', 'Открыть')}
                    </Button>
                </Group>
            )}
            {differs && (
                <Text c="orange.4" fz={12.5}>
                    {tr(
                        'Payments have a different date — check when the domain was renewed.',
                        'В «Оплатах» другая дата — проверьте, когда продлевали домен.'
                    )}
                </Text>
            )}
        </Section>
    )
}

function History({ uuid }: { uuid: string }) {
    const history = useGetWaveDomainHistory(uuid)
    if (history.isLoading) return <Skeleton h={60} radius="md" />
    const events = history.data ?? []
    if (!events.length)
        return (
            <Text c="dimmed" fz="sm">
                {tr('Nothing yet.', 'Пока ничего.')}
            </Text>
        )
    return (
        <Stack gap={6}>
            {events.slice(0, 12).map((event, index) => (
                <Group align="flex-start" gap="sm" key={index} wrap="nowrap">
                    <Box bg={`${eventTone(event)}.5`} className={classes.dot} />
                    <Text c="dimmed" fz="sm" style={{ flexShrink: 0 }} w={130}>
                        {when(Date.parse(event.at))}
                    </Text>
                    <Text c="gray.2" fz="sm">
                        {eventText(event)}
                    </Text>
                </Group>
            ))}
        </Stack>
    )
}

function Body({
    guard,
    item,
    onClose,
    zone
}: {
    guard: IGuard
    item: TWaveDomain
    onClose: () => void
    zone: null | TWaveDomainZone
}) {
    const [open, setOpen] = useState(false)
    const [port, setPort] = useState<number | string>(item.port)
    const [server, setServer] = useState(item.serverAddress ?? '')
    const [busy, setBusy] = useState<'check' | 'delete' | 'save' | null>(null)
    const dirty = String(port) !== String(item.port) || server.trim() !== (item.serverAddress ?? '')
    useReportGuard(guard, dirty, busy === 'save')
    const tip = advice(item, zone)

    const run = async (key: 'check' | 'delete' | 'save', action: () => Promise<unknown>) => {
        setBusy(key)
        try {
            await action()
            return true
        } catch (error) {
            notifications.show({
                color: 'red',
                title: nameWithPort(item.name, item.port),
                message: failText(error)
            })
            return false
        } finally {
            setBusy(null)
        }
    }

    const remove = () =>
        guard.ask({
            title: tr('Remove the domain from the list?', 'Убрать домен из списка?'),
            children: (
                <Text size="sm">
                    {tr(
                        'The panel will stop checking it. The history of this domain is removed too.',
                        'Панель перестанет его проверять. История этого домена тоже удалится.'
                    )}
                </Text>
            ),
            labels: { confirm: tr('Remove', 'Убрать'), cancel: tr('Cancel', 'Отмена') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: async () => {
                if (await run('delete', () => waveDomains.remove(item.uuid))) onClose()
            }
        })

    return (
        <Stack gap="md">
            {tip && (
                <Card bg={`var(--mantine-color-${tip.color}-light)`} p="sm" radius="md">
                    <Group align="flex-start" gap="xs" wrap="nowrap">
                        <Box c={`${tip.color}.4`} mt={2}>
                            <TbAlertTriangle size={18} />
                        </Box>
                        <Text c="gray.1" fz="sm">
                            {tip.text}
                        </Text>
                    </Group>
                </Card>
            )}

            <Section title={tr('Certificate', 'Сертификат')}>
                <CertSection item={item} onSetup={() => setOpen(true)} />
            </Section>

            {zone && (
                <>
                    <Divider />
                    <ZoneSection zone={zone} />
                </>
            )}

            {item.uses.length > 0 && (
                <>
                    <Divider />
                    <Section title={tr('Where it is used', 'Где используется')}>
                        <Text c="gray.3" fz="sm">
                            {usesText(item)}
                        </Text>
                    </Section>
                </>
            )}

            <Divider />
            <Section title={tr('History', 'История')}>
                <History uuid={item.uuid} />
            </Section>

            <Divider />
            <Stack gap="xs">
                <UnstyledButton onClick={() => setOpen((value) => !value)}>
                    <Group gap={6}>
                        {open ? <TbChevronDown size={16} /> : <TbChevronRight size={16} />}
                        <Text c="white" fw={700}>
                            {tr('How to check', 'Как проверять')}
                        </Text>
                    </Group>
                </UnstyledButton>
                <Collapse expanded={open || dirty}>
                    <Stack gap="sm" pt={4}>
                        <NumberInput
                            allowDecimal={false}
                            description={tr(
                                'Usually 443. Another one — if the site or host works on its own port.',
                                'Обычно 443. Другой — если сайт или хост работает на своём порту.'
                            )}
                            label={tr('Port', 'Порт')}
                            max={65_535}
                            min={1}
                            onChange={setPort}
                            styles={{ wrapper: { maxWidth: 160 } }}
                            value={port}
                        />
                        <TextInput
                            description={tr(
                                'Optional. Empty — the panel checks the address the domain leads to. Enter the server IP if the domain is behind Cloudflare or the host connects by IP: then the panel also checks the certificate on the server itself.',
                                'Необязательно. Пусто — панель проверяет адрес, на который ведёт домен. Впишите IP сервера, если домен за Cloudflare или хост подключается по IP: тогда панель проверит и сертификат на самом сервере.'
                            )}
                            label={tr('Server address', 'Адрес сервера')}
                            onChange={(event) => setServer(event.currentTarget.value)}
                            placeholder={tr('For example, 203.0.113.24', 'Например, 203.0.113.24')}
                            value={server}
                        />
                        <Group justify="flex-end">
                            <Button
                                color="cyan"
                                disabled={!dirty || !Number(port)}
                                loading={busy === 'save'}
                                onClick={() =>
                                    void run('save', () =>
                                        waveDomains.update(item.uuid, {
                                            port: Number(port),
                                            serverAddress: server.trim() || null
                                        })
                                    )
                                }
                                variant="soft"
                            >
                                {tr('Save', 'Сохранить')}
                            </Button>
                        </Group>
                    </Stack>
                </Collapse>
            </Stack>

            <Group justify="space-between" mt="xs">
                <Button
                    color="red"
                    leftSection={<TbTrash size={16} />}
                    loading={busy === 'delete'}
                    onClick={remove}
                    variant="subtle"
                >
                    {tr('Remove', 'Удалить')}
                </Button>
                <Group gap="sm">
                    {item.checkedAt && (
                        <Text c="dimmed" fz={12.5} visibleFrom="sm">
                            {tr('Checked', 'Проверено')} {when(Date.parse(item.checkedAt))}
                        </Text>
                    )}
                    <Button
                        color="cyan"
                        leftSection={<TbRefresh size={16} />}
                        loading={busy === 'check'}
                        onClick={() => void run('check', () => waveDomains.check([item.uuid]))}
                        variant="soft"
                    >
                        {tr('Check now', 'Проверить сейчас')}
                    </Button>
                </Group>
            </Group>
        </Stack>
    )
}

export function WaveDomainModal({
    item,
    onClose,
    zone
}: {
    item: null | TWaveDomain
    onClose: () => void
    zone: null | TWaveDomainZone
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={!!item}
            size={620}
            title={
                item ? (
                    <Group gap="xs" wrap="nowrap">
                        <Box bg={`${TONE_COLOR[item.tone]}.5`} className={classes.dot} mt={0} />
                        <Text c="white" fw={700} truncate="end">
                            {nameWithPort(item.name, item.port)}
                        </Text>
                        {item.front?.cloudflare && <CloudflareMark />}
                    </Group>
                ) : null
            }
        >
            {item && (
                <Body guard={guard} item={item} key={item.uuid} onClose={onClose} zone={zone} />
            )}
        </Modal>
    )
}
