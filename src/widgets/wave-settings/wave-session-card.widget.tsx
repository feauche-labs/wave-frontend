import { useState } from 'react'
import { TbClockShield } from 'react-icons/tb'

import { TWaveEnvItems, waveEnvValue } from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { useWaveEnvPart, WaveCheckRow, WaveNumberField, WaveRows } from './wave-settings-parts'

/** Wave: сколько держится вход в панель — бывший JWT_AUTH_LIFETIME в .env. */
export function WaveSessionCardWidget({ items }: { items: TWaveEnvItems }) {
    const [initial] = useState(() => Number(waveEnvValue(items, 'JWT_AUTH_LIFETIME')) || 12)
    const [hours, setHours] = useState(initial)

    useWaveEnvPart('session', {
        dirty: hours !== initial,
        collect: () => ({ JWT_AUTH_LIFETIME: String(hours) }),
        reset: () => setHours(initial)
    })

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
                <WaveRows>
                    <WaveCheckRow
                        description={wt('After this time the panel asks to log in again')}
                        title={wt('Log out after')}
                        value={
                            <WaveNumberField
                                label={wt('Log out after')}
                                max={168}
                                min={1}
                                onChange={(value) => setHours(value || 1)}
                                unit={wt('h')}
                                value={hours}
                            />
                        }
                    />
                </WaveRows>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}
