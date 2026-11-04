import {
    Alert,
    Button,
    Group,
    Modal,
    MultiSelect,
    Select,
    Stack,
    Switch,
    Text
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbAlertTriangle } from 'react-icons/tb'

import { TDpiOverview, waveDpi } from '@shared/api/hooks/wave/wave-dpi.hooks'
import { useIsMobile } from '@shared/hooks'

import { IDpiNode } from './wave-dpi-new.modal'
import { everyLabel, ipCheckPrice, SCHEDULE_STEPS, usd } from './wave-dpi.texts'

/**
 * Wave: расписание проверок DPI Checker — платные IP-проверки выбранных нод сами, с заданной частотой; цена за
 * запуск и за сутки — заранее. Нет денег или ключ перестал работать — расписание останавливается и говорит почему;
 * ноды на обслуживании пропускаются.
 */
function Body({
    data,
    nodes,
    onClose
}: {
    data: TDpiOverview
    nodes: IDpiNode[]
    onClose: () => void
}) {
    const current = data.schedule
    const [enabled, setEnabled] = useState(current.enabled || !current.nodes.length)
    const [minutes, setMinutes] = useState(current.minutes)
    const [selected, setSelected] = useState<string[]>(current.nodes)
    const [busy, setBusy] = useState(false)

    const perCheck = ipCheckPrice(data.prices, data.optimal)
    const perRun = perCheck === null ? null : perCheck * selected.length
    const perDay = perRun === null ? null : perRun * (1440 / minutes)

    const save = async () => {
        setBusy(true)
        try {
            await waveDpi.setSchedule({ enabled, minutes, nodes: selected, pops: [] })
            notifications.show({
                color: 'teal',
                title: 'DPI Checker',
                message: enabled
                    ? tr('The schedule is on.', 'Расписание включено.')
                    : tr('The schedule is off.', 'Расписание выключено.')
            })
            onClose()
        } catch (error) {
            notifications.show({
                color: 'red',
                title: 'DPI Checker',
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            {current.lastError && (
                <Alert color="orange" icon={<TbAlertTriangle size={18} />} variant="light">
                    {current.lastError}
                </Alert>
            )}
            <Group gap="sm" justify="space-between" wrap="nowrap">
                <Stack gap={0}>
                    <Text c="white" fw={600}>
                        {tr('Check on schedule', 'Проверять по расписанию')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {current.enabled && current.nextAt
                            ? `${tr('Next run', 'Следующий запуск')} ${when(Date.parse(current.nextAt))}`
                            : tr(
                                  'Only by IP and in Russia — the cheapest way.',
                                  'Только по IP и в России — так дешевле всего.'
                              )}
                    </Text>
                </Stack>
                <Switch
                    checked={enabled}
                    color="teal.8"
                    onChange={(event) => setEnabled(event.currentTarget.checked)}
                    size="md"
                />
            </Group>
            <Select
                allowDeselect={false}
                data={SCHEDULE_STEPS.map((value) => ({
                    value: String(value),
                    label: everyLabel(value)
                }))}
                disabled={!enabled}
                label={tr('How often', 'Как часто')}
                onChange={(value) => setMinutes(Number(value ?? 360))}
                value={String(minutes)}
            />
            <MultiSelect
                data={nodes.map((node) => ({ value: node.uuid, label: node.name }))}
                disabled={!enabled}
                label={tr('Nodes', 'Ноды')}
                nothingFoundMessage={tr('Nothing found', 'Ничего не найдено')}
                onChange={setSelected}
                placeholder={tr('Choose nodes', 'Выберите ноды')}
                searchable
                value={selected}
            />
            <Text c="dimmed" fz={12.5}>
                {tr(
                    `Points: the optimal set of the service (${data.optimal}).`,
                    `Точки: «оптимальный» набор сервиса (${data.optimal}).`
                )}{' '}
                {perRun !== null && selected.length
                    ? tr(
                          `About ${usd(perRun)} per run, about ${usd(perDay)} per day.`,
                          `За запуск ≈ ${usd(perRun)}, за сутки ≈ ${usd(perDay)}.`
                      )
                    : ''}
            </Text>
            <Group gap="sm" justify="flex-end">
                <Button color="gray" onClick={onClose} variant="subtle">
                    {tr('Cancel', 'Отмена')}
                </Button>
                <Button
                    color="cyan"
                    disabled={enabled && !selected.length}
                    loading={busy}
                    onClick={() => void save()}
                    variant="soft"
                >
                    {tr('Save', 'Сохранить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveDpiScheduleModal({
    data,
    nodes,
    onClose,
    opened
}: {
    data: TDpiOverview
    nodes: IDpiNode[]
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={560}
            title={
                <Stack gap={0}>
                    <Text c="white" fw={700}>
                        {tr('Check schedule', 'Расписание проверок')}
                    </Text>
                    <Text c="dimmed" fz={12.5}>
                        {tr(
                            'Paid IP checks of the chosen nodes by themselves, at the set frequency.',
                            'Платные IP-проверки выбранных нод сами, с заданной частотой.'
                        )}
                    </Text>
                </Stack>
            }
        >
            {opened && <Body data={data} nodes={nodes} onClose={onClose} />}
        </Modal>
    )
}
