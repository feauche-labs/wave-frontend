import { CreateInfraProviderCommand, UpdateInfraProviderCommand } from '@remnawave/backend-contract'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'
import { queryClient } from '../../query-client'

/**
 * Wave: биллинг как в nodeservice — что и когда оплачивать (серверы, аренда, домены, сертификаты), продления,
 * история, итоги и прогноз в рублях по курсу ЦБ. Деньги — целые копейки/центы (amountMinor).
 */

export const WAVE_BILLING_KINDS = ['server', 'rent', 'domain', 'cert', 'other'] as const
export const WAVE_BILLING_CURRENCIES = ['RUB', 'USD', 'EUR'] as const
export const WAVE_BILLING_UNITS = ['day', 'week', 'month', 'year', 'once'] as const

const kindSchema = z.enum(WAVE_BILLING_KINDS)
const currencySchema = z.enum(WAVE_BILLING_CURRENCIES)
const unitSchema = z.enum(WAVE_BILLING_UNITS)
const dueSchema = z.enum(['overdue', 'today', 'soon', 'ok', 'archived'])

const providerSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    faviconLink: z.string().nullable(),
    loginUrl: z.string().nullable()
})

const itemSchema = z.object({
    id: z.string(),
    kind: kindSchema,
    title: z.string(),
    providerUuid: z.string().nullable(),
    provider: providerSchema.nullable(),
    nodes: z.array(z.object({ uuid: z.string(), name: z.string(), exists: z.boolean() })),
    domain: z.string().nullable(),
    amountMinor: z.number(),
    currency: currencySchema,
    periodUnit: unitSchema,
    periodCount: z.number(),
    paidUntil: z.string(),
    billingDay: z.number().nullable(),
    billingTimeZone: z.string(),
    autoCharge: z.boolean(),
    remindDays: z.number().nullable(),
    note: z.string().nullable(),
    archivedAt: z.string().nullable(),
    createdAt: z.string(),
    dueState: dueSchema,
    amountRubTodayMinor: z.number().nullable()
})

const paymentSchema = z.object({
    id: z.string(),
    itemId: z.string(),
    paidAt: z.string(),
    counted: z.boolean(),
    amountMinor: z.number(),
    currency: currencySchema,
    rate: z.number(),
    amountRubMinor: z.number(),
    extendedFrom: z.string(),
    extendedTo: z.string(),
    actor: z.string().nullable(),
    undoable: z.boolean()
})

const totalSchema = z.object({
    spentRubMinor: z.number(),
    payments: z.number(),
    byCurrency: z.array(z.object({ currency: currencySchema, amountMinor: z.number() })),
    expectedRubMinor: z.number(),
    from: z.string(),
    to: z.string()
})

const summarySchema = z.object({
    day: totalSchema,
    week: totalSchema,
    month: totalSchema,
    year: totalSchema,
    overdue: z.number(),
    dueToday: z.number(),
    next: z
        .object({
            itemId: z.string(),
            title: z.string(),
            paidUntil: z.string(),
            amountMinor: z.number(),
            currency: currencySchema
        })
        .nullable(),
    rates: z.object({
        USD: z.number().nullable(),
        EUR: z.number().nullable(),
        date: z.string().nullable(),
        fetchedAt: z.string().nullable(),
        failing: z.boolean().optional()
    }),
    counts: z
        .object({
            active: z.number(),
            archived: z.number(),
            byKind: z.record(z.string(), z.number())
        })
        .optional()
})

const forecastItemSchema = z.object({
    itemId: z.string(),
    title: z.string(),
    provider: z.string().nullable(),
    date: z.string(),
    overdue: z.boolean(),
    amountMinor: z.number(),
    currency: currencySchema,
    rubMinor: z.number().nullable(),
    auto: z.boolean()
})

const forecastSchema = z.object({
    next7: z.object({ rubMinor: z.number(), count: z.number() }),
    next30: z.object({ rubMinor: z.number(), count: z.number(), auto: z.number() }),
    restOfYear: z.object({ rubMinor: z.number(), months: z.number() }),
    perYearRubMinor: z.number(),
    first: forecastItemSchema.nullable(),
    weeks: z.array(
        z.object({
            from: z.string(),
            to: z.string(),
            rubMinor: z.number(),
            items: z.array(forecastItemSchema)
        })
    ),
    months: z.array(
        z.object({
            year: z.number(),
            month: z.number(),
            paidRubMinor: z.number(),
            forecastRubMinor: z.number()
        })
    ),
    rateMissing: z.boolean()
})

