import {
    ActionIcon,
    Anchor,
    Avatar,
    Box,
    Button,
    Card,
    Group,
    ScrollArea,
    SegmentedControl,
    Skeleton,
    Stack,
    Text,
    Textarea,
    TextInput,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { nodesCount, paymentsCount, tr } from '@widgets/wave-billing/wave-billing.texts'
import { useEffect, useMemo, useState } from 'react'
import {
    TbArrowBackUp,
    TbBuildingWarehouse,
    TbChevronRight,
    TbEdit,
    TbExternalLink,
    TbPlus,
    TbSearch,
    TbTrash
} from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { showModal } from '@shared/_modals/show-modal'
import { queryClient } from '@shared/api'
import { QueryKeys, useDeleteInfraProvider, useGetInfraProviders } from '@shared/api/hooks'
import {
    TWaveBillingProvider,
    useGetWaveBillingProviders,
    WAVE_BILLING_KEY,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'
import { ROUTES } from '@shared/constants'
import { Page, PageHeaderShared } from '@shared/ui'
import { CountryFlag } from '@shared/ui/get-country-flag'
import { faviconResolver } from '@shared/utils/misc'

const hostOf = (url: null | string) => {
    if (!url) return null
    try {
        return new URL(url.includes('://') ? url : `https://${url}`).host
    } catch {
        return url
    }
}

function ProviderAvatar({ provider, size }: { provider: TWaveBillingProvider; size: number }) {
    return (
        <Avatar
            alt={provider.name}
            color="cyan"
            radius="md"
            size={size}
            src={faviconResolver(provider.faviconLink)}
            style={{ flexShrink: 0 }}
            variant="light"
        >
            {provider.name.slice(0, 1).toUpperCase()}
        </Avatar>
    )
}

/**
 * Wave: справочник провайдеров в две колонки (как в nodeservice) — слева список с поиском, справа выбранный:
 * сайт (кабинет), его ноды, сколько оплат и заметка про аккаунт и оплату. Сами провайдеры — те же, что у Ремны.
 */
export function WaveBillingProvidersPage() {
    const navigate = useNavigate()
    const { data, isLoading } = useGetWaveBillingProviders()
    const { data: remna } = useGetInfraProviders()
    const [search, setSearch] = useState('')
    const [sort, setSort] = useState<'name' | 'nodes'>('nodes')
    const [selected, setSelected] = useState<null | string>(null)

    const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: WAVE_BILLING_KEY })
        void queryClient.refetchQueries({
            queryKey: QueryKeys.infraBilling.getInfraProviders.queryKey
        })
    }

    const { mutate: deleteProvider } = useDeleteInfraProvider({
        mutationFns: {
            onSuccess: () => {
                setSelected(null)
                refresh()
            }
        }
    })

    // Окна Ремны (создать/изменить) обновляют только свой список — подтягиваем и наш.
    useEffect(() => {
        void queryClient.invalidateQueries({ queryKey: [...WAVE_BILLING_KEY, 'providers'] })
    }, [remna])

    const items = data?.items ?? []
    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase()
        const list = needle
            ? items.filter((p) => `${p.name} ${p.loginUrl ?? ''}`.toLowerCase().includes(needle))
            : items
        return [...list].sort((a, b) =>
            sort === 'name' ? a.name.localeCompare(b.name, 'ru') : b.nodes.length - a.nodes.length
        )
    }, [items, search, sort])
    const activeId =
        (selected && items.some((p) => p.uuid === selected) ? selected : filtered[0]?.uuid) ?? null
    const active = items.find((p) => p.uuid === activeId) ?? null

    const edit = (provider: TWaveBillingProvider) => {
        const original = remna?.providers.find((p) => p.uuid === provider.uuid)
        if (original) showModal('infraBilling_viewInfraProviderModal', { infraProvider: original })
    }

    const remove = (provider: TWaveBillingProvider) =>
        modals.openConfirmModal({
            title: `${tr('Delete the provider', 'Удалить провайдера')} «${provider.name}»?`,
            children: (
                <Text size="sm">
                    {tr(
                        'Nodes are unlinked from the provider; payments keep their records but lose the provider. The nodes themselves stay.',
                        'Ноды отвяжутся от провайдера; оплаты останутся, но без провайдера. Сами ноды сохранятся. Действие необратимо.'
                    )}
                </Text>
            ),
            labels: { confirm: tr('Delete', 'Удалить'), cancel: tr('Cancel', 'Отмена') },
            centered: true,
            cancelProps: { color: 'gray', variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: () => deleteProvider({ route: { uuid: provider.uuid } })
        })

    return (
        <Page title={tr('Providers', 'Провайдеры')}>
            <PageHeaderShared
                actions={
                    <Group gap="xs">
                        <Button
                            color="teal"
                            leftSection={<TbPlus size={16} />}
                            onClick={() => showModal('infraBilling_createInfraProviderModal')}
                            variant="light"
                        >
                            {tr('Add a provider', 'Добавить провайдера')}
                        </Button>
                        <Tooltip label={tr('Back to billing', 'Назад в биллинг')} withArrow>
                            <ActionIcon
                                aria-label={tr('Back to billing', 'Назад в биллинг')}
                                color="gray"
                                onClick={() => navigate(ROUTES.DASHBOARD.CRM.INFRA_BILLING)}
                                size="input-md"
                                variant="soft"
                            >
                                <TbArrowBackUp size={22} />
                            </ActionIcon>
                        </Tooltip>
                    </Group>
                }
                description={tr(
                    'Hosting companies: name, account link and nodes',
                    'Хостеры и арендодатели: название, кабинет и ноды'
                )}
                icon={<TbBuildingWarehouse size={24} />}
                title={tr('Providers', 'Провайдеры')}
            />

            {isLoading ? (
                <Group align="flex-start" gap="md" wrap="nowrap">
                    <Skeleton h={360} radius="md" w={320} />
                    <Skeleton h={360} radius="md" style={{ flex: 1 }} />
                </Group>
            ) : items.length === 0 ? (
                <Card p="xl" withBorder>
                    <Stack align="center" gap="xs" py="lg">
                        <Text c="white" fw={600}>
                            {tr('No providers yet', 'Провайдеров пока нет')}
                        </Text>
                        <Text c="dimmed" maw={460} size="sm" ta="center">
                            {tr(
                                'Add the hosting companies your nodes run at: the name and the account link. The icon is taken from the site.',
                                'Добавьте хостеров, у которых стоят ваши ноды: название и ссылку на кабинет. Иконка возьмётся с сайта.'
                            )}
                        </Text>
                        <Button
                            color="teal"
                            leftSection={<TbPlus size={16} />}
                            mt="xs"
                            onClick={() => showModal('infraBilling_createInfraProviderModal')}
                            variant="light"
                        >
                            {tr('Add the first provider', 'Добавить первого провайдера')}
                        </Button>
                    </Stack>
                </Card>
            ) : (
                <Group align="flex-start" gap="md" wrap="wrap">
                    <Card p={0} style={{ flex: '0 0 320px', maxWidth: '100%' }} withBorder>
                        <Stack
                            gap="xs"
                            p="sm"
                            style={{ borderBottom: '1px solid var(--mantine-color-dark-4)' }}
                        >
                            <TextInput
                                leftSection={<TbSearch size={16} />}
                                onChange={(event) => setSearch(event.currentTarget.value)}
                                placeholder={tr('Name or site…', 'Название или сайт…')}
                                value={search}
                            />
                            <SegmentedControl
                                data={[
                                    { value: 'nodes', label: tr('By nodes', 'По нодам') },
                                    { value: 'name', label: tr('By name', 'По имени') }
                                ]}
                                fullWidth
                                onChange={(value) => setSort(value as 'name' | 'nodes')}
                                size="xs"
                                value={sort}
                            />
                        </Stack>
                        <ScrollArea.Autosize mah="calc(100dvh - 330px)" type="auto">
                            {filtered.length === 0 && (
                                <Text c="dimmed" p="lg" size="sm" ta="center">
                                    {tr('Nothing found', 'Ничего не найдено')}
                                </Text>
                            )}
                            {filtered.map((provider) => (
                                <UnstyledButton
                                    key={provider.uuid}
                                    onClick={() => setSelected(provider.uuid)}
                                    px="md"
                                    py="sm"
                                    style={{
                                        display: 'flex',
                                        width: '100%',
                                        alignItems: 'center',
                                        gap: 12,
                                        borderTop: '1px solid var(--mantine-color-dark-5)',
                                        background:
                                            provider.uuid === activeId
                                                ? 'var(--mantine-color-dark-6)'
                                                : undefined,
                                        boxShadow:
                                            provider.uuid === activeId
                                                ? 'inset 3px 0 0 var(--mantine-color-cyan-5)'
                                                : undefined
                                    }}
                                >
                                    <ProviderAvatar provider={provider} size={32} />
                                    <Box miw={0} style={{ flex: 1 }}>
                                        <Text c="white" fw={600} size="sm" truncate="end">
                                            {provider.name}
                                        </Text>
                                        <Text c="dimmed" size="xs">
                                            {provider.nodes.length === 0
                                                ? tr('No nodes', 'Нод нет')
                                                : nodesCount(provider.nodes.length)}
                                        </Text>
                                    </Box>
                                </UnstyledButton>
                            ))}
                        </ScrollArea.Autosize>
                    </Card>

                    {active && (
                        <ProviderCard
                            key={active.uuid}
                            onDelete={() => remove(active)}
                            onEdit={() => edit(active)}
                            provider={active}
                        />
                    )}
                </Group>
            )}
        </Page>
    )
}

