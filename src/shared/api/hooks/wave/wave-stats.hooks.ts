import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'

/** Wave: статистика главной — «Сейчас», «Статистика» за период, «Ёмкость». */

const n = z.number().nullable()

const nowSchema = z.object({
    at: z.string(),
    bucketSeconds: z.number(),
    loadPerCore: n,
    memory: z.object({ used: n, total: n }),
    nodes: z.object({
        total: z.number(),
        connected: z.number(),
        disabled: z.number(),
        maintenance: z.number(),
        failing: z.number()
    }),
    maintenanceNodes: z.array(
        z.object({ uuid: z.string(), name: z.string(), until: z.string().nullable() })
    ),
    online: z.object({
        now: n,
        typical: z.object({ low: z.number(), high: z.number() }).nullable()
    }),
    series: z.array(z.object({ t: z.string(), online: n, rxBps: n, txBps: n, memPercent: n })),
    /** Скорость сейчас, трафик с полуночи и вчера с полуночи до этого же часа (пояс панели). */
    traffic: z.object({ rxBps: n, txBps: n, today: n, yesterday: n })
})

const window = z.object({ from: z.number(), to: z.number() }).nullable()

const statsSchema = z.object({
    days: z.number(),
    from: z.string(),
    to: z.string(),
    timeZone: z.string(),
    collectedSince: z.string().nullable(),
    traffic: z.object({
        total: n,
        /** Тот же срок раньше — для «+12 % к прошлой неделе». */
        previous: n,
        days: z.array(
            z.object({
                date: z.string(),
                total: z.number(),
                nodes: z.record(z.string(), z.number()),
                from: z.string(),
                to: z.string(),
                partial: z.boolean()
            })
        ),
        /** По часам — только за сутки. */
        hours: z.array(
            z.object({ t: z.string(), total: z.number(), nodes: z.record(z.string(), z.number()) })
        )
    }),
    online: z.object({
        peak: n,
        peakAt: z.string().nullable(),
        average: n,
        minimum: n,
        bucketSeconds: z.number(),
        series: z.array(z.object({ t: z.string(), v: n })),
        /** Тот же срок раньше по тем же корзинам; пусто — замеров тогда ещё не было. */
        previous: z.array(n),
        /** Онлайн каждой ноды по тем же корзинам — только за сутки. */
        byNode: z.array(z.object({ uuid: z.string(), values: z.array(n) }))
    }),
    heatmap: z.object({
        cells: z.array(z.array(n)),
        days: z.number(),
        peak: window,
        quiet: window
    }),
    incidents: z.object({ count: z.number(), downtimeMs: z.number() }),
    paid: z.object({ rubMinor: z.number(), payments: z.number() }),
    nodes: z.array(
        z.object({
            uuid: z.string(),
            name: z.string(),
            countryCode: z.string(),
            disabled: z.boolean(),
            traffic: n,
            share: n,
            peakOnline: n,
            uptime: n,
            incidents: z.number()
        })
    )
})

const resource = z.enum(['cpu', 'ram', 'channel'])

const capacitySchema = z.object({
    calculatedAt: z.string(),
    days: z.number(),
    limits: z.object({ cpu: z.number(), ram: z.number(), channel: z.number() }),
    rows: z.array(
        z.object({
            uuid: z.string(),
            name: z.string(),
            countryCode: z.string(),
            cores: n,
            channelMbps: n,
            peakOnline: n,
            cpu: n,
            ram: n,
            channel: n,
            extra: n,
            bottleneck: resource.nullable(),
            preliminary: z.boolean(),
            skipped: z.enum(['disabled', 'idle', 'collecting']).nullable(),
            days: z.number()
        })
    )
})

export type TWaveStatsNow = z.infer<typeof nowSchema>
export type TWaveStats = z.infer<typeof statsSchema>
export type TWaveCapacity = z.infer<typeof capacitySchema>
export type TWaveCapacityRow = TWaveCapacity['rows'][number]
export type TWaveCapacityResource = z.infer<typeof resource>

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export const WAVE_CAPACITY_KEY = ['wave', 'stats', 'capacity'] as const

export function useGetWaveStatsNow(period: '1h' | '24h') {
    return useQuery({
        queryKey: ['wave', 'stats', 'now', period],
        queryFn: () =>
            call(() => instance.get('/api/wave/stats/now', { params: { period } }), nowSchema),
        placeholderData: keepPreviousData,
        refetchInterval: 30_000
    })
}

export function useGetWaveStats(days: 1 | 7 | 30) {
    return useQuery({
        queryKey: ['wave', 'stats', 'period', days],
        queryFn: () =>
            call(() => instance.get('/api/wave/stats/period', { params: { days } }), statsSchema),
        placeholderData: keepPreviousData,
        refetchInterval: 60_000
    })
}

export function useGetWaveCapacity() {
    return useQuery({
        queryKey: WAVE_CAPACITY_KEY,
        queryFn: () => call(() => instance.get('/api/wave/stats/capacity'), capacitySchema),
        refetchInterval: 5 * 60_000
    })
}
