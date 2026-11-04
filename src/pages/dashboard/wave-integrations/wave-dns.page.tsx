import { Button, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveDnsConnectionsModal } from '@widgets/wave-integrations/dns/wave-dns-connections.modal'
import { WaveDnsHistoryModal } from '@widgets/wave-integrations/dns/wave-dns-history.modal'
import { WaveDnsRecordModal } from '@widgets/wave-integrations/dns/wave-dns-record.modal'
import { WaveDnsView } from '@widgets/wave-integrations/dns/wave-dns-view'
import { DnsIcon } from '@widgets/wave-integrations/integration-icons'
import { useState } from 'react'
import { TbHistory, TbPlugConnected, TbRefresh } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { useGetNodes } from '@shared/api/hooks'
import {
    TWaveDnsRecord,
    useGetWaveDns,
    useGetWaveDnsHistory,
    useGetWaveIntegrations,
    waveDns,
    waveIntegrations
} from '@shared/api/hooks/wave/wave-integrations.hooks'
import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Интеграции» → DNS-записи. Записи доменов в Cloudflare и REG.RU, их ноды, замена адреса, автозамена,
 * история замен и подключение аккаунтов. ?record=… — сразу открыть запись (ссылка из события ноды).
 */

const errorMessage = (error: unknown) =>
    error instanceof Error && error.message
        ? error.message
        : tr('Something went wrong.', 'Что-то пошло не так.')

