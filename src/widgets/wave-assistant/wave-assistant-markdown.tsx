import { Anchor, CopyButton, UnstyledButton } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import clsx from 'clsx'
import {
    ComponentProps,
    createContext,
    CSSProperties,
    isValidElement,
    ReactNode,
    useContext,
    useMemo
} from 'react'
import { IconType } from 'react-icons'
import {
    TbAlertOctagon,
    TbAlertTriangle,
    TbBulb,
    TbCheck,
    TbCopy,
    TbFlag,
    TbInfoCircle
} from 'react-icons/tb'
import ReactMarkdown, { Components, ExtraProps, Options } from 'react-markdown'
import { useNavigate } from 'react-router'
import remarkGfm from 'remark-gfm'

import type { TOpenEntityTarget } from '@shared/_modals/open-entity-targets'
import { OPEN_ENTITY_TARGETS } from '@shared/_modals/open-entity-targets'
import { showModal } from '@shared/_modals/show-modal'
import { useGetNodes } from '@shared/api/hooks'
import { CountryFlag } from '@shared/ui/get-country-flag'

import { codeLabel, shellTokens, TCodeTokenKind } from './wave-assistant-code'
import classes from './wave-assistant.module.css'

/**
 * Wave: текст ответа ассистента — как было в nodeservice: таблицы в рамке, цветные блоки «Внимание / Совет /
 * Заметка» (пометка «> [!WARNING]», как на GitHub), команды с «Копировать», ноды с точкой состояния и флагом.
 * Окна панели (нода, пользователь, хост, сквады) открываются поверх страницы, страницы — переходом.
 */

const OPEN_PREFIX = '/dashboard/open/'
const NODE_HREF = /^\/dashboard\/open\/node\/([0-9a-f-]{36})$/

/** Окно панели поверх текущей страницы; false — это не окно, а страница (событие, домен, оплаты). */
function openWindow(target: string): boolean {
    if (!target.startsWith(OPEN_PREFIX)) return false
    const [entity = '', id = ''] = target.slice(OPEN_PREFIX.length).split('/')
    const entry: TOpenEntityTarget | undefined = OPEN_ENTITY_TARGETS[entity]
    if (entry?.kind !== 'modal' || !entry.validate(id)) return false
    entry.open(id)
    return true
}

interface INodeBrief {
    countryCode: string
    isConnected: boolean
    isDisabled: boolean
    uuid: string
}

const NodesContext = createContext<Map<string, INodeBrief>>(new Map())

/** Ноды панели по uuid — для точки состояния и флага у ссылок; один список на всю беседу. */
export function AssistantNodesProvider({ children }: { children: ReactNode }) {
    const { data } = useGetNodes()
    const index = useMemo(
        () => new Map<string, INodeBrief>((data ?? []).map((node) => [node.uuid, node])),
        [data]
    )
    return <NodesContext.Provider value={index}>{children}</NodesContext.Provider>
}

/** Нода в тексте: точка состояния, флаг, имя; нажатие — окно ноды поверх страницы. */
export function AssistantNodeLink({
    children,
    onNavigate,
    uuid
}: {
    children: ReactNode
    onNavigate?: () => void
    uuid: string
}) {
    const node = useContext(NodesContext).get(uuid)
    const tone = !node ? null : node.isDisabled ? 'off' : node.isConnected ? 'ok' : 'bad'
    return (
        <a
            className={classes.nodeLink}
            href={`${OPEN_PREFIX}node/${uuid}`}
            onClick={(event) => {
                // С Cmd/Ctrl/Shift — как обычная ссылка (в новой вкладке или окне).
                if (event.metaKey || event.ctrlKey || event.shiftKey) return
                event.preventDefault()
                onNavigate?.()
                showModal('nodes_editNodeModal', { nodeUuid: uuid })
            }}
        >
            {tone && <span className={classes.dot} data-tone={tone} />}
            {node && <CountryFlag className={classes.flag} countryCode={node.countryCode} />}
            {children}
        </a>
    )
}

const TOKEN_CLASS: Record<TCodeTokenKind, string | undefined> = {
    cmd: classes.tkCmd,
    comment: classes.tkComment,
    flag: classes.tkFlag,
    op: classes.tkOp,
    str: classes.tkStr,
    text: undefined,
    var: classes.tkVar
}

/**
 * Блок кода: сверху метка языка («bash») и «Копировать», ниже код — команды раскрашены (команда, флаги, строки),
 * длинные строки переносятся, чтобы на телефоне было видно целиком.
 */
