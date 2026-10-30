import { Button, Group, NumberInput } from '@mantine/core'
import { useState } from 'react'
import { TbClockShield } from 'react-icons/tb'

import { TWaveEnvItems, waveEnvValue } from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useApplyWaveEnv } from './wave-apply'
import { WaveRow } from './wave-settings-parts'

/** Wave: сколько держится вход в панель — бывший JWT_AUTH_LIFETIME в .env. */
export function WaveSessionCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => Number(waveEnvValue(items, 'JWT_AUTH_LIFETIME')) || 12)
    const [hours, setHours] = useState(initial)
    const { apply, busy } = useApplyWaveEnv()

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt('How long you stay logged in')}
                icon={<TbClockShield size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={wt('Session')}
            />
            <SettingsCardShared.Content>
                <WaveRow
                    control={
                        <NumberInput
                            max={168}
                            min={1}
                            onChange={(v) => setHours(Number(v) || 1)}
                            suffix={` ${wt('h')}`}
                            value={hours}
                            w={110}
                        />
                    }
                    description={wt('After this time the panel asks to log in again')}
                    title={wt('Log out after')}
                />
            </SettingsCardShared.Content>
            <SettingsCardShared.Bottom>
                <Group justify="flex-end" mt="sm">
                    <Button
                        color="teal"
                        disabled={hours === initial}
                        loading={busy}
                        onClick={() => void apply({ JWT_AUTH_LIFETIME: String(hours) })}
                        variant="soft"
                    >
                        {wt('Save')}
                    </Button>
                </Group>
            </SettingsCardShared.Bottom>
        </SettingsCardShared.Container>
    )
}
