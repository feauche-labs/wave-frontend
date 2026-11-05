import {
    Button,
    Group,
    Popover,
    rem,
    SimpleGrid,
    Skeleton,
    Stack,
    Text,
    UnstyledButton
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbLayoutGrid, TbPencil, TbPlus } from 'react-icons/tb'

import { useGetWaveSites, waveSites } from '@shared/api/hooks/wave/wave-sites.hooks'
import { HeaderControl } from '@shared/ui/header-buttons/HeaderControl'

import { WaveSiteIcon } from './wave-site-icon'
import { WaveSitesModal } from './wave-sites.modal'
import { shortUrl } from './wave-sites.texts'

/**
 * Wave: кнопка «Свои сайты» в шапке — рядом с языком. Нажали — плитки сайтов (открываются в новой вкладке),
 * «Изменить» — окно со списком. Меню панели не растёт; на телефоне та же кнопка.
 */
export function WaveSitesControl() {
    const sites = useGetWaveSites()
    const [opened, setOpened] = useState(false)
    const [editing, setEditing] = useState(false)
    const items = sites.data ?? []
    const edit = () => {
        setOpened(false)
        setEditing(true)
    }

    return (
        <>
            <Popover
                onChange={setOpened}
                opened={opened}
                position="bottom-end"
                shadow="md"
                width={330}
                withinPortal
            >
                <Popover.Target>
                    <HeaderControl
                        aria-label={tr('Own sites', 'Свои сайты')}
                        onClick={() => setOpened((value) => !value)}
                        title={tr('Own sites', 'Свои сайты')}
                    >
                        <TbLayoutGrid style={{ width: rem(21), height: rem(21) }} />
                    </HeaderControl>
                </Popover.Target>
                <Popover.Dropdown p="sm">
                    <Group justify="space-between" mb="xs">
                        <Text c="white" fw={600} fz="sm">
                            {tr('Own sites', 'Свои сайты')}
                        </Text>
                        {items.length > 0 && (
                            <UnstyledButton onClick={edit}>
                                <Group gap={4}>
                                    <TbPencil size={14} />
                                    <Text c="dimmed" fz={12.5}>
                                        {tr('Change', 'Изменить')}
                                    </Text>
                                </Group>
                            </UnstyledButton>
                        )}
                    </Group>
                    {sites.isLoading ? (
                        <SimpleGrid cols={3} spacing={6}>
                            <Skeleton h={64} radius="md" />
                            <Skeleton h={64} radius="md" />
                            <Skeleton h={64} radius="md" />
                        </SimpleGrid>
                    ) : sites.isError ? (
                        <Stack align="flex-start" gap="xs">
                            <Text c="red.4" fz="sm">
                                {tr('The sites did not load.', 'Сайты не загрузились.')}
                            </Text>
                            <Button
                                color="gray"
                                onClick={() => void sites.refetch()}
                                size="xs"
                                variant="light"
                            >
                                {tr('Retry', 'Повторить')}
                            </Button>
                        </Stack>
                    ) : items.length ? (
                        <SimpleGrid cols={3} spacing={6}>
                            {items.map((site) => (
                                <UnstyledButton
                                    component="a"
                                    href={site.url}
                                    key={site.id}
                                    onClick={() => setOpened(false)}
                                    p="xs"
                                    rel="noopener noreferrer"
                                    style={{ borderRadius: 8, textAlign: 'center' }}
                                    target="_blank"
                                    title={shortUrl(site.url)}
                                >
                                    <Stack align="center" gap={6}>
                                        <WaveSiteIcon site={site} size={30} />
                                        <Text c="gray.3" fz={12} lineClamp={2}>
                                            {site.name}
                                        </Text>
                                    </Stack>
                                </UnstyledButton>
                            ))}
                        </SimpleGrid>
                    ) : (
                        <Stack align="flex-start" gap="sm">
                            <Text c="dimmed" fz="sm">
                                {tr(
                                    'Up to five sites you need at hand: hosting cabinets, the bot admin, payments.',
                                    'До пяти сайтов, которые нужны под рукой: кабинеты хостеров, админка бота, оплаты.'
                                )}
                            </Text>
                            <Button
                                color="cyan"
                                leftSection={<TbPlus size={15} />}
                                onClick={edit}
                                size="xs"
                                variant="soft"
                            >
                                {tr('Add a site', 'Добавить сайт')}
                            </Button>
                        </Stack>
                    )}
                </Popover.Dropdown>
            </Popover>
            <WaveSitesModal
                onClose={() => setEditing(false)}
                onSave={async (rows) => {
                    await waveSites.save(rows.map(({ id, name, url }) => ({ id, name, url })))
                }}
                opened={editing}
                sites={items}
            />
        </>
    )
}
