import {
    Card,
    Group,
    SegmentedControl,
    Stack,
    Text,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { Fragment, useState } from 'react'
import { TbChevronRight, TbSearch } from 'react-icons/tb'

import { TWaveDomain, TWaveDomainsOverview } from '@shared/api/hooks/wave/wave-domains.hooks'
import { useIsMobile } from '@shared/hooks'

import { CertCell, DomainName, DomainsSummary, ZoneCell } from './wave-domains-parts'
import classes from './wave-domains.module.css'
import { usesText } from './wave-domains.texts'

/**
 * Wave: «Домены» (подход А «Список по сроку») — сводка строкой, фильтр и поиск, одна таблица: у кого срок ближе —
 * выше, строки с бедой подкрашены. Нажатие на строку открывает окно домена.
 */

type TFilter = 'all' | 'attention'

function Row({
    item,
    onOpen,
    zone
}: {
    item: TWaveDomain
    onOpen: () => void
    zone: TWaveDomainsOverview['zones'][number] | null
}) {
    const isMobile = useIsMobile()
    const tone = item.tone === 'ok' ? undefined : item.tone
    if (isMobile)
        return (
            <UnstyledButton className={classes.row} data-tone={tone} onClick={onOpen}>
                <DomainName item={item} />
                <div className={classes.pair}>
                    <Stack gap={2} miw={0}>
                        <Text c="dimmed" fz={11}>
                            {tr('Certificate', 'Сертификат')}
                        </Text>
                        <CertCell item={item} />
                    </Stack>
                    <Stack gap={2} miw={0}>
                        <Text c="dimmed" fz={11}>
                            {tr('Domain', 'Домен')}
                        </Text>
                        <ZoneCell zone={zone} />
                    </Stack>
                </div>
            </UnstyledButton>
        )
    return (
        <UnstyledButton className={classes.row} data-tone={tone} onClick={onOpen}>
            <div className={classes.grid}>
                <DomainName item={item} />
                <CertCell item={item} />
                <ZoneCell zone={zone} />
                <TbChevronRight color="var(--mantine-color-dark-2)" size={16} />
            </div>
        </UnstyledButton>
    )
}

export function WaveDomainsView({
    data,
    onOpen
}: {
    data: TWaveDomainsOverview
    onOpen: (item: TWaveDomain) => void
}) {
    const isMobile = useIsMobile()
    const [filter, setFilter] = useState<TFilter>('all')
    const [search, setSearch] = useState('')
    const attention = data.items.filter((item) => item.tone !== 'ok').length
    const query = search.trim().toLowerCase()
    const shown = data.items.filter(
        (item) =>
            (filter === 'all' || item.tone !== 'ok') &&
            (!query || item.name.includes(query) || usesText(item).toLowerCase().includes(query))
    )

    return (
        <Stack gap="md">
            <DomainsSummary data={data} />
            <Group gap="sm" wrap="wrap">
                <SegmentedControl
                    data={[
                        { value: 'all', label: `${tr('All', 'Все')} · ${data.items.length}` },
                        {
                            value: 'attention',
                            label: attention
                                ? `${tr('Need attention', 'Требуют внимания')} · ${attention}`
                                : tr('Need attention', 'Требуют внимания')
                        }
                    ]}
                    onChange={(value) => setFilter(value === 'attention' ? 'attention' : 'all')}
                    value={filter}
                />
                <TextInput
                    leftSection={<TbSearch size={16} />}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    placeholder={tr('Domain or host', 'Домен или хост')}
                    style={{ flex: 1, maxWidth: 360, minWidth: 200 }}
                    value={search}
                />
            </Group>
            <Card p={0}>
                <Stack gap={0} px="xs" py="xs">
                    {!isMobile && (
                        <div className={`${classes.grid} ${classes.head}`}>
                            {[
                                tr('Domain', 'Домен'),
                                tr('Certificate', 'Сертификат'),
                                tr('Domain term', 'Срок домена'),
                                ''
                            ].map((label, index) => (
                                <Text c="dimmed" fw={600} fz={12} key={index}>
                                    {label}
                                </Text>
                            ))}
                        </div>
                    )}
                    {shown.length ? (
                        shown.map((item, index) => (
                            <Fragment key={item.uuid}>
                                {index > 0 && <div className={classes.divider} />}
                                <Row
                                    item={item}
                                    onOpen={() => onOpen(item)}
                                    zone={
                                        data.zones.find((zone) => zone.zone === item.zone) ?? null
                                    }
                                />
                            </Fragment>
                        ))
                    ) : (
                        <Text
                            c={filter === 'attention' && !query ? 'teal.4' : 'dimmed'}
                            fz="sm"
                            p="md"
                        >
                            {filter === 'attention' && !query
                                ? tr('All terms are fine.', 'Все сроки в порядке.')
                                : tr(
                                      'No domains match these conditions.',
                                      'Под эти условия доменов нет.'
                                  )}
                        </Text>
                    )}
                </Stack>
            </Card>
            <Text c="dimmed" fz={12.5}>
                {tr(
                    'Red — less than 3 days, expired or does not open; orange — 14 days or less. At 14, 7, 3 and 1 day and on trouble a Telegram message comes (the «Integrations» part of Telegram notifications).',
                    'Красным — меньше 3 дней, истёк или не открылся; оранжевым — 14 дней и меньше. За 14, 7, 3 и 1 день и при беде приходит сообщение в Telegram (раздел «Интеграции» в уведомлениях Telegram).'
                )}
            </Text>
        </Stack>
    )
}
