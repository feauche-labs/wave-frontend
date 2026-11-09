import { ActionIcon, Anchor, CopyButton, Tooltip } from '@mantine/core'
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

import classes from './wave-assistant.module.css'

/**
 * Wave: текст ответа ассистента — как было в nodeservice: таблицы в рамке, цветные блоки «Внимание / Совет /
 * Заметка» (пометка «> [!WARNING]», как на GitHub), команды с «Копировать», ноды с точкой состояния и флагом.
 * Окна панели (нода, пользователь, хост, сквады) открываются поверх страницы, страницы — переходом.
 */

/** Слой подсказок — выше беседы сбоку (её слой 400). */
const POPOVER_Z = 500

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

/** Команда: текст переносится (на телефоне видно целиком), «Копировать» — сбоку и не наезжает на текст. */
function CodeBlock({ code }: { code: string }) {
    return (
        <div className={classes.codeBox}>
            <pre className={classes.codePre}>{code}</pre>
            <CopyButton value={code}>
                {({ copied, copy }) => (
                    <Tooltip
                        label={copied ? tr('Copied', 'Скопировано') : tr('Copy', 'Копировать')}
                        zIndex={POPOVER_Z}
                    >
                        <ActionIcon
                            aria-label={tr('Copy', 'Копировать')}
                            color={copied ? 'teal' : 'gray'}
                            onClick={copy}
                            variant="subtle"
                        >
                            {copied ? <TbCheck size={15} /> : <TbCopy size={15} />}
                        </ActionIcon>
                    </Tooltip>
                )}
            </CopyButton>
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
    const code = isValidElement<{ children?: ReactNode }>(children) ? children : null
    return <CodeBlock code={String(code?.props.children ?? '').replace(/\n$/, '')} />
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

/** compact — мелкий текст для реплик в ходе ответа. */
export function AssistantMarkdown({
    compact,
    onNavigate,
    text
}: {
    compact?: boolean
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
                    live && !compact && classes.mdLive
                )}
            >
                <ReactMarkdown components={MD_COMPONENTS} remarkPlugins={MD_PLUGINS}>
                    {text}
                </ReactMarkdown>
            </div>
        </NavigateContext.Provider>
    )
}
