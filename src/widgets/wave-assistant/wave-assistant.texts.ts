import { tr } from '@widgets/wave-billing/wave-billing.texts'

import type {
    TAssistantMessage,
    TAssistantProviderKey
} from '@shared/api/hooks/wave/wave-assistant.hooks'

/** Wave: ассистент — тексты и подсчёты для чата и настроек. */

const isRu = () => tr('en', 'ru') === 'ru'

const numberFormat = (value: number, digits: number) =>
    new Intl.NumberFormat(isRu() ? 'ru-RU' : 'en-US', { maximumFractionDigits: digits }).format(
        value
    )

/** «12 740 токенов»: число с пробелами и слово в нужной форме. */
function tokensText(count: number): string {
    const number = numberFormat(count, 0)
    if (!isRu()) return `${number} ${count === 1 ? 'token' : 'tokens'}`
    const tail = count % 10
    const tens = count % 100
    const word =
        tail === 1 && tens !== 11
            ? 'токен'
            : tail >= 2 && tail <= 4 && (tens < 12 || tens > 14)
              ? 'токена'
              : 'токенов'
    return `${number} ${word}`
}

/**
 * Во что обошёлся ответ: токены, в скобках сумма — «12 740 токенов (7,67 ₽)», примерная — «(≈ 5,72 ₽)»; zveno ещё
 * считает точную — «(считаю сумму…)». Без суммы (подписка) — только токены.
 */
export function costText(extra: TAssistantMessage['extra']): null | string {
    const usage = extra.usage
    const tokens =
        usage && (usage.input || usage.output) ? tokensText(usage.input + usage.output) : null
    const cost = extra.cost
    const money = cost
        ? `${cost.estimate ? '≈ ' : ''}${numberFormat(cost.amount, cost.amount < 0.1 ? 3 : cost.amount < 10 ? 2 : 1)} ${cost.currency === 'RUB' ? '₽' : '$'}`
        : extra.costPending
          ? tr('counting the cost…', 'считаю сумму…')
          : null
    if (tokens && money) return `${tokens} (${money})`
    return tokens ?? money
}

/** «посмотрел 4 места» — для свёрнутого хода ответа. */
export function placesText(count: number): string {
    if (!isRu()) return `looked at ${count} ${count === 1 ? 'place' : 'places'}`
    const tail = count % 10
    const tens = count % 100
    const word =
        tail === 1 && tens !== 11
            ? 'место'
            : tail >= 2 && tail <= 4 && (tens < 12 || tens > 14)
              ? 'места'
              : 'мест'
    return `посмотрел ${count} ${word}`
}

interface IBalanceLike {
    amount: number
    currency: 'RUB' | 'USD'
    kind: string
}

/** Деньги — всегда с копейками и центами: «48,20 ₽», «4,20 $». */
const moneyText = (balance: IBalanceLike) =>
    `${new Intl.NumberFormat(isRu() ? 'ru-RU' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(balance.amount)} ${balance.currency === 'RUB' ? '₽' : '$'}`

export function balanceText(balance: IBalanceLike): string {
    const amount = moneyText(balance)
    if (balance.kind === 'remaining')
        return tr(`Key limit left: ${amount}`, `Осталось по лимиту ключа: ${amount}`)
    if (balance.kind === 'spent')
        return tr(`Spent: ${amount} (no key limit)`, `Потрачено: ${amount} (лимит ключа не задан)`)
    return tr(`Balance: ${amount}`, `Баланс: ${amount}`)
}

/** Коротко — для меню моделей в чате: просто сумма, а у OpenRouter — что это за сумма. */
export function balanceShort(balance: IBalanceLike): string {
    const amount = moneyText(balance)
    if (balance.kind === 'remaining')
        return tr(`${amount} left on the key`, `осталось по ключу ${amount}`)
    if (balance.kind === 'spent') return tr(`spent ${amount}`, `потрачено ${amount}`)
    return amount
}

/** Денег мало: меньше 100 ₽ или 1 $. Потраченное — не остаток, его не подсвечиваем. */
export const balanceLow = (balance: IBalanceLike) =>
    balance.kind !== 'spent' && balance.amount < (balance.currency === 'RUB' ? 100 : 1)

/** Подсказка к сумме OpenRouter: по обычному ключу он не сообщает, сколько денег на счёте. */
export function balanceHint(balance: IBalanceLike): string | undefined {
    if (balance.kind === 'remaining')
        return tr(
            'What is left within the key limit. OpenRouter does not report the account balance for a regular key',
            'Сколько осталось в пределах лимита ключа. Деньги на счёте OpenRouter по обычному ключу не сообщает'
        )
    if (balance.kind === 'spent')
        return tr(
            'The key has no limit, so this is how much it has spent. OpenRouter does not report the account balance for a regular key',
            'У ключа нет лимита — это сколько он потратил. Деньги на счёте OpenRouter по обычному ключу не сообщает'
        )
    return undefined
}

