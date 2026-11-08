import { Button, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveDomainModal } from '@widgets/wave-integrations/domains/wave-domain.modal'
import { WaveDomainsAddModal } from '@widgets/wave-integrations/domains/wave-domains-add.modal'
import { WaveDomainsFindModal } from '@widgets/wave-integrations/domains/wave-domains-find.modal'
import { WaveDomainsView } from '@widgets/wave-integrations/domains/wave-domains-view'
import { useState } from 'react'
import { TbCertificate, TbPlus, TbRefresh, TbSearch } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { useGetWaveDomains, waveDomains } from '@shared/api/hooks/wave/wave-domains.hooks'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Интеграции → Домены» — свои домены, сроки их сертификатов и самих доменов: панель проверяет их сама.
 * ?domain=… — сразу открыть окно домена.
 */
export function WaveDomainsPage() {
    const domains = useGetWaveDomains()
    const [params, setParams] = useSearchParams()
    const [adding, setAdding] = useState(false)
    const [finding, setFinding] = useState(false)
    const [checking, setChecking] = useState(false)

    const openId = params.get('domain')
    const setOpenId = (id: null | string) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev)
                if (id) next.set('domain', id)
                else next.delete('domain')
                return next
            },
            { replace: true }
        )
    const data = domains.data
    const item = data?.items.find((row) => row.uuid === openId) ?? null
    const zone = item ? (data?.zones.find((row) => row.zone === item.zone) ?? null) : null

    const checkAll = async () => {
        setChecking(true)
        try {
            await waveDomains.check()
        } catch (error) {
            notifications.show({
                color: 'red',
                title: tr('Domains', 'Домены'),
                message:
                    error instanceof Error && error.message
                        ? error.message
                        : tr('The panel did not answer.', 'Панель не ответила.')
            })
        } finally {
            setChecking(false)
        }
    }

    const find = (
        <Button
            color="gray"
            leftSection={<TbSearch size={16} />}
            onClick={() => setFinding(true)}
            variant="light"
        >
            {tr('Find in the panel', 'Найти в панели')}
        </Button>
    )
    const add = (
        <Button
            color="cyan"
            leftSection={<TbPlus size={16} />}
            onClick={() => setAdding(true)}
            variant="soft"
        >
            {tr('Add', 'Добавить')}
        </Button>
    )

    return (
        <Page title={tr('Domains', 'Домены')}>
            <PageHeaderShared
                actions={
                    // На телефоне кнопки переносятся — между рядами небольшой зазор.
                    <Group gap="xs" style={{ rowGap: 6 }}>
                        {find}
                        <Button
                            color="gray"
                            disabled={!data?.items.length}
                            leftSection={<TbRefresh size={16} />}
                            loading={checking}
                            onClick={() => void checkAll()}
                            variant="light"
                        >
                            {tr('Check all', 'Проверить все')}
                        </Button>
                        {add}
                    </Group>
                }
                description={tr(
                    'Terms of certificates and of the domains themselves — the panel checks them itself',
                    'Сроки сертификатов и самих доменов — панель проверяет их сама'
                )}
                icon={<TbCertificate size={24} />}
                title={tr('Domains', 'Домены')}
            />

            {domains.isLoading ? (
                <Stack gap="md">
                    <Skeleton h={68} radius="md" />
                    <Group gap="xs">
                        <Skeleton h={36} radius="md" w={300} />
                        <Skeleton h={36} radius="md" w={280} />
                    </Group>
                    <Skeleton h={320} radius="md" />
                </Stack>
            ) : !data ? (
                <Card p="lg">
                    <Text c="red.4">
                        {domains.error instanceof Error && domains.error.message
                            ? domains.error.message
                            : tr('Could not load the domains.', 'Не удалось загрузить домены.')}
                    </Text>
                </Card>
            ) : data.items.length ? (
                <WaveDomainsView data={data} onOpen={(row) => setOpenId(row.uuid)} />
            ) : (
                <Card p="xl">
                    <Group align="flex-start" gap="md" wrap="nowrap">
                        <ThemeIcon color="cyan" radius="lg" size="xl" variant="soft">
                            <TbCertificate size={24} />
                        </ThemeIcon>
                        <Stack align="flex-start" gap="sm">
                            <Stack gap={2}>
                                <Text c="white" fw={600}>
                                    {tr('Add your domains', 'Добавьте свои домены')}
                                </Text>
                                <Text c="dimmed" size="sm">
                                    {tr(
                                        'The panel will check their certificates every 6 hours and the term of each domain once a day, put the ones ending soon on top and write to Telegram when it is time to act.',
                                        'Панель будет проверять их сертификаты каждые 6 часов, а срок каждого домена — раз в сутки, поднимет наверх те, что скоро истекают, и напишет в Telegram, когда пора что-то делать.'
                                    )}
                                </Text>
                            </Stack>
                            <Group gap="xs" style={{ rowGap: 6 }}>
                                {find}
                                {add}
                            </Group>
                        </Stack>
                    </Group>
                </Card>
            )}

            <WaveDomainModal item={item} onClose={() => setOpenId(null)} zone={zone} />
            <WaveDomainsAddModal onClose={() => setAdding(false)} opened={adding} />
            <WaveDomainsFindModal onClose={() => setFinding(false)} opened={finding} />
        </Page>
    )
}