export function AssistantCodeBlock({ code, language = '' }: { code: string; language?: string }) {
    const label = codeLabel(language, code)
    const shell = label === 'bash'
    return (
        <div className={classes.codeBox}>
            <div className={classes.codeHead}>
                <span className={classes.codeLang}>{label}</span>
                <CopyButton value={code}>
                    {({ copied, copy }) => (
                        <UnstyledButton
                            className={classes.codeCopy}
                            data-copied={copied || undefined}
                            onClick={copy}
                        >
                            {copied ? <TbCheck size={14} /> : <TbCopy size={14} />}
                            {copied ? tr('Copied', 'Скопировано') : tr('Copy', 'Копировать')}
                        </UnstyledButton>
                    )}
                </CopyButton>
            </div>
            <pre className={classes.codePre}>
                {shell
                    ? code.split('\n').map((line, index) => (
                          <span key={index}>
                              {index > 0 && '\n'}
                              {shellTokens(line).map((token, position) => (
                                  <span className={TOKEN_CLASS[token.kind]} key={position}>
                                      {token.text}
                                  </span>
                              ))}
                          </span>
                      ))
                    : code}
            </pre>
        </div>
    )
}

interface IMdNode {
    children?: IMdNode[]
    data?: { hProperties?: Record<string, unknown> }
    type: string
    value?: string
}

const ALERT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n)?/i

/** «> [!WARNING]» → цветной блок: пометку убираем, вид — в data-alert. */
function remarkAlerts() {
    const walk = (node: IMdNode) => {
        if (node.type === 'blockquote') {
            const first = node.children?.[0]
            const text = first?.type === 'paragraph' ? first.children?.[0] : undefined
            const match = text?.type === 'text' ? ALERT.exec(text.value ?? '') : null
            if (first && text && match) {
                text.value = (text.value ?? '').slice(match[0].length)
                if (!text.value) first.children?.shift()
                node.data = {
                    ...node.data,
                    hProperties: { ...node.data?.hProperties, dataAlert: match[1].toLowerCase() }
                }
            }
        }
        node.children?.forEach(walk)
    }
    return (tree: unknown) => walk(tree as IMdNode)
}

const ALERTS: Record<string, { color: string; Icon: IconType; title: () => string }> = {
    caution: { color: 'red', Icon: TbAlertOctagon, title: () => tr('Careful', 'Осторожно') },
    important: { color: 'violet', Icon: TbFlag, title: () => tr('Important', 'Важно') },
    note: { color: 'cyan', Icon: TbInfoCircle, title: () => tr('Note', 'Заметка') },
    tip: { color: 'teal', Icon: TbBulb, title: () => tr('Tip', 'Совет') },
    warning: { color: 'yellow', Icon: TbAlertTriangle, title: () => tr('Attention', 'Внимание') }
}

/**
 * Пока ответ печатается, недописанное не показываем, чтобы не мелькала разметка: «[имя](…», «> [!WARN…»,
 * начало таблицы без строки «|---|»; незакрытый «**» закрываем.
 */
export function tidyStreaming(text: string) {
    let out = text.replace(/>\s*\[!?[A-Z]*\]?\s*$/, '')
    const link = out.search(/\[(?!!)[^\]\n]*(?:\]\([^)\n]*)?$/)
    if (link !== -1) out = out.slice(0, link)
    const lines = out.split('\n')
    let start = lines.length
    while (start > 0 && lines[start - 1].trimStart().startsWith('|')) start -= 1
    if (start < lines.length && !lines.slice(start).some((line) => /^\s*\|?\s*:?-{3,}/.test(line)))
        out = lines.slice(0, start).join('\n')
    if ((out.match(/\*\*/g) ?? []).length % 2 === 1) out = `${out}**`
    return out
}

/**
 * Ответ печатается сейчас: новые блоки появляются мягко. У сохранённого — без анимации: он встаёт на место
 * допечатанного, и повторное появление было бы миганием в конце ответа.
 */
export const AssistantAnimate = createContext(false)

/** Что сделать при переходе по ссылке (закрыть беседу сбоку) — контекстом, чтобы элементы ответа не пересоздавались. */
const NavigateContext = createContext<(() => void) | undefined>(undefined)

