import { Skeleton, Stack } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'

import {
    useGetWaveNodeReserve,
    waveNodeReserve
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'

import { WaveNodeReserveView } from './wave-node-reserve-view'
import { reserveError } from './wave-node-reserve.texts'
import { WaveNodeSwitchModal } from './wave-node-switch.modal'
import { TNode } from './wave-node-window.data'

/**
 * Wave: вкладка «Резервные IP» окна ноды — данные и действия; вид — WaveNodeReserveView (рабочий и резервные
 * адреса, проверка, порядок перетаскиванием, «Переключать само»). Переключение — через окно с планом.
 */
export function WaveNodeReserve({
    node,
    onSwitched
}: {
    node: TNode
    /** Нода переведена на новый адрес — окно обновляет поле «Адрес» в настройках. */
    onSwitched?: (address: string) => void
}) {
    const { data } = useGetWaveNodeReserve(node.uuid)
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
                    onAuto: (auto) => run('auto', () => waveNodeReserve.setAuto(node.uuid, auto)),
                    onCheck: (ip, primary) =>
                        primary
                            ? run('primary', () => waveNodeReserve.checkPrimary(node.uuid))
                            : run(`check:${ip}`, () => waveNodeReserve.check(node.uuid, ip)),
                    onOrder: (ips) => run('order', () => waveNodeReserve.order(node.uuid, ips)),
                    onRemove: (ip) =>
                        run(`remove:${ip}`, () => waveNodeReserve.remove(node.uuid, ip)),
                    onSwitch: (ip) => setSwitchTo(ip)
                }}
                data={data}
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