const statsSchema = z.object({
    period: z.enum(['day', 'week', 'month', 'year']),
    total: totalSchema,
    byProvider: z.array(
        z.object({ providerUuid: z.string().nullable(), name: z.string(), rubMinor: z.number() })
    ),
    byKind: z.array(z.object({ kind: kindSchema, rubMinor: z.number() })),
    months: z.array(z.object({ month: z.number(), byKind: z.record(z.string(), z.number()) }))
})

const providerRowSchema = providerSchema.extend({
    nodes: z.array(z.object({ uuid: z.string(), name: z.string(), countryCode: z.string() })),
    items: z.number(),
    note: z.string().nullable()
})

const providerIconSchema = z.object({
    dataUrl: z.string().nullable(),
    sourceUrl: z.string().nullable(),
    manual: z.boolean(),
    pending: z.boolean(),
    reason: z.string().nullable()
})

const iconPreviewSchema = z.object({
    iconDataUrl: z.string().nullable(),
    sourceUrl: z.string().nullable(),
    reason: z.string().nullable()
})

export type TWaveProviderIcon = z.infer<typeof providerIconSchema>
export type TWaveProviderIconPreview = z.infer<typeof iconPreviewSchema>

export type TWaveBillingKind = z.infer<typeof kindSchema>
export type TWaveBillingCurrency = z.infer<typeof currencySchema>
export type TWaveBillingUnit = z.infer<typeof unitSchema>
export type TWaveBillingDue = z.infer<typeof dueSchema>
export type TWaveBillingItem = z.infer<typeof itemSchema>
export type TWaveBillingPayment = z.infer<typeof paymentSchema>
export type TWaveBillingTotal = z.infer<typeof totalSchema>
export type TWaveBillingSummary = z.infer<typeof summarySchema>
export type TWaveBillingForecast = z.infer<typeof forecastSchema>
export type TWaveBillingStats = z.infer<typeof statsSchema>
export type TWaveBillingStatPeriod = TWaveBillingStats['period']
export type TWaveBillingProvider = z.infer<typeof providerRowSchema>

export interface IWaveBillingUpsert {
    amount: number
    autoCharge: boolean
    currency: TWaveBillingCurrency
    domain: null | string
    kind: TWaveBillingKind
    nodeUuids: string[]
    note: null | string
    paidUntil: string
    periodCount: number
    periodUnit: TWaveBillingUnit
    providerUuid: null | string
    remindDays: null | number
    title: string
}

export interface IWaveBillingExtend {
    amount?: number
    count: boolean
    days?: number
    period?: boolean
    until?: string
}

export const WAVE_BILLING_KEY = ['wave', 'billing'] as const

/** Часовой пояс браузера: «сегодня», «неделя», «месяц» в итогах — по календарю администратора. */
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const call = async <T>(request: () => Promise<{ data: unknown }>, schema: z.ZodType<T>) => {
    try {
        const { data } = await request()
        return z.object({ response: schema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}

export function useGetWaveBillingItems(archived: boolean) {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'items', archived],
        queryFn: () =>
            call(
                () =>
                    instance.get('/api/wave/billing/items', {
                        params: { archived: archived ? 1 : 0 }
                    }),
                z.object({ items: z.array(itemSchema) })
            ),
        refetchInterval: 60_000
    })
}

export function useGetWaveBillingSummary() {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'summary'],
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/summary', { params: { tz: tz() } }),
                summarySchema
            ),
        refetchInterval: 60_000
    })
}

export function useGetWaveBillingForecast() {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'forecast'],
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/forecast', { params: { tz: tz() } }),
                forecastSchema
            )
    })
}

export function useGetWaveBillingStats(period: TWaveBillingStatPeriod) {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'stats', period],
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/stats', { params: { period, tz: tz() } }),
                statsSchema
            ),
        placeholderData: keepPreviousData
    })
}

export function useGetWaveBillingPayments(itemId: null | string) {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'payments', itemId],
        enabled: itemId !== null,
        queryFn: () =>
            call(
                () => instance.get(`/api/wave/billing/items/${itemId}/payments`),
                z.object({ items: z.array(paymentSchema) })
            )
    })
}

export function useGetWaveBillingProviders() {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'providers'],
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/providers'),
                z.object({ items: z.array(providerRowSchema) })
            )
    })
}

