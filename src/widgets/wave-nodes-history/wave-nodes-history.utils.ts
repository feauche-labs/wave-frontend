import i18n from 'i18next'

import { TWaveNodesHistoryRow } from '@shared/api/hooks/wave/wave-nodes-history.hooks'
import { wt } from '@shared/i18n/wave-translate'

/** Wave: показатели, часовые пояса и CSV для «Истории метрик» нод. */

export type TMetricKey =
    | 'load'
    | 'memPercent'
    | 'memTotal'
    | 'memUsed'
    | 'online'
    | 'rxBps'
    | 'txBps'
    | 'upPercent'

export interface IMetric {
    digits: number
    key: TMetricKey
    label: string
    unit: string
    /** Значение в единицах графика и CSV (сырые — байты и байт/с). */
    value: (row: TWaveNodesHistoryRow) => null | number
}

const GIB = 1024 ** 3
const toMbit = (bps: null | number) => (bps === null ? null : (bps * 8) / 1e6)
const toGib = (bytes: null | number) => (bytes === null ? null : bytes / GIB)

export const METRICS = (): IMetric[] => [
    {
        key: 'online',
        label: wt('Online users'),
        unit: '',
        digits: 0,
        value: (row) => row.online
    },
    {
        key: 'load',
        label: wt('Processor load'),
        unit: '%',
        digits: 1,
        value: (row) => row.load
    },
    {
        key: 'memPercent',
        label: wt('Memory used, %'),
        unit: '%',
        digits: 1,
        value: (row) => row.memPercent
    },
    {
        key: 'memUsed',
        label: wt('Memory used'),
        unit: wt('GiB'),
        digits: 2,
        value: (row) => toGib(row.memUsed)
    },
    {
        key: 'memTotal',
        label: wt('Memory total'),
        unit: wt('GiB'),
        digits: 2,
        value: (row) => toGib(row.memTotal)
    },
    {
        key: 'rxBps',
        label: wt('Incoming traffic'),
        unit: wt('Mbit/s'),
        digits: 2,
        value: (row) => toMbit(row.rxBps)
    },
    {
        key: 'txBps',
        label: wt('Outgoing traffic'),
        unit: wt('Mbit/s'),
        digits: 2,
        value: (row) => toMbit(row.txBps)
    },
    {
        key: 'upPercent',
        label: wt('Availability'),
        unit: '%',
        digits: 1,
        value: (row) => row.upPercent
    }
]

export const metricTitle = (metric: IMetric) =>
    metric.unit ? `${metric.label}, ${metric.unit}` : metric.label

// ——— Часовые пояса ———

export const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function zoneOptions(): { label: string; value: string }[] {
    const own = browserZone()
    const all =
        (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.(
            'timeZone'
        ) ?? []
    return [
        { value: own, label: `${own} · ${wt('this browser')}` },
        ...(own === 'UTC' ? [] : [{ value: 'UTC', label: 'UTC' }]),
        ...all
            .filter((zone) => zone !== own && zone !== 'UTC')
            .map((zone) => ({ value: zone, label: zone }))
    ]
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

/** Части даты «на часах» пояса: год, месяц, день, часы, минуты, секунды. */
function wallParts(time: number, zone: string): number[] {
    let format = partsFormatters.get(zone)
    if (!format) {
        format = new Intl.DateTimeFormat('en-GB', {
            timeZone: zone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        })
        partsFormatters.set(zone, format)
    }
    const parts = Object.fromEntries(
        format.formatToParts(new Date(time)).map((part) => [part.type, part.value])
    )
    return ['year', 'month', 'day', 'hour', 'minute', 'second'].map((key) => Number(parts[key]))
}

const pad = (value: number) => String(value).padStart(2, '0')

/** «2026-11-29 14:05:00» — время на часах пояса (так его ждёт поле даты Mantine). */
export function toWall(time: Date | number, zone: string): string {
    const [y, mo, d, h, mi, s] = wallParts(typeof time === 'number' ? time : time.getTime(), zone)
    return `${y}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(mi)}:${pad(s)}`
}

/** Обратно: время на часах пояса → момент времени. Учитывает переход на летнее время. */
export function fromWall(wall: string, zone: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(wall)
    if (!match) return null
    const [, y, mo, d, h, mi, s] = match.map(Number)
    const guess = Date.UTC(y, mo - 1, d, h, mi, s || 0)
    const offsetAt = (time: number) => {
        const [py, pmo, pd, ph, pmi, ps] = wallParts(time, zone)
        return Date.UTC(py, pmo - 1, pd, ph, pmi, ps) - time
    }
    let result = guess - offsetAt(guess)
    const second = offsetAt(result)
    if (guess - second !== result) result = guess - second
    return new Date(result)
}

/** Подпись времени на оси и в подсказках — в выбранном поясе. */
export function axisLabel(iso: string, zone: string, withDate: boolean): string {
    const [, mo, d, h, mi] = wallParts(Date.parse(iso), zone)
    return withDate ? `${pad(d)}.${pad(mo)} ${pad(h)}:${pad(mi)}` : `${pad(h)}:${pad(mi)}`
}

// ——— CSV ———

/** Поле CSV в кавычках; текст, похожий на формулу (=, +, -, @), — с апострофом, чтобы таблица его не выполнила. */
const csvField = (value: null | number | string, decimalComma = false) => {
    if (value === null || value === undefined) return '""'
    // Числа — без кавычек, иначе таблица считает их текстом; в русской — с запятой.
    if (typeof value === 'number')
        return decimalComma ? String(value).replace('.', ',') : String(value)
    let text = String(value)
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
}

export function buildCsv(
    rows: TWaveNodesHistoryRow[],
    nodeName: (uuid: string) => string,
    zone: string
): string {
    const metrics = METRICS()
    // Русский Excel ждёт «;» между полями и запятую в дробях — иначе всё попадёт в одну колонку.
    const ru = (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru')
    const sep = ru ? ';' : ','
    const field = (value: null | number | string) => csvField(value, ru)
    const header = [
        `${wt('Time')} (${zone})`,
        wt('Node'),
        wt('Node UUID'),
        ...metrics.map(metricTitle)
    ]
    const sorted = [...rows].sort(
        (a, b) =>
            a.at.localeCompare(b.at) || nodeName(a.nodeUuid).localeCompare(nodeName(b.nodeUuid))
    )
    const lines = sorted.map((row) =>
        [
            toWall(Date.parse(row.at), zone).slice(0, 16),
            nodeName(row.nodeUuid),
            row.nodeUuid,
            ...metrics.map((metric) => {
                const value = metric.value(row)
                return value === null ? null : Number(value.toFixed(metric.digits))
            })
        ]
            .map(field)
            .join(sep)
    )
    // BOM — чтобы Excel узнал UTF-8 и не испортил русские имена нод.
    return `﻿${[header.map(field).join(sep), ...lines].join('\r\n')}`
}

export function downloadText(text: string, fileName: string, type: string) {
    const url = URL.createObjectURL(new Blob([text], { type }))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
