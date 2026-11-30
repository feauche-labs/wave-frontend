import { createTheme, DEFAULT_THEME, MantineColorsTuple, MantineThemeOverride } from '@mantine/core'
import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import './wave-appearance.css'

/**
 * Wave: свои цвета панели — акцент, фон и карточки (идея и вид — из RemnaDrop, AGPL).
 * Хранятся в этом браузере (localStorage). Акцент заменяет палитру «cyan» целиком — ей окрашены кнопки,
 * вкладки и выделения по всей панели; фон и карточки — переменными CSS (wave-appearance.css).
 */

export interface IWaveColors {
    accent: string
    background: string
    surface: string
}

/** Цвета Wave «как есть»: cyan[8] Mantine (оттенок кнопок при primaryShade 8), dark-8 и dark-7 темы. */
export const WAVE_DEFAULT_COLORS: IWaveColors = {
    accent: DEFAULT_THEME.colors.cyan[8],
    background: '#0d1117',
    surface: '#161b22'
}

const HEX = /^#[0-9a-f]{6}$/i

function sanitize(value: unknown): IWaveColors {
    const item = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
    const pick = (key: keyof IWaveColors) => {
        const color = item[key]
        return typeof color === 'string' && HEX.test(color)
            ? color.toLowerCase()
            : WAVE_DEFAULT_COLORS[key]
    }
    return { accent: pick('accent'), background: pick('background'), surface: pick('surface') }
}

interface IAppearanceStore {
    colors: IWaveColors
    reset: () => void
    setColor: (key: keyof IWaveColors, value: string) => void
}

export const useWaveAppearance = create<IAppearanceStore>()(
    persist(
        (set) => ({
            colors: WAVE_DEFAULT_COLORS,
            setColor: (key, value) =>
                set((state) =>
                    // Пока цвет набирают руками («#12»), держим прежний — палитра строится только из полного.
                    HEX.test(value) ? { colors: { ...state.colors, [key]: value.toLowerCase() } } : state
                ),
            reset: () => set({ colors: WAVE_DEFAULT_COLORS })
        }),
        {
            name: 'wave-appearance',
            version: 1,
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({ colors: state.colors }),
            merge: (persisted, current) => ({
                ...current,
                colors: sanitize((persisted as { colors?: unknown } | undefined)?.colors)
            })
        }
    )
)

export const isDefaultColor = (colors: IWaveColors, key: keyof IWaveColors) =>
    colors[key] === WAVE_DEFAULT_COLORS[key]

// ——— Цветовые расчёты ———

function hexToHsl(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16)
    const r = ((n >> 16) & 255) / 255
    const g = ((n >> 8) & 255) / 255
    const b = (n & 255) / 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    if (max === min) return [0, 0, l]
    const d = max - min
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    const h =
        max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6
    return [h, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
    const f = (n: number) => {
        const k = (n + h * 12) % 12
        const a = s * Math.min(l, 1 - l)
        const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
        return Math.round(value * 255)
            .toString(16)
            .padStart(2, '0')
    }
    return `#${f(0)}${f(8)}${f(4)}`
}

/** Яркость по WCAG (0 — чёрный, 1 — белый). */
export function luminance(hex: string): number {
    const n = parseInt(hex.slice(1), 16)
    const channel = (value: number) => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/**
 * Десять оттенков Mantine из одного цвета. Выбранный цвет — на месте primaryShade темы (8): им залиты кнопки;
 * светлее — к 0 (подписи и значки берут 4–6), темнее — 9. Насыщенность сохраняется, меняется только светлота.
 */
function paletteOf(hex: string, shade: number): MantineColorsTuple {
    const [h, s, l] = hexToHsl(hex)
    const top = Math.max(l, 0.95)
    return Array.from({ length: 10 }, (_, index) => {
        if (index === shade) return hex
        if (index < shade) {
            const share = (shade - index) / shade
            return hslToHex(h, s, l + (top - l) * share ** 0.8)
        }
        return hslToHex(h, s, l * (1 - 0.22 * (index - shade)))
    }) as unknown as MantineColorsTuple
}

/**
 * Тема панели с учётом своих цветов + переменные CSS на <html>.
 * Вызывается один раз в app.tsx, вместо готовой темы в MantineProvider.
 */
export function useWaveTheme(base: MantineThemeOverride): MantineThemeOverride {
    const colors = useWaveAppearance((state) => state.colors)
    const accentCustom = !isDefaultColor(colors, 'accent')
    const shade = typeof base.primaryShade === 'number' ? base.primaryShade : 8

    const theme = useMemo(
        () =>
            accentCustom
                ? createTheme({
                      ...base,
                      colors: { ...base.colors, cyan: paletteOf(colors.accent, shade) }
                  })
                : base,
        [base, accentCustom, colors.accent, shade]
    )

    useEffect(() => {
        const root = document.documentElement
        root.dataset.waveAccent = accentCustom ? 'custom' : 'default'
        root.dataset.waveBackground = isDefaultColor(colors, 'background') ? 'default' : 'custom'
        root.dataset.waveSurface = isDefaultColor(colors, 'surface') ? 'default' : 'custom'
        root.style.setProperty('--wave-accent', colors.accent)
        root.style.setProperty('--wave-background', colors.background)
        root.style.setProperty('--wave-surface', colors.surface)
    }, [colors, accentCustom])

    return theme
}