export function useGetWaveBillingImport() {
    return useQuery({
        queryKey: [...WAVE_BILLING_KEY, 'import'],
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/import'),
                z.object({ available: z.number() })
            )
    })
}

export const WAVE_PROVIDER_ICONS_KEY = [...WAVE_BILLING_KEY, 'provider-icons'] as const

/** Иконки провайдеров (панель сама берёт их с сайта); пока какие-то ищутся — перечитываем. */
export function useGetWaveProviderIcons() {
    return useQuery({
        queryKey: WAVE_PROVIDER_ICONS_KEY,
        queryFn: () =>
            call(
                () => instance.get('/api/wave/billing/providers/icons'),
                z.object({ items: z.record(z.string(), providerIconSchema) })
            ),
        staleTime: 60_000,
        refetchInterval: (query) =>
            Object.values(query.state.data?.items ?? {}).some((icon) => icon.pending)
                ? 3_000
                : false
    })
}

/** «hetzner.com» → «https://hetzner.com/». */
export function normalizeSiteUrl(value: string): null | string {
    const raw = value.trim()
    if (!raw) return null
    try {
        return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).href
    } catch {
        return null
    }
}

/** После любой правки — перечитать всё о биллинге (списки, итоги, прогноз, историю). */
const refresh = () => queryClient.invalidateQueries({ queryKey: WAVE_BILLING_KEY })

export const waveBilling = {
    save: async (id: null | string, body: IWaveBillingUpsert) => {
        const item = await call(
            () =>
                id
                    ? instance.put(`/api/wave/billing/items/${id}`, body)
                    : instance.post('/api/wave/billing/items', body),
            itemSchema
        )
        void refresh()
        return item
    },
    remove: async (id: string) => {
        await call(() => instance.delete(`/api/wave/billing/items/${id}`), z.unknown())
        void refresh()
    },
    archive: async (id: string, archived: boolean) => {
        const item = await call(
            () => instance.post(`/api/wave/billing/items/${id}/archive`, { archived }),
            itemSchema
        )
        void refresh()
        return item
    },
    extend: async (id: string, body: IWaveBillingExtend) => {
        const result = await call(
            () => instance.post(`/api/wave/billing/items/${id}/extend`, body),
            z.object({ item: itemSchema, payment: paymentSchema })
        )
        void refresh()
        return result
    },
    updatePayment: async (id: string, body: { amount?: number; paidAt?: string }) => {
        const payment = await call(
            () => instance.patch(`/api/wave/billing/payments/${id}`, body),
            paymentSchema
        )
        void refresh()
        return payment
    },
    undoPayment: async (id: string) => {
        const { item } = await call(
            () => instance.delete(`/api/wave/billing/payments/${id}`),
            z.object({ item: itemSchema })
        )
        void refresh()
        return item
    },
    importFromNodes: async () => {
        const result = await call(
            () => instance.post('/api/wave/billing/import'),
            z.object({ imported: z.number() })
        )
        void refresh()
        return result
    },
    previewProviderIcon: (siteUrl: string, iconUrl: null | string) =>
        call(
            () => instance.post('/api/wave/billing/providers/icon-preview', { siteUrl, iconUrl }),
            iconPreviewSchema
        ),
    refreshProviderIcon: async (uuid: string, iconUrl: null | string) => {
        const icon = await call(
            () => instance.post(`/api/wave/billing/providers/${uuid}/icon`, { iconUrl }),
            providerIconSchema
        )
        void queryClient.invalidateQueries({ queryKey: WAVE_PROVIDER_ICONS_KEY })
        return icon
    },
    /** Провайдер в Ремне: сайт — и ссылка на кабинет, и откуда брать значок (как в nodeservice). */
    createProvider: async (name: string, site: string) => {
        const created = await call(
            () =>
                instance.post(CreateInfraProviderCommand.url, {
                    name,
                    faviconLink: site,
                    loginUrl: site
                }),
            z.object({ uuid: z.string() }).passthrough()
        )
        return created.uuid
    },
    updateProvider: async (uuid: string, name: string, site: null | string) => {
        await call(
            () =>
                instance.patch(UpdateInfraProviderCommand.url, {
                    uuid,
                    name,
                    faviconLink: site,
                    loginUrl: site
                }),
            z.unknown()
        )
    },
    saveProviderNote: async (uuid: string, note: null | string) => {
        await call(
            () => instance.put(`/api/wave/billing/providers/${uuid}/note`, { note }),
            z.unknown()
        )
        void refresh()
    }
}
