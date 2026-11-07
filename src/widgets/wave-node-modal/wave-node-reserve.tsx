import { Skeleton, Stack } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'

import {
    useGetWaveNodeReserve,
    waveNodeReserve
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import {
    useGetWaveScenarioNode,
    useGetWaveScenarios
} from '@shared/api/hooks/wave/wave-scenarios.hooks'

import { WaveNodeReserveView } from './wave-node-reserve-view'
import { reserveError } from './wave-node-reserve.texts'
import { WaveNodeSwitchModal } from './wave-node-switch.modal'
import { TNode } from './wave-node-window.data'

/**
 * Wave: вкладка «Резервные IP» окна ноды — данные и действия; вид — WaveNodeReserveView (рабочий и резервные
 * адреса, проверка, порядок перетаскиванием, строка сценария «Похоже на блокировку → Резервный IP»). Переключение —
 * через окно с планом.
 */
export function WaveNodeReserve({
    node,
    onScenarios,
    onSwitched
}: {
    node: TNode
    /** Открыть вкладку «Сценарии» — там включается переключение само. */
    onScenarios: () => void
    /** Нода переведена на новый адрес — окно обновляет поле «Адрес» в настройках. */
    onSwitched?: (address: string) => void
}) {
    const { data } = useGetWaveNodeReserve(node.uuid)
    const { data: scenarios } = useGetWaveScenarios()
    const { data: rules } = useGetWaveScenarioNode(node.uuid)
    const own = rules?.rules?.rows.node_blocked
    const row = own ?? scenarios?.settings.rows.node_blocked
    const scenario =
        scenarios && rules && row
            ? {
                  on: row.steps.reserve,
                  own: !!own,
                  everyHours: scenarios.settings.reserve.everyHours
              }
            : null
    const [busy, setBusy] = useState<null | string>(null)
    const [switchTo, setSwitchTo] = useState<null | string>(null)

    const run = async (key: string, action: () => Promise<unknown>) => {
        setBusy(key)
        try {
            await action()
        } catch (error) {
            notifications.show({ color: 'red', title: node.name, message: reserveError(error) })
        } finally {
            setBusy(null)
        }
    }

    if (!data)
        return (
            <Stack gap="sm">
                <Skeleton h={18} radius="sm" w="70%" />
                <Skeleton h={70} radius="md" />
                <Skeleton h={160} radius="md" />
            </Stack>
        )

    return (
        <>
            <WaveNodeReserveView
                actions={{
                    busy,
                    onAdd: (ip) => run('add', () => waveNodeReserve.add(node.uuid, ip)),
                    onCheck: (ip, primary) =>
                        primary
                            ? run('primary', () => waveNodeReserve.checkPrimary(node.uuid))
                            : run(`check:${ip}`, () => waveNodeReserve.check(node.uuid, ip)),
                    onOrder: (ips) => run('order', () => waveNodeReserve.order(node.uuid, ips)),
                    onRemove: (ip) =>
                        run(`remove:${ip}`, () => waveNodeReserve.remove(node.uuid, ip)),
                    onScenarios,
                    onSwitch: (ip) => setSwitchTo(ip)
                }}
                data={data}
                scenario={scenario}
            />
            <WaveNodeSwitchModal
                node={node}
                onClose={() => setSwitchTo(null)}
                onSwitched={onSwitched}
                to={switchTo}
            />
        </>
    )
}