export type TDayGroup = 'earlier' | 'today' | 'yesterday'

export function dayGroup(iso: string, now = new Date()): TDayGroup {
    const day = new Date(iso)
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    if (day.getTime() >= start) return 'today'
    if (day.getTime() >= start - 24 * 60 * 60 * 1000) return 'yesterday'
    return 'earlier'
}

export const dayGroupLabel = (group: TDayGroup) =>
    group === 'today'
        ? tr('Today', 'Сегодня')
        : group === 'yesterday'
          ? tr('Yesterday', 'Вчера')
          : tr('Earlier', 'Раньше')

export function shortWhen(iso: string): string {
    const date = new Date(iso)
    const group = dayGroup(iso)
    if (group !== 'earlier')
        return date.toLocaleTimeString(isRu() ? 'ru-RU' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit'
        })
    return date.toLocaleDateString(isRu() ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long' })
}

export const generalSuggestions = () => [
    tr('What needs attention right now?', 'Что сейчас требует внимания?'),
    tr('Which nodes are due for payment soon?', 'Какие ноды скоро оплачивать?'),
    tr('Why is a node offline?', 'Почему нода не на связи?'),
    tr('What changed in the last day?', 'Что изменилось за сутки?')
]

export const contextSuggestions = (kind: 'event' | 'node') =>
    kind === 'node'
        ? [
              tr('What is going on with this node?', 'Что с этой нодой?'),
              tr('Why did the online drop?', 'Почему упал онлайн?'),
              tr('What should I check?', 'Что стоит проверить?')
          ]
        : [
              tr('Why did this happen?', 'Почему это случилось?'),
              tr('What should I do now?', 'Что сделать сейчас?'),
              tr('Is it a block or the server?', 'Это блокировка или сервер?')
          ]

export const PROVIDER_COLOR: Record<TAssistantProviderKey, string> = {
    openai: 'gray',
    anthropic: 'orange',
    openrouter: 'indigo',
    zveno: 'teal',
    gptunnel: 'violet'
}

export const providerNote = (key: TAssistantProviderKey) =>
    ({
        openai: tr(
            'ChatGPT subscription (Plus, Pro) or a key. GPT models',
            'Подписка ChatGPT (Plus, Pro) или ключ. Модели GPT'
        ),
        anthropic: tr('Key. Claude models', 'Ключ. Модели Claude'),
        openrouter: tr(
            'Hundreds of models with one key. Paid by card or crypto',
            'Сотни моделей по одному ключу. Оплата картой или криптовалютой'
        ),
        zveno: tr(
            'Claude, GPT, Gemini with one key. Paid in rubles',
            'Claude, GPT, Gemini по одному ключу. Оплата в рублях'
        ),
        gptunnel: tr(
            'Claude, GPT, Gemini with one key. Paid in rubles',
            'Claude, GPT, Gemini по одному ключу. Оплата в рублях'
        )
    })[key]

/** Что знает ассистент сразу — коротко (полностью — в подсказке модели на сервере). */
export const builtinKnowledge = () => [
    tr(
        'BS — whitelist server: when mobile internet is shut down in Russia, only whitelisted addresses work',
        'БС — сервер белого списка: когда в России глушат мобильный интернет, работают только адреса из списка'
    ),
    tr(
        'TSPU — operator equipment that filters and blocks traffic in Russia',
        'ТСПУ — оборудование операторов, которым в России фильтруют и блокируют трафик'
    ),
    tr(
        'DPI — traffic analysis by which TSPU recognizes VPN',
        'DPI — разбор трафика, по которому ТСПУ узнаёт VPN'
    ),
    tr(
        'Bridge, entry and exit — a server in Russia through which traffic goes to the node abroad',
        'Мост, вход и выход — сервер в России, через который трафик идёт к ноде за границей'
    ),
    tr(
        'Reality and SNI — disguising VPN as a regular website',
        'Reality и SNI — маскировка VPN под обычный сайт'
    ),
    tr(
        'Check-Host, DPI Checker, BS Checker — outside checks and what each one shows',
        'Check-Host, DPI Checker, BS Checker — проверки снаружи и что каждая показывает'
    ),
    tr(
        'Reserve IP — a spare node address in case of a block',
        'Резервный IP — запасной адрес ноды на случай блокировки'
    ),
    tr(
        'Node, host, profile, squad, subscription — how Remnawave is built',
        'Нода, хост, профиль, сквад, подписка — как устроена Remnawave'
    )
]