function MdLink({ children, href }: ComponentProps<'a'> & ExtraProps) {
    const onNavigate = useContext(NavigateContext)
    const navigate = useNavigate()
    const target = href ?? ''
    const node = NODE_HREF.exec(target)?.[1]
    if (node)
        return (
            <AssistantNodeLink onNavigate={onNavigate} uuid={node}>
                {children}
            </AssistantNodeLink>
        )
    if (target.startsWith('/dashboard/'))
        return (
            <Anchor
                c="cyan.4"
                href={target}
                onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey) return
                    event.preventDefault()
                    onNavigate?.()
                    if (!openWindow(target)) navigate(target)
                }}
            >
                {children}
            </Anchor>
        )
    if (/^https?:\/\//.test(target))
        return (
            <Anchor c="cyan.4" href={target} rel="noreferrer" target="_blank">
                {children}
            </Anchor>
        )
    return <span>{children}</span>
}

function MdQuote({ children, node }: ComponentProps<'blockquote'> & ExtraProps) {
    const alert = ALERTS[String(node?.properties?.dataAlert ?? '')]
    const style = {
        '--callout': `var(--mantine-color-${alert?.color ?? 'cyan'}-4)`
    } as CSSProperties
    return (
        <div className={classes.callout} style={style}>
            {alert && (
                <div className={classes.calloutTitle}>
                    <alert.Icon size={14} />
                    {alert.title()}
                </div>
            )}
            {children}
        </div>
    )
}

function MdPre({ children }: ComponentProps<'pre'> & ExtraProps) {
    const code = isValidElement<{ children?: ReactNode; className?: string }>(children)
        ? children
        : null
    return (
        <AssistantCodeBlock
            code={String(code?.props.children ?? '').replace(/\n$/, '')}
            language={/language-([\w-]+)/.exec(code?.props.className ?? '')?.[1] ?? ''}
        />
    )
}

function MdTable({ children }: ComponentProps<'table'> & ExtraProps) {
    return (
        <div className={classes.tableWrap}>
            <table>{children}</table>
        </div>
    )
}

/**
 * Свои элементы ответа — постоянные (не создаются заново при каждой отрисовке): пока ответ печатается, таблица,
 * цветные блоки и команды дописываются на месте, а не появляются заново с каждым куском текста (иначе мерцают).
 */
const MD_COMPONENTS: Components = { a: MdLink, blockquote: MdQuote, pre: MdPre, table: MdTable }
const MD_PLUGINS: Options['remarkPlugins'] = [remarkGfm, remarkAlerts]

/** Якорь заголовка — по номеру строки в тексте: так же его считает оглавление статьи (markdownHeadings). */
export const headingAnchor = (line: number) => `md-h-${line}`

function MdHeading({ children, node }: ComponentProps<'h2'> & ExtraProps) {
    const Tag = (/^h[1-4]$/.test(node?.tagName ?? '') ? node?.tagName : 'h2') as 'h2'
    const line = node?.position?.start.line
    return <Tag id={line ? headingAnchor(line) : undefined}>{children}</Tag>
}

/** Статья базы знаний: у заголовков якоря для оглавления. */
const MD_ARTICLE_COMPONENTS: Components = {
    ...MD_COMPONENTS,
    h1: MdHeading,
    h2: MdHeading,
    h3: MdHeading,
    h4: MdHeading
}

export interface IMarkdownHeading {
    id: string
    level: number
    text: string
}

/** Заголовки текста для оглавления (без блоков кода); id совпадают с якорями MdHeading. */
export function markdownHeadings(text: string): IMarkdownHeading[] {
    const items: IMarkdownHeading[] = []
    let fence = false
    text.split('\n').forEach((line, index) => {
        if (/^\s*(```|~~~)/.test(line)) fence = !fence
        const heading = fence ? null : /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line)
        if (!heading) return
        items.push({
            id: headingAnchor(index + 1),
            level: heading[1].length,
            text: heading[2].replace(/\*\*|__|`/g, '')
        })
    })
    return items
}

/** compact — мелкий текст для реплик в ходе ответа; headingIds — якоря у заголовков (статья с оглавлением). */
export function AssistantMarkdown({
    className,
    compact,
    headingIds,
    onNavigate,
    text
}: {
    className?: string
    compact?: boolean
    headingIds?: boolean
    onNavigate?: () => void
    text: string
}) {
    const live = useContext(AssistantAnimate)
    return (
        <NavigateContext.Provider value={onNavigate}>
            <div
                className={clsx(
                    classes.md,
                    compact && classes.mdCompact,
                    live && !compact && classes.mdLive,
                    className
                )}
            >
                <ReactMarkdown
                    components={headingIds ? MD_ARTICLE_COMPONENTS : MD_COMPONENTS}
                    remarkPlugins={MD_PLUGINS}
                >
                    {text}
                </ReactMarkdown>
            </div>
        </NavigateContext.Provider>
    )
}
