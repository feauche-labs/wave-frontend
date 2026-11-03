import { Badge, Button, Group, NumberInput, SimpleGrid, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { GetNodeCommand } from '@remnawave/backend-contract'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { num } from '@widgets/wave-events/wave-events.texts'
import { useState } from 'react'
import { PiFloppyDiskDuotone } from 'react-icons/pi'
import { TbAdjustmentsHorizontal } from 'react-icons/tb'

import { useGetWaveMonitorSettings } from '@shared/api/hooks/wave/wave-incidents.hooks'
import {
    TWaveNodeOverrides,
    useGetWaveNodeMonitoring,
    waveNodeMonitoring
} from '@shared/api/hooks/wave/wave-node-monitoring.hooks'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { SectionCard } from '@shared/ui/section-card'

type TNode = GetNodeCommand.Response['response']
type TField = number | string

const value = (field: TField): null | number => (field === '' ? null : Number(field))

/**
 * Wave: свои пороги ноды. Пустое поле — общий порог из настроек мониторинга. Ширина канала нужна, чтобы
 * панель следила за загрузкой канала этой ноды.
 */
export function WaveNodeThresholdsCard({ node }: { node: TNode }) {
    const { data } = useGetWaveNodeMonitoring(node.uuid)
    const overrides = data?.overrides
    const own = overrides && Object.keys(overrides).length > 0

    return (
        <SectionCard.Root>
            <SectionCard.Section>
                <Group justify="space-between" wrap="nowrap">
                    <BaseOverlayHeader
                        iconColor="cyan"
                        IconComponent={TbAdjustmentsHorizontal}
                        iconVariant="soft"
                        title={tr('Monitoring thresholds', 'Пороги мониторинга')}
                        titleOrder={5}
                    />
                    <Badge
                        color={own ? 'cyan' : 'gray'}
                        radius="sm"
                        size="lg"
                        style={{ textTransform: 'none' }}
                        variant="light"
                    >
                        {own ? tr('Own', 'Свои') : tr('Common', 'Общие')}
                    </Badge>
                </Group>
            </SectionCard.Section>
            <SectionCard.Section>
                {overrides && (
                    // Форма собирается заново, когда пороги на сервере сменились.
                    <ThresholdsForm
                        key={JSON.stringify(overrides)}
                        node={node}
                        overrides={overrides}
                    />
                )}
            </SectionCard.Section>
        </SectionCard.Root>
    )
}

function ThresholdsForm({ node, overrides }: { node: TNode; overrides: TWaveNodeOverrides }) {
    const { data: common } = useGetWaveMonitorSettings()
    const [cpu, setCpu] = useState<TField>(overrides.cpuLoadPerCore ?? '')
    const [mem, setMem] = useState<TField>(overrides.memPercent ?? '')
    const [channel, setChannel] = useState<TField>(overrides.channelMbps ?? '')
    const [busy, setBusy] = useState(false)

    const dirty =
        value(cpu) !== (overrides.cpuLoadPerCore ?? null) ||
        value(mem) !== (overrides.memPercent ?? null) ||
        value(channel) !== (overrides.channelMbps ?? null)

    const commonHint = (enabled: boolean | undefined, text: string) =>
        enabled === false
            ? tr('check is off', 'проверка выключена')
            : `${tr('common', 'общий')}: ${text}`

    const save = async () => {
        setBusy(true)
        try {
            await waveNodeMonitoring.saveOverrides(node.uuid, {
                cpuLoadPerCore: value(cpu),
                memPercent: value(mem),
                channelMbps: value(channel)
            })
            notifications.show({
                color: 'teal',
                title: node.name,
                message: tr('Thresholds saved', 'Пороги сохранены')
            })
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="sm">
            <SimpleGrid cols={2} spacing="sm">
                <NumberInput
                    allowNegative={false}
                    decimalScale={2}
                    hideControls
                    label={tr('Load per core', 'Нагрузка на ядро')}
                    max={20}
                    min={0.1}
                    onChange={setCpu}
                    placeholder={commonHint(
                        common?.cpuEnabled,
                        common ? num(common.cpuLoadPerCore, 1) : '…'
                    )}
                    value={cpu}
                />
                <NumberInput
                    allowDecimal={false}
                    allowNegative={false}
                    hideControls
                    label={tr('Memory, %', 'Память, %')}
                    max={100}
                    min={10}
                    onChange={setMem}
                    placeholder={commonHint(
                        common?.memEnabled,
                        common ? `${common.memPercent} %` : '…'
                    )}
                    value={mem}
                />
            </SimpleGrid>
            <NumberInput
                allowDecimal={false}
                allowNegative={false}
                description={tr(
                    `Needed to watch the channel load: an alert when it is above ${common?.channelPercent ?? 80} %.`,
                    `Нужна, чтобы следить за загрузкой канала: тревога, если выше ${common?.channelPercent ?? 80} %.`
                )}
                hideControls
                label={tr('Server channel, Mbit/s', 'Канал сервера, Мбит/с')}
                max={1_000_000}
                min={1}
                onChange={setChannel}
                placeholder={tr(
                    'Not set — the channel is not checked',
                    'Не задан — канал не проверяется'
                )}
                thousandSeparator=" "
                value={channel}
            />
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Text c="dimmed" size="xs">
                    {tr(
                        'Empty field — the common threshold from the monitoring settings.',
                        'Пустое поле — общий порог из настроек мониторинга.'
                    )}
                </Text>
                <Button
                    color="teal"
                    disabled={!dirty}
                    leftSection={<PiFloppyDiskDuotone size={16} />}
                    loading={busy}
                    onClick={save}
                    size="xs"
                    style={{ flexShrink: 0 }}
                    variant="soft"
                >
                    {tr('Save thresholds', 'Сохранить пороги')}
                </Button>
            </Group>
        </Stack>
    )
}