function ProviderCard({
    onDelete,
    onEdit,
    provider
}: {
    onDelete: () => void
    onEdit: () => void
    provider: TWaveBillingProvider
}) {
    const navigate = useNavigate()
    const [note, setNote] = useState(provider.note ?? '')
    const [busy, setBusy] = useState(false)
    const dirty = note.trim() !== (provider.note ?? '')
    const host = hostOf(provider.loginUrl)

    const saveNote = async () => {
        setBusy(true)
        try {
            await waveBilling.saveProviderNote(provider.uuid, note.trim() || null)
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    return (
        <Card p={0} style={{ flex: '1 1 420px', minWidth: 0 }} withBorder>
            <Group
                gap="md"
                p="md"
                style={{ borderBottom: '1px solid var(--mantine-color-dark-4)' }}
                wrap="wrap"
            >
                <ProviderAvatar provider={provider} size={44} />
                <Box miw={0} style={{ flex: '1 1 160px' }}>
                    <Text c="white" fw={700} size="lg" truncate="end">
                        {provider.name}
                    </Text>
                    {provider.loginUrl ? (
                        <Anchor
                            c="cyan"
                            href={
                                provider.loginUrl.includes('://')
                                    ? provider.loginUrl
                                    : `https://${provider.loginUrl}`
                            }
                            rel="noreferrer noopener"
                            size="sm"
                            target="_blank"
                        >
                            <Group gap={4} wrap="nowrap">
                                {host}
                                <TbExternalLink size={13} />
                            </Group>
                        </Anchor>
                    ) : (
                        <Text c="dimmed" size="sm">
                            {tr('No account link', 'Ссылки на кабинет нет')}
                        </Text>
                    )}
                </Box>
                <Group gap="xs">
                    <Button
                        color="gray"
                        leftSection={<TbEdit size={15} />}
                        onClick={onEdit}
                        size="xs"
                        variant="light"
                    >
                        {tr('Edit', 'Изменить')}
                    </Button>
                    <Button
                        color="red"
                        leftSection={<TbTrash size={15} />}
                        onClick={onDelete}
                        size="xs"
                        variant="light"
                    >
                        {tr('Delete', 'Удалить')}
                    </Button>
                </Group>
            </Group>

            <Stack gap="lg" p="md">
                <div>
                    <Group justify="space-between" mb="xs">
                        <Text c="dimmed" fw={600} size="xs" tt="uppercase">
                            {tr('Nodes', 'Ноды')}
                        </Text>
                        <Anchor
                            c="dimmed"
                            component="button"
                            onClick={() => navigate(ROUTES.DASHBOARD.CRM.INFRA_BILLING)}
                            size="xs"
                        >
                            {provider.items === 0
                                ? tr('no payments', 'оплат нет')
                                : `${paymentsCount(provider.items)} ${tr('in billing', 'в биллинге')}`}
                        </Anchor>
                    </Group>
                    {provider.nodes.length === 0 ? (
                        <Card bg="dark.6" p="sm">
                            <Text c="dimmed" size="sm">
                                {tr(
                                    'No nodes. The provider is chosen in the node window.',
                                    'Нод нет. Провайдер выбирается в окне ноды.'
                                )}
                            </Text>
                        </Card>
                    ) : (
                        <Stack gap={4}>
                            {provider.nodes.map((node) => (
                                <UnstyledButton
                                    key={node.uuid}
                                    onClick={() =>
                                        showModal('nodes_editNodeModal', { nodeUuid: node.uuid })
                                    }
                                    px="sm"
                                    py={8}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        borderRadius: 'var(--mantine-radius-md)',
                                        background: 'var(--mantine-color-dark-6)'
                                    }}
                                >
                                    <CountryFlag countryCode={node.countryCode} />
                                    <Text size="sm" style={{ flex: 1 }} truncate="end">
                                        {node.name}
                                    </Text>
                                    <Group c="dimmed" gap={2} wrap="nowrap">
                                        <Text size="xs">{tr('open', 'открыть')}</Text>
                                        <TbChevronRight size={14} />
                                    </Group>
                                </UnstyledButton>
                            ))}
                        </Stack>
                    )}
                </div>

                <div>
                    <Text c="dimmed" fw={600} mb="xs" size="xs" tt="uppercase">
                        {tr('Note', 'Заметка')}
                    </Text>
                    <Textarea
                        autosize
                        maxLength={2000}
                        maxRows={8}
                        minRows={3}
                        onChange={(event) => setNote(event.currentTarget.value)}
                        placeholder={tr(
                            'Account login, how to pay, contract number, support contacts…',
                            'Логин кабинета, как платить, номер договора, контакты поддержки…'
                        )}
                        value={note}
                    />
                    <Group justify="flex-end" mt="xs">
                        <Button
                            color="teal"
                            disabled={!dirty}
                            loading={busy}
                            onClick={() => void saveNote()}
                            size="xs"
                            variant="light"
                        >
                            {tr('Save', 'Сохранить')}
                        </Button>
                    </Group>
                </div>
            </Stack>
        </Card>
    )
}
