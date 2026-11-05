import { tr } from '@widgets/wave-billing/wave-billing.texts'

/**
 * Wave: похоже ли вставленное на ключ API. Ключ уходит в заголовке запроса: в нём только латинские буквы, цифры и
 * знаки, без пробелов. Русские буквы или пробелы — вставлено не то (раньше окно отвечало «сервис не ответил»).
 */
export function keyProblem(value: string): null | string {
    const key = value.trim()
    if (!key) return null
    return /^[\x21-\x7E]+$/.test(key)
        ? null
        : tr(
              'This does not look like a key: only Latin letters, digits and signs, without spaces.',
              'Это не похоже на ключ: в ключе только латинские буквы, цифры и знаки, без пробелов.'
          )
}
