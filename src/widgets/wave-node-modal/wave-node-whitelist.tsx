import { ActionIcon, Badge, Tooltip, UnstyledButton } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbShield, TbShieldCheck } from 'react-icons/tb'

import {
    useGetWaveWhitelist,
    waveNodeReserve
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'

import { TNode } from './wave-node-window.data'

/** Wave: метка «сервер белого списка»: отмечена — бирюзовая «БС», нет — только значок щита; нажатие меняет. */
export function WaveNodeWhitelistToggle({ node }: { node: TNode }) {
    const { data } = useGetWaveWhitelist()
    const [busy, setBusy] = useState(false)
    const on = data?.has(node.uuid) ?? false
    const toggle = async () => {
        setBusy(true)
        try {
            await waveNodeReserve.setWhitelist(node.uuid, !on)
        } finally {
            setBusy(false)
        }
    }
    const label = on
        ? tr(
              'Whitelist server — click to remove the mark',
              'Сервер белого списка — нажмите, чтобы снять отметку'
          )
        : tr('Mark as a whitelist server', 'Отметить как сервер белого списка')
    return (
        <Tooltip label={label} withArrow>
            {on ? (
                <UnstyledButton aria-label={label} disabled={busy || !data} onClick={toggle}>
                    <Badge
                        color="teal"
                        leftSection={<TbShieldCheck size={13} />}
                        radius="sm"
                        size="lg"
                        style={{ cursor: 'pointer', textTransform: 'none' }}
                        variant="light"
                    >
                        {tr('WL', 'БС')}
                    </Badge>
                </UnstyledButton>
            ) : (
                <ActionIcon
                    aria-label={label}
                    color="gray"
                    disabled={!data}
                    loading={busy}
                    onClick={toggle}
                    size={26}
                    variant="subtle"
                >
                    <TbShield size={16} />
                </ActionIcon>
            )}
        </Tooltip>
    )
}
