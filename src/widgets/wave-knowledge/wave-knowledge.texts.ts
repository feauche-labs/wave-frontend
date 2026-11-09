import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { IconType } from 'react-icons'
import { TbFileImport, TbMessageChatbot, TbUser } from 'react-icons/tb'

import type { TKbSource } from '@shared/api/hooks/wave/wave-knowledge.hooks'

/** Wave: «База знаний» — подписи и форматы. */

export const KB_SOURCE: Record<TKbSource, { color: string; Icon: IconType; label: () => string }> =
    {
        assistant: {
            color: 'cyan',
            Icon: TbMessageChatbot,
            label: () => tr('Assistant', 'Ассистент')
        },
        import: {
            color: 'violet',
            Icon: TbFileImport,
            label: () => tr('From nodeservice', 'Из nodeservice')
        },
        owner: { color: 'gray', Icon: TbUser, label: () => tr('You', 'Вы') }
    }

/** Кто написал версию статьи — для истории. */
export const editedByText = (source: TKbSource): string =>
    source === 'assistant'
        ? tr('written by the assistant', 'писал ассистент')
        : source === 'import'
          ? tr('from nodeservice', 'из nodeservice')
          : tr('written by you', 'писали вы')

const locale = () => tr('en-US', 'ru-RU')

/** «сегодня, 14:05», «8 ноября»; год — только если не текущий. */
export function updatedText(iso: string): string {
    const date = new Date(iso)
    const now = new Date()
    const time = new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' })
    if (date.toDateString() === now.toDateString())
        return `${tr('today', 'сегодня')}, ${time.format(date)}`
    return new Intl.DateTimeFormat(locale(), {
        day: 'numeric',
        month: 'long',
        ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' })
    }).format(date)
}

/** «8 нояб., 21:14» — для истории версий. */
export const versionTimeText = (iso: string): string =>
    new Intl.DateTimeFormat(locale(), {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    }).format(new Date(iso))

export const clockText = (iso: string): string =>
    new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

const plural = (count: number, one: string, few: string, many: string) => {
    const tens = count % 100
    const units = count % 10
    if (tens > 10 && tens < 20) return many
    if (units === 1) return one
    if (units >= 2 && units <= 4) return few
    return many
}

/** «184 слова» / «184 words». */
export const wordsCount = (count: number): string =>
    `${count.toLocaleString(locale())} ${tr(
        count === 1 ? 'word' : 'words',
        plural(count, 'слово', 'слова', 'слов')
    )}`

/** «1 234 знака» / «1,234 characters». */
export const signsCount = (count: number): string =>
    `${count.toLocaleString(locale())} ${tr(
        count === 1 ? 'character' : 'characters',
        plural(count, 'знак', 'знака', 'знаков')
    )}`

/** «3 статьи» / «3 articles». */
export const articlesCount = (count: number): string =>
    `${count.toLocaleString(locale())} ${tr(
        count === 1 ? 'article' : 'articles',
        plural(count, 'статья', 'статьи', 'статей')
    )}`

/** «41 строки» — для отчёта переноса («из 41 строки»). */
export const rowsFrom = (count: number): string =>
    `${count.toLocaleString(locale())} ${tr(
        count === 1 ? 'row' : 'rows',
        plural(count, 'строки', 'строк', 'строк')
    )}`
