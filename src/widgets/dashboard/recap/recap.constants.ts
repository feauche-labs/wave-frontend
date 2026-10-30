// Wave: подписи — ключи перевода (раздел recap в public/locales), язык — как у панели.
export const SWATCHES = [
    'rgb(21, 170, 191)',
    'rgb(167, 139, 250)',
    'rgb(56, 189, 248)',
    'rgb(251, 146, 60)',
    'rgb(52, 211, 153)',
    'rgb(244, 114, 182)',
    'rgb(250, 204, 21)',
    'rgb(239, 68, 68)',
    'rgb(45, 212, 191)',
    'rgb(192, 132, 252)',
    'rgb(251, 191, 36)',
    'rgb(74, 222, 128)',
    'rgb(249, 115, 22)',
    'rgb(236, 72, 153)',
    'rgb(99, 102, 241)',
    'rgb(14, 165, 233)'
]

export type CardSection = 'infra' | 'month' | 'stats'

export const CARD_SECTIONS = [
    { labelKey: 'recap.sections.stats', value: 'stats' },
    { labelKey: 'recap.sections.month', value: 'month' },
    { labelKey: 'recap.sections.infra', value: 'infra' }
] as const satisfies readonly { labelKey: string; value: CardSection }[]

export const DEFAULT_SECTIONS: CardSection[] = ['stats', 'month', 'infra']

export type BgStyle = 'dots' | 'gradient' | 'grid' | 'solid'

export const BG_STYLES = [
    { labelKey: 'recap.background.solid', value: 'solid' },
    { labelKey: 'recap.background.gradient', value: 'gradient' },
    { labelKey: 'recap.background.dots', value: 'dots' },
    { labelKey: 'recap.background.grid', value: 'grid' }
] as const satisfies readonly { labelKey: string; value: BgStyle }[]

export type MaskableField =
    | 'countries'
    | 'cpuCores'
    | 'monthTraffic'
    | 'monthUsers'
    | 'nodes'
    | 'ram'
    | 'totalTraffic'
    | 'totalUsers'

export const MASKABLE_FIELDS = [
    { labelKey: 'recap.fields.totalUsers', value: 'totalUsers' },
    { labelKey: 'recap.fields.nodes', value: 'nodes' },
    { labelKey: 'recap.fields.totalTraffic', value: 'totalTraffic' },
    { labelKey: 'recap.fields.monthUsers', value: 'monthUsers' },
    { labelKey: 'recap.fields.monthTraffic', value: 'monthTraffic' },
    { labelKey: 'recap.fields.countries', value: 'countries' },
    { labelKey: 'recap.fields.cpuCores', value: 'cpuCores' },
    { labelKey: 'recap.fields.ram', value: 'ram' }
] as const satisfies readonly { labelKey: string; value: MaskableField }[]
