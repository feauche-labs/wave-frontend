import { tr } from '@widgets/wave-billing/wave-billing.texts'

/**
 * Wave: «База знаний» — кнопки над текстом статьи, как в nodeservice, по выделению. Заголовок и список ставятся в
 * начало строк; жирный и курсив — вокруг выделения; команда, таблица, «Внимание», «Совет», «Заметка» и линия —
 * отдельным абзацем.
 */

export type TKbFormat =
    | 'bold'
    | 'code'
    | 'h2'
    | 'h3'
    | 'hr'
    | 'italic'
    | 'link'
    | 'note'
    | 'ol'
    | 'table'
    | 'tip'
    | 'ul'
    | 'warning'

export interface IKbFormatResult {
    end: number
    start: number
    value: string
}

const LINE_PREFIX = { h2: '## ', h3: '### ', ul: '- ' } as const
const LINE_PLACEHOLDER = {
    h2: () => tr('Heading', 'Заголовок'),
    h3: () => tr('Subheading', 'Подзаголовок'),
    ol: () => tr('Item', 'Пункт'),
    ul: () => tr('Item', 'Пункт')
} as const
const ANY_LINE_PREFIX = /^(#{1,6}[ \t]+|[-*+][ \t]+|\d+\.[ \t]+|>[ \t]?)/
const COLUMN = () => tr('Column 1', 'Колонка 1')
const TABLE = () =>
    tr(
        '| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |',
        '| Колонка 1 | Колонка 2 |\n| --- | --- |\n| Значение | Значение |'
    )
const CALLOUT = { note: 'NOTE', tip: 'TIP', warning: 'WARNING' } as const
const CALLOUT_TEXT = {
    note: () => tr('Note', 'Заметка'),
    tip: () => tr('Tip', 'Совет'),
    warning: () => tr('What must not be missed', 'Что важно не пропустить')
} as const

function wrap(value: string, start: number, end: number, mark: string): IKbFormatResult {
    const selected = value.slice(start, end)
    const isMarked = (text: string) =>
        text.length >= mark.length * 2 &&
        text.startsWith(mark) &&
        text.endsWith(mark) &&
        !(mark === '*' && text.startsWith('**'))
    if (isMarked(selected)) {
        const inner = selected.slice(mark.length, selected.length - mark.length)
        return {
            value: value.slice(0, start) + inner + value.slice(end),
            start,
            end: start + inner.length
        }
    }
    const around =
        start >= mark.length &&
        value.slice(start - mark.length, start) === mark &&
        value.slice(end, end + mark.length) === mark &&
        !(mark === '*' && (value[start - 2] === '*' || value[end + 1] === '*'))
    if (around)
        return {
            value: value.slice(0, start - mark.length) + selected + value.slice(end + mark.length),
            start: start - mark.length,
            end: end - mark.length
        }
    const text = selected || tr('text', 'текст')
    return {
        value: value.slice(0, start) + mark + text + mark + value.slice(end),
        start: start + mark.length,
        end: start + mark.length + text.length
    }
}

function linePrefix(
    value: string,
    start: number,
    end: number,
    action: 'h2' | 'h3' | 'ol' | 'ul'
): IKbFormatResult {
    const lineStart = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1
    const realEnd = end > start && value[end - 1] === '\n' ? end - 1 : end
    const newline = value.indexOf('\n', realEnd)
    const lineEnd = newline === -1 ? value.length : newline
    const block = value.slice(lineStart, lineEnd)
    const lines = block.split('\n')
    const filled = lines.filter((line) => line.trim() !== '')

    if (filled.length === 0) {
        const prefix = action === 'ol' ? '1. ' : LINE_PREFIX[action]
        const text = prefix + LINE_PLACEHOLDER[action]()
        return {
            value: value.slice(0, lineStart) + text + value.slice(lineEnd),
            start: lineStart + prefix.length,
            end: lineStart + text.length
        }
    }

    const has = (line: string) =>
        action === 'ol' ? /^\d+\.[ \t]/.test(line) : line.startsWith(LINE_PREFIX[action])
    const remove = filled.every(has)
    let number = 0
    const next = lines
        .map((line) => {
            if (line.trim() === '') return line
            const bare = line.replace(ANY_LINE_PREFIX, '')
            if (remove) return bare
            number += 1
            return (action === 'ol' ? `${number}. ` : LINE_PREFIX[action]) + bare
        })
        .join('\n')
    const result = value.slice(0, lineStart) + next + value.slice(lineEnd)
    if (start === end) {
        const caret = Math.max(lineStart, start + (next.length - block.length))
        return { value: result, start: caret, end: caret }
    }
    return { value: result, start: lineStart, end: lineStart + next.length }
}

/** Блок отдельным абзацем: пустая строка до и после, чтобы разметка не слиплась с соседним текстом. */
function insertBlock(value: string, start: number, end: number, block: string) {
    const before = value.slice(0, start)
    const after = value.slice(end)
    const lead =
        before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
    const tail = after.startsWith('\n\n')
        ? ''
        : after.startsWith('\n')
          ? '\n'
          : after === ''
            ? '\n'
            : '\n\n'
    return { value: before + lead + block + tail + after, at: before.length + lead.length }
}

export function applyKbFormat(
    action: TKbFormat,
    value: string,
    start: number,
    end: number
): IKbFormatResult {
    switch (action) {
        case 'bold':
            return wrap(value, start, end, '**')
        case 'italic':
            return wrap(value, start, end, '*')
        case 'h2':
        case 'h3':
        case 'ol':
        case 'ul':
            return linePrefix(value, start, end, action)
        case 'code': {
            // «Команда» — всегда блоком с «Копировать»: выделенное переносится в блок.
            const text = value.slice(start, end).trim() || tr('command', 'команда')
            const block = insertBlock(value, start, end, `\`\`\`bash\n${text}\n\`\`\``)
            return { value: block.value, start: block.at + 8, end: block.at + 8 + text.length }
        }
        case 'note':
        case 'tip':
        case 'warning': {
            const selected = value.slice(start, end).trim()
            const text = selected || CALLOUT_TEXT[action]()
            const quoted = text
                .split('\n')
                .map((line) => `> ${line}`)
                .join('\n')
            const head = `> [!${CALLOUT[action]}]\n`
            const block = insertBlock(value, start, end, head + quoted)
            const from = block.at + head.length + 2
            return { value: block.value, start: from, end: from + (selected ? 0 : text.length) }
        }
        case 'table': {
            const table = TABLE()
            const column = COLUMN()
            const block = insertBlock(value, start, end, table)
            const from = block.at + table.indexOf(column)
            return { value: block.value, start: from, end: from + column.length }
        }
        case 'hr': {
            const block = insertBlock(value, start, end, '---')
            return { value: block.value, start: block.at + 3, end: block.at + 3 }
        }
        case 'link': {
            const selected = value.slice(start, end)
            const isUrl = /^https?:\/\/\S+$/.test(selected)
            const label = isUrl ? tr('link', 'ссылка') : selected || tr('text', 'текст')
            const url = isUrl ? selected : 'https://'
            const markdown = `[${label}](${url})`
            const result = value.slice(0, start) + markdown + value.slice(end)
            // Выделяем то, что дописывать: адрес — для текста, текст — для готового адреса.
            return isUrl
                ? { value: result, start: start + 1, end: start + 1 + label.length }
                : {
                      value: result,
                      start: start + label.length + 3,
                      end: start + markdown.length - 1
                  }
        }
    }
}
