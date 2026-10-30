import i18n from 'i18next'

import { jsonDefaults } from '@shared/utils/setup-monaco/setup-monaco'

type DiagnosticsOptions = Parameters<typeof jsonDefaults.setDiagnosticsOptions>[0]
type JsonSchema = NonNullable<DiagnosticsOptions['schemas']>[number]
type SeverityOptions = Omit<DiagnosticsOptions, 'schemas'>

const DEFAULT_DIAGNOSTICS: SeverityOptions = {
    allowComments: false,
    enableSchemaRequest: true,
    schemaRequest: 'warning',
    validate: true
}

const registry = new Map<string, JsonSchema>()
let lastDiagnostics: SeverityOptions | undefined

// ── Wave: подсказки редактора (title / description) по-русски, если панель на русском ──────────
// Словарь большой (описания Xray и др.) — грузится отдельно, только когда открыт редактор.

const TEXT_KEYS = new Set([
    'title',
    'description',
    'markdownDescription',
    'errorMessage',
    'deprecationMessage'
])
const LIST_KEYS = new Set(['enumDescriptions', 'markdownEnumDescriptions'])

let ruDictionary: null | Record<string, string> = null
let loading: null | Promise<void> = null
const translatedCache = new WeakMap<object, unknown>()

const isRu = () => (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru')

function translateNode(node: unknown, dict: Record<string, string>): unknown {
    if (Array.isArray(node)) return node.map((item) => translateNode(item, dict))
    if (!node || typeof node !== 'object') return node
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(node)) {
        if (TEXT_KEYS.has(key) && typeof value === 'string') result[key] = dict[value] ?? value
        else if (LIST_KEYS.has(key) && Array.isArray(value))
            result[key] = value.map((item) =>
                typeof item === 'string' ? (dict[item] ?? item) : item
            )
        else result[key] = translateNode(value, dict)
    }
    return result
}

function translateSchema(schema: JsonSchema, dict: Record<string, string>): JsonSchema {
    const source = schema.schema as object | undefined
    if (!source) return schema
    let translated = translatedCache.get(source)
    if (!translated) {
        translated = translateNode(source, dict)
        translatedCache.set(source, translated)
    }
    return { ...schema, schema: translated as JsonSchema['schema'] }
}

function apply() {
    const dict = isRu() ? ruDictionary : null
    jsonDefaults.setDiagnosticsOptions({
        ...DEFAULT_DIAGNOSTICS,
        ...lastDiagnostics,
        schemas: [...registry.values()].map((schema) =>
            dict ? translateSchema(schema, dict) : schema
        )
    })
}

function ensureDictionary(): Promise<void> {
    if (ruDictionary || !isRu()) return Promise.resolve()
    loading ??= import('@shared/i18n/wave-ru-schemas.json').then((module) => {
        ruDictionary = module.default as Record<string, string>
        apply()
    })
    return loading
}

/** Для схем, которые идут мимо реестра (YAML-редактор Mihomo): вернуть схему с подсказками на языке панели. */
export async function translateSchemaDocument<T>(schema: T): Promise<T> {
    await ensureDictionary()
    if (!isRu() || !ruDictionary || !schema || typeof schema !== 'object') return schema
    return translateNode(schema, ruDictionary) as T
}

i18n.on('languageChanged', () => {
    void ensureDictionary()
    apply()
})

export const registerJsonSchema = (schema: JsonSchema, diagnostics?: SeverityOptions) => {
    registry.set(schema.uri, schema)
    lastDiagnostics = diagnostics
    void ensureDictionary()
    apply()
}
