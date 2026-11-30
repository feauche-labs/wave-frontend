import { ActionIcon, Button, ColorInput, Group, Text, Tooltip } from '@mantine/core'
import { useState } from 'react'
import { TbArrowBackUp, TbColorSwatch } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'
import {
    isDefaultColor,
    IWaveColors,
    luminance,
    useWaveAppearance,
    WAVE_DEFAULT_COLORS
} from '@shared/wave-appearance/wave-appearance'

import { WaveCheckRow, WaveRows } from './wave-settings-parts'

const SWATCHES: Record<keyof IWaveColors, string[]> = {
    accent: [WAVE_DEFAULT_COLORS.accent, '#06b6d4', '#14b8a6', '#8b5cf6', '#e85656', '#f59e0b', '#3b82f6'],
    background: [WAVE_DEFAULT_COLORS.background, '#09090b', '#111827', '#17212b', '#1a1625'],
    surface: [WAVE_DEFAULT_COLORS.surface, '#1c1c24', '#21262d', '#263040', '#231d30']
}

/** Поле цвета: набранное руками держим у себя, в панель отдаём только полный цвет «#rrggbb». */
function ColorField({
    label,
    onChange,
    swatches,
    value
}: {
    label: string
    onChange: (value: string) => void
    swatches: string[]
    value: string
}) {
    const [text, setText] = useState(value)
    // Цвет сменили снаружи (образец, «Сбросить») — показываем его, а не набранное.
    const [shown, setShown] = useState(value)
    if (shown !== value) {
        setShown(value)
        setText(value)
    }

    return (
        <ColorInput
            aria-label={label}
            format="hex"
            onBlur={() => setText(value)}
            onChange={(next) => {
                setText(next)
                onChange(next)
            }}
            swatches={swatches}
            swatchesPerRow={7}
            value={text}
            w="100%"
        />
    )
}

/**
 * Wave: «Цвета панели» — акцент, фон и карточки (как «Стиль оформления» в RemnaDrop).
 * Применяются сразу и хранятся в этом браузере; на другом компьютере панель будет в обычных цветах.
 */
export function WaveAppearanceCardWidget() {
    const colors = useWaveAppearance((state) => state.colors)
    const setColor = useWaveAppearance((state) => state.setColor)
    const reset = useWaveAppearance((state) => state.reset)
    const allDefault = (Object.keys(colors) as (keyof IWaveColors)[]).every((key) =>
        isDefaultColor(colors, key)
    )
    // Текст панели светлый: на светлом фоне или карточках его почти не видно.
    const tooLight = luminance(colors.background) > 0.35 || luminance(colors.surface) > 0.35

    const row = (key: keyof IWaveColors, title: string, description: string) => (
        <WaveCheckRow
            description={description}
            title={title}
            toggle={
                !isDefaultColor(colors, key) && (
                    <Tooltip label={wt('Back to the standard colour')} withArrow>
                        <ActionIcon
                            aria-label={wt('Back to the standard colour')}
                            color="gray"
                            onClick={() => setColor(key, WAVE_DEFAULT_COLORS[key])}
                            variant="subtle"
                        >
                            <TbArrowBackUp size={18} />
                        </ActionIcon>
                    </Tooltip>
                )
            }
            value={
                <ColorField
                    label={title}
                    onChange={(value) => setColor(key, value)}
                    swatches={SWATCHES[key]}
                    value={colors[key]}
                />
            }
        />
    )

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt(
                    'Accent, background and card colours. Applied at once and saved in this browser only'
                )}
                icon={<TbColorSwatch size={24} />}
                iconColor="cyan"
                iconVariant="soft"
                title={wt('Panel colours')}
            />
            <SettingsCardShared.Content>
                <WaveRows valueWidth={180}>
                    {row(
                        'accent',
                        wt('Accent colour'),
                        wt('Buttons, tabs, active menu items and highlights')
                    )}
                    {row('background', wt('Background colour'), wt('The main working area of the panel'))}
                    {row(
                        'surface',
                        wt('Cards and menu colour'),
                        wt('Cards, windows, side menu and top bar. The accent does not change them')
                    )}
                </WaveRows>
                {tooLight && (
                    <Text c="yellow" mt="xs" size="xs">
                        {wt(
                            'The panel text is light: on a light background it is hard to read. Choose a darker colour'
                        )}
                    </Text>
                )}
                <Group gap="sm" justify="space-between" mt="md" wrap="wrap">
                    <Text c="dimmed" size="xs">
                        {wt('Other browsers and other administrators see the standard colours')}
                    </Text>
                    <Button
                        color="gray"
                        disabled={allDefault}
                        leftSection={<TbArrowBackUp size={16} />}
                        onClick={reset}
                        size="xs"
                        variant="light"
                    >
                        {wt('Reset colours')}
                    </Button>
                </Group>
            </SettingsCardShared.Content>
        </SettingsCardShared.Container>
    )
}
