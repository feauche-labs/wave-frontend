/**
 * Wave: подсветка команд в блоках кода ассистента и инструкций (как в nodeservice) — без внешних библиотек.
 * Команды оболочки: сама команда, флаги, строки, переменные, комментарии и операторы; другие языки — без цвета.
 */

export type TCodeTokenKind = 'cmd' | 'comment' | 'flag' | 'op' | 'str' | 'text' | 'var'

export interface ICodeToken {
    kind: TCodeTokenKind
    text: string
}

const SHELL_LANGS = new Set(['bash', 'console', 'sh', 'shell', 'terminal', 'zsh'])

/** Начало строки, похожее на команду, — блок без языка тоже считаем командами. */
const COMMAND_START =
    /^\s*(?:\$\s+)?(?:sudo|bash|sh|curl|wget|docker|nodectl|cd|apt|apt-get|systemctl|journalctl|timedatectl|ufw|nano|cat|ls|cp|mv|rm|mkdir|chmod|chown|echo|ping|ip|ss|iptables|nft|git|tail|grep)\b/

/** Метка в углу блока: язык из ограды или «bash», если это похоже на команды. */
export function codeLabel(language: string, code: string): string {
    const lang = language.trim().toLowerCase()
    if (lang) return SHELL_LANGS.has(lang) ? 'bash' : lang
    return COMMAND_START.test(code) ? 'bash' : 'текст'
}

export const isShellCode = (language: string, code: string) => codeLabel(language, code) === 'bash'

/** Слова, после которых снова идёт команда: «sudo docker …», «env X=1 nodectl …». */
const PREFIXES = new Set(['env', 'exec', 'nohup', 'sudo', 'time', 'xargs'])

const TOKEN =
    /(#.*$)|("(?:[^"\\]|\\.)*"?|'[^']*'?)|(\$\{[^}]*\}|\$[A-Za-z_]\w*|\$\(|\$\?)|(&&|\|\||[|;]|<\(|[<>]+|\(|\))|(\s+)|(--?[A-Za-z0-9][\w.-]*(?:=[^\s|;&<>()]*)?)|([^\s|;&<>()'"#$]+|.)/g

/** Одна строка команды → кусочки для раскраски. */
export function shellTokens(line: string): ICodeToken[] {
    const tokens: ICodeToken[] = []
    let expectCommand = true
    for (const match of line.matchAll(TOKEN)) {
        const [text, comment, string, variable, operator, space, flag, word] = match
        if (comment) tokens.push({ kind: 'comment', text })
        else if (string) {
            tokens.push({ kind: 'str', text })
            expectCommand = false
        } else if (variable) tokens.push({ kind: 'var', text })
        else if (operator) {
            tokens.push({ kind: 'op', text })
            // После «&&», «|», «;» и «<(» снова команда; после «>» — файл.
            expectCommand = !/^[<>]+$/.test(operator) || operator === '<('
        } else if (space) tokens.push({ kind: 'text', text })
        else if (flag && !expectCommand) tokens.push({ kind: 'flag', text })
        else if (word && expectCommand) {
            const bare = word.replace(/^\$$/, '')
            tokens.push({ kind: bare ? 'cmd' : 'op', text })
            expectCommand = PREFIXES.has(word) || /^\w+=/.test(word) || !bare
        } else tokens.push({ kind: 'text', text })
    }
    return tokens
}