export function WaveDnsPage() {
    const integrations = useGetWaveIntegrations()
    const accounts = (integrations.data ?? []).filter(
        (item) => item.provider === 'cloudflare' || item.provider === 'regru'
    )
    const connected = accounts.some((item) => item.connected)
    const dns = useGetWaveDns(connected)
    const history = useGetWaveDnsHistory(connected)
    const { data: nodesData } = useGetNodes()
    const nodes = (nodesData ?? []).map((node) => ({
        uuid: node.uuid,
        name: node.name,
        address: node.address
    }))

    const [params, setParams] = useSearchParams()
    const [historyOpen, setHistoryOpen] = useState(false)
    const [connectionsOpen, setConnectionsOpen] = useState(false)
    const [busy, setBusy] = useState<null | string>(null)
    const [refreshing, setRefreshing] = useState(false)

    // Открытая запись — в адресе страницы (?record=…): так её открывает и ссылка из события ноды.
    const openId = params.get('record')
    const setOpenId = (id: null | string) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev)
                if (id) next.set('record', id)
                else next.delete('record')
                return next
            },
            { replace: true }
        )

    const fail = (error: unknown) =>
        notifications.show({ color: 'red', title: tr('DNS', 'DNS'), message: errorMessage(error) })

    const onAuto = async (record: TWaveDnsRecord, enabled: boolean) => {
        setBusy(`auto:${record.id}`)
        try {
            await waveDns.setAuto(record.id, enabled)
        } catch (error) {
            fail(error)
        } finally {
            setBusy(null)
        }
    }

    const refresh = async () => {
        setRefreshing(true)
        try {
            await waveDns.refresh()
        } catch (error) {
            fail(error)
        } finally {
            setRefreshing(false)
        }
    }

    const record = dns.data?.records.find((item) => item.id === openId) ?? null

    const onApply = async (body: { address?: string; nodeUuid?: string }) => {
        if (!record) return false
        setBusy(`apply:${record.id}`)
        try {
            const result = await waveDns.apply({
                recordId: record.id,
                expected: record.content,
                ...body
            })
            notifications.show({
                color: 'teal',
                title: result.domain,
                message: result.changed
                    ? tr(`Now leads to ${result.to}.`, `Теперь ведёт на ${result.to}.`)
                    : result.own
                      ? tr('The address is marked as own.', 'Адрес отмечен как свой.')
                      : tr('The record is linked to the node.', 'Запись связана с нодой.')
            })
            return true
        } catch (error) {
            fail(error)
            return false
        } finally {
            setBusy(null)
        }
    }

    const run = async (key: string, action: () => Promise<unknown>) => {
        setBusy(key)
        try {
            await action()
            return true
        } catch (error) {
            fail(error)
            return false
        } finally {
            setBusy(null)
        }
    }

    const loading = integrations.isLoading || (connected && dns.isLoading)

    return (
        <Page title={tr('DNS records', 'DNS-записи')}>
            <PageHeaderShared
                actions={
                    <Group gap="xs">
                        <Button
                            color="gray"
                            disabled={!connected}
                            leftSection={<TbHistory size={16} />}
                            onClick={() => setHistoryOpen(true)}
                            variant="light"
                        >
                            {tr('Replacement history', 'История замен')}
                        </Button>
                        <Button
                            color="gray"
                            leftSection={<TbPlugConnected size={16} />}
                            onClick={() => setConnectionsOpen(true)}
                            variant="light"
                        >
                            {tr('Connections', 'Подключения')}
                        </Button>
                        <Button
                            color="gray"
                            disabled={!connected}
                            leftSection={<TbRefresh size={16} />}
                            loading={refreshing}
                            onClick={() => void refresh()}
                            variant="light"
                        >
                            {tr('Refresh', 'Обновить')}
                        </Button>
                    </Group>
                }
                description={tr(
                    'Domain records in Cloudflare and REG.RU: which lead to nodes, address replacement and automatic replacement',
                    'Записи доменов в Cloudflare и REG.RU: какие ведут на ноды, замена адреса и автозамена'
                )}
                icon={<DnsIcon size={24} />}
                title={tr('DNS records', 'DNS-записи')}
            />

            {loading ? (
                <Stack gap="md">
                    <Group gap="xs">
                        <Skeleton h={30} radius="sm" w={180} />
                        <Skeleton h={30} radius="sm" w={150} />
                    </Group>
                    <Skeleton h={36} radius="md" w={520} />
                    <Skeleton h={220} radius="md" />
                    <Skeleton h={120} radius="md" />
                </Stack>
            ) : !connected ? (
                <Card p="xl">
                    <Group align="flex-start" gap="md" wrap="nowrap">
                        <ThemeIcon color="cyan" radius="lg" size="xl" variant="soft">
                            <DnsIcon size={24} />
                        </ThemeIcon>
                        <Stack align="flex-start" gap="sm">
                            <Stack gap={2}>
                                <Text c="white" fw={600}>
                                    {tr(
                                        'Connect Cloudflare or REG.RU',
                                        'Подключите Cloudflare или REG.RU'
                                    )}
                                </Text>
                                <Text c="dimmed" size="sm">
                                    {tr(
                                        'The panel shows the domain records, which of them lead to nodes, and changes their addresses — by hand, by itself when a node address changes, and when switching to a reserve IP.',
                                        'Панель покажет записи доменов, какие из них ведут на ноды, и будет менять их адреса — вручную, сама при смене адреса ноды и при переключении на резервный IP.'
                                    )}
                                </Text>
                            </Stack>
                            <Button
                                color="cyan"
                                leftSection={<TbPlugConnected size={16} />}
                                onClick={() => setConnectionsOpen(true)}
                                variant="soft"
                            >
                                {tr('Connect', 'Подключить')}
                            </Button>
                        </Stack>
                    </Group>
                </Card>
            ) : dns.data ? (
                <WaveDnsView
                    accounts={accounts}
                    busy={busy}
                    data={dns.data}
                    onAuto={(item, enabled) => void onAuto(item, enabled)}
                    onOpenConnections={() => setConnectionsOpen(true)}
                    onOpenRecord={(item) => setOpenId(item.id)}
                />
            ) : (
                <Card p="lg">
                    <Text c="red.4">
                        {dns.error
                            ? errorMessage(dns.error)
                            : tr('Could not load the records.', 'Не удалось загрузить записи.')}
                    </Text>
                </Card>
            )}

            <WaveDnsRecordModal
                automatic={!!record && !!dns.data?.settings.automaticRecords.includes(record.id)}
                busy={busy}
                history={history.data ?? []}
                nodes={nodes}
                onApply={onApply}
                onAuto={(enabled) => record && void onAuto(record, enabled)}
                onClose={() => setOpenId(null)}
                record={record}
            />
            <WaveDnsHistoryModal
                history={history.data ?? []}
                onClose={() => setHistoryOpen(false)}
                opened={historyOpen}
            />
            <WaveDnsConnectionsModal
                accounts={accounts}
                actions={{
                    busy,
                    onConnect: (provider, credentials) =>
                        run(`connect:${provider}`, () =>
                            waveIntegrations.connect(provider, credentials)
                        ),
                    onDisconnect: async (provider) => {
                        await run(`disconnect:${provider}`, () =>
                            waveIntegrations.disconnect(provider)
                        )
                    },
                    onRefresh: async (provider) => {
                        await run(`refresh:${provider}`, () => waveIntegrations.refresh(provider))
                    }
                }}
                onClose={() => setConnectionsOpen(false)}
                opened={connectionsOpen}
            />
        </Page>
    )
}
