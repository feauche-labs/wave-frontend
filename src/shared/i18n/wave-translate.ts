import type { ReactNode } from 'react'

import { notifications } from '@mantine/notifications'
import i18n from 'i18next'

import ru from './wave-ru.json'

/**
 * Wave: перевод текста, который в Remnawave вписан прямо в код по-английски
 * (всплывающие сообщения, ошибки сервера, часть подписей). Ключ — сама английская фраза,
 * перевод — в wave-ru.json. Нет перевода или язык не русский — фраза остаётся как есть.
 */
const RU: Record<string, string> = ru

const isRu = () => (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru')

export function wt(text: string): string {
    return isRu() ? (RU[text] ?? text) : text
}

function wtNode(value: ReactNode): ReactNode {
    return typeof value === 'string' ? wt(value) : value
}

/** Всплывающие сообщения: переводим заголовок и текст в одном месте, а не в сотне хуков. */
export function translateNotifications() {
    const { show, update } = notifications
    // Объект Mantine обычный (не заморожен), только в типах помечен readonly.
    Object.assign(notifications, {
        show: (data: Parameters<typeof show>[0]) =>
            show({ ...data, title: wtNode(data.title), message: wtNode(data.message) }),
        update: (data: Parameters<typeof update>[0]) =>
            update({ ...data, title: wtNode(data.title), message: wtNode(data.message) })
    })
}

/** Название страны на языке панели (код ISO, например «DE»). */
export function regionName(code: string, fallback: string): string {
    if (!isRu() || code === 'XX') return code === 'XX' && isRu() ? 'Неизвестно' : fallback
    try {
        return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) ?? fallback
    } catch {
        return fallback
    }
}

const UNITS_RU: Record<string, string> = {
    B: 'Б',
    KiB: 'КиБ',
    MiB: 'МиБ',
    GiB: 'ГиБ',
    TiB: 'ТиБ',
    PiB: 'ПиБ',
    kB: 'кБ',
    KB: 'КБ',
    MB: 'МБ',
    GB: 'ГБ',
    TB: 'ТБ',
    PB: 'ПБ',
    b: 'бит',
    Kb: 'Кбит',
    kb: 'кбит',
    Mb: 'Мбит',
    Gb: 'Гбит',
    Tb: 'Тбит'
}

/** Единицы размера и скорости на языке панели: «1.5 GiB» → «1.5 ГиБ», «/s» → «/с». */
export function wtUnits(value: string): string {
    if (!isRu()) return value
    return value.replace(/\b(B|KiB|MiB|GiB|TiB|PiB|kB|KB|MB|GB|TB|PB|b|Kb|kb|Mb|Gb|Tb)(\/s)?$/, (_, unit: string, perSecond?: string) =>
        `${UNITS_RU[unit] ?? unit}${perSecond ? '/с' : ''}`
    )
}

/** Миллисекунды: «12.5 ms» на языке панели. */
export const wtMs = (value: string): string => (isRu() ? `${value} мс` : `${value} ms`)
