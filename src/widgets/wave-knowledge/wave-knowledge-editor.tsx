import type { TKbFormat } from './wave-knowledge-format'

import {
    ActionIcon,
    Button,
    Card,
    Group,
    SegmentedControl,
    Text,
    TextInput,
    Tooltip
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { AssistantMarkdown } from '@widgets/wave-assistant/wave-assistant-markdown'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useDeferredValue, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { IconType } from 'react-icons'
import {
    TbAlertTriangle,
    TbBold,
    TbBulb,
    TbDeviceFloppy,
    TbH2,
    TbH3,
    TbInfoCircle,
    TbItalic,
    TbLink,
    TbList,
    TbListNumbers,
    TbSeparator,
    TbTable,
    TbTerminal2
} from 'react-icons/tb'

import type { TKbArticle } from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { useIsMobile } from '@shared/hooks'

import { applyKbFormat } from './wave-knowledge-format'
import classes from './wave-knowledge.module.css'
import { clockText, signsCount } from './wave-knowledge.texts'

/**
 * Wave: правка статьи как в nodeservice — сверху заголовок и теги, ниже кнопки разметки, слева текст, справа готовый
 * вид. Черновик сохраняется сам (в браузере): ушли, не сохранив, — при следующем открытии предложит вернуть.
 */

export interface IKbForm {
    content: string
    tags: string
    title: string
}

interface ITool {
    action: TKbFormat
    color?: string
    Icon: IconType
    label?: () => string
    name: () => string
}

const TOOLS: ITool[][] = [
    [
        {
            action: 'h2',
            Icon: TbH2,
            label: () => tr('Heading', 'Заголовок'),
            name: () => tr('Section heading', 'Заголовок раздела')
        },
        { action: 'h3', Icon: TbH3, name: () => tr('Subheading', 'Подзаголовок') }
    ],
    [
        { action: 'bold', Icon: TbBold, name: () => tr('Bold', 'Жирный') },
        { action: 'italic', Icon: TbItalic, name: () => tr('Italic', 'Курсив') }
    ],
    [
        {
            action: 'ul',
            Icon: TbList,
            label: () => tr('List', 'Список'),
            name: () => tr('List', 'Список')
        },
        {
            action: 'ol',
            Icon: TbListNumbers,
            name: () => tr('Numbered list: 1, 2, 3', 'Нумерованный список: 1, 2, 3')
        }
    ],
    [
        {
            action: 'code',
            Icon: TbTerminal2,
            label: () => tr('Command', 'Команда'),
            name: () => tr('Command — a block with «Copy»', 'Команда — блоком с «Копировать»')
        },
        {
            action: 'table',
            Icon: TbTable,
            label: () => tr('Table', 'Таблица'),
            name: () => tr('Table', 'Таблица')
        }
    ],
    [
        {
            action: 'warning',
            color: 'yellow.4',
            Icon: TbAlertTriangle,
            label: () => tr('Attention', 'Внимание'),
            name: () => tr('Attention', 'Внимание')
        },
        {
            action: 'tip',
            color: 'teal.4',
            Icon: TbBulb,
            label: () => tr('Tip', 'Совет'),
            name: () => tr('Tip', 'Совет')
        },
        { action: 'note', color: 'cyan.4', Icon: TbInfoCircle, name: () => tr('Note', 'Заметка') }
    ],
    [
        { action: 'link', Icon: TbLink, name: () => tr('Link', 'Ссылка') },
        { action: 'hr', Icon: TbSeparator, name: () => tr('Line', 'Линия') }
    ]
]

const same = (a: IKbForm, b: IKbForm) =>
    a.title === b.title && a.tags === b.tags && a.content === b.content

const draftKey = (uuid: null | string) => `wave-kb-draft:${uuid ?? 'new'}`

function readDraft(uuid: null | string): (IKbForm & { savedAt: string }) | null {
    try {
        const raw = JSON.parse(localStorage.getItem(draftKey(uuid)) ?? 'null')
        if (
            raw &&
            typeof raw.title === 'string' &&
            typeof raw.tags === 'string' &&
            typeof raw.content === 'string' &&
            typeof raw.savedAt === 'string'
        )
            return raw
    } catch {
        // хранилище недоступно или повреждено — черновика нет
    }
    return null
}

function writeDraft(uuid: null | string, form: IKbForm): null | string {
    try {
        const savedAt = new Date().toISOString()
        localStorage.setItem(draftKey(uuid), JSON.stringify({ ...form, savedAt }))
        return savedAt
    } catch {
        return null
    }
}

export function clearKbDraft(uuid: null | string) {
    try {
        localStorage.removeItem(draftKey(uuid))
    } catch {
        // нечего убирать
    }
}

export function KbEditor({
    article,
    onCancel,
    onSave
}: {
    article: null | TKbArticle
    onCancel: () => void
    onSave: (form: IKbForm) => Promise<void>
}) {
    const isMobile = useIsMobile()
    const uuid = article?.uuid ?? null
    const [initial] = useState<IKbForm>(() => ({
        content: article?.content ?? '',
        tags: article?.tags.join(', ') ?? '',
        title: article?.title ?? ''
    }))
    const [form, setForm] = useState(initial)
    const [draft, setDraft] = useState(() => {
        const found = readDraft(uuid)
        return found && !same(found, initial) ? found : null
    })
    const [savedAt, setSavedAt] = useState<null | string>(null)
    const [tab, setTab] = useState<'preview' | 'text'>('text')
    const [titleError, setTitleError] = useState('')
    const [busy, setBusy] = useState(false)
    const textRef = useRef<HTMLTextAreaElement>(null)
    const preview = useDeferredValue(form.content)
    const dirty = !same(form, initial)
    const pinned = article?.kind === 'about'

    // Черновик — по паузе в наборе, только если есть отличия от сохранённого.
    useEffect(() => {
        if (same(form, initial)) return undefined
        const timer = setTimeout(() => {
            const at = writeDraft(uuid, form)
            if (at) setSavedAt(at)
        }, 700)
        return () => clearTimeout(timer)
    }, [form, uuid, initial])

    const format = (action: TKbFormat) => {
        const element = textRef.current
        if (!element) return
        setTab('text')
        const result = applyKbFormat(
            action,
            element.value,
            element.selectionStart,
            element.selectionEnd
        )
        // Текст обновляется сразу, чтобы выделение встало до следующей набранной буквы.
        flushSync(() => setForm((current) => ({ ...current, content: result.value })))
        element.focus()
        element.setSelectionRange(result.start, result.end)
    }

    const leave = () => {
        clearKbDraft(uuid)
        onCancel()
    }

    const cancel = () => {
        if (!dirty) {
            leave()
            return
        }
        modals.openConfirmModal({
            cancelProps: { variant: 'subtle' },
            centered: true,
            children: (
                <Text fz="sm">
                    {tr(
                        'The unsaved text and its draft will be deleted.',
                        'Несохранённый текст и черновик будут удалены.'
                    )}
                </Text>
            ),
            confirmProps: { color: 'red', variant: 'light' },
            labels: {
                cancel: tr('Keep editing', 'Продолжить правку'),
                confirm: tr('Discard', 'Отбросить')
            },
            onConfirm: leave,
            title: tr('Discard the changes?', 'Отбросить изменения?')
        })
    }

    const save = async () => {
        if (!form.title.trim()) {
            setTitleError(tr('A title is needed', 'Нужен заголовок'))
            return
        }
        setBusy(true)
        try {
            await onSave(form)
            clearKbDraft(uuid)
        } catch (error) {
            notifications.show({
                color: 'red',
                message: error instanceof Error ? error.message : String(error),
                title: tr('Not saved', 'Не сохранено')
            })
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className={classes.editor}>
            {draft && (
                <div className={classes.draftBar}>
                    <Text fz={12.5} style={{ flex: '1 1 260px' }}>
                        {tr('There is an unsaved draft from', 'Есть несохранённый черновик от')}{' '}
                        {clockText(draft.savedAt)}. {tr('Bring it back?', 'Вернуть его?')}
                    </Text>
                    <Group gap={6}>
                        <Button
                            color="cyan"
                            onClick={() => {
                                setForm({
                                    content: draft.content,
                                    tags: draft.tags,
                                    title: pinned ? initial.title : draft.title
                                })
                                setDraft(null)
                            }}
                            size="xs"
                        >
                            {tr('Bring back', 'Вернуть')}
                        </Button>
                        <Button
                            color="gray"
                            onClick={() => {
                                clearKbDraft(uuid)
                                setDraft(null)
                            }}
                            size="xs"
                            variant="light"
                        >
                            {tr('No need', 'Не нужно')}
                        </Button>
                    </Group>
                </div>
            )}

            <div className={classes.fields}>
                <TextInput
                    aria-label={tr('Title', 'Заголовок')}
                    error={titleError || undefined}
                    maxLength={160}
                    onChange={(event) => {
                        const title = event.currentTarget.value
                        setForm((current) => ({ ...current, title }))
                        setTitleError('')
                    }}
                    placeholder={tr('Article title', 'Заголовок статьи')}
                    readOnly={pinned}
                    size="md"
                    title={
                        pinned
                            ? tr(
                                  'The title of this article does not change',
                                  'Название этой статьи не меняется'
                              )
                            : undefined
                    }
                    value={form.title}
                />
                <TextInput
                    aria-label={tr('Tags', 'Теги')}
                    onChange={(event) => {
                        const tags = event.currentTarget.value
                        setForm((current) => ({ ...current, tags }))
                    }}
                    placeholder={tr('Tags, comma separated', 'Теги через запятую')}
                    size="md"
                    value={form.tags}
                />
            </div>

            <Card className={classes.editorCard} p={0} withBorder>
                <div
                    aria-label={tr('Formatting', 'Разметка')}
                    className={classes.toolbar}
                    role="toolbar"
                >
                    {TOOLS.map((group) => (
                        <div className={classes.toolGroup} key={group[0].action}>
                            {group.map((tool) =>
                                tool.label && !isMobile ? (
                                    <Tooltip key={tool.action} label={tool.name()} openDelay={400}>
                                        <Button
                                            color="gray"
                                            leftSection={
                                                <Text c={tool.color} component="span" lh={0}>
                                                    <tool.Icon size={16} />
                                                </Text>
                                            }
                                            onClick={() => format(tool.action)}
                                            // Без фокуса на кнопке выделение в тексте не сбрасывается.
                                            onMouseDown={(event) => event.preventDefault()}
                                            px={8}
                                            size="compact-sm"
                                            variant="subtle"
                                        >
                                            {tool.label()}
                                        </Button>
                                    </Tooltip>
                                ) : (
                                    <Tooltip key={tool.action} label={tool.name()} openDelay={300}>
                                        <ActionIcon
                                            aria-label={tool.name()}
                                            color={tool.color ?? 'gray'}
                                            onClick={() => format(tool.action)}
                                            onMouseDown={(event) => event.preventDefault()}
                                            size={28}
                                            variant="subtle"
                                        >
                                            <tool.Icon size={17} />
                                        </ActionIcon>
                                    </Tooltip>
                                )
                            )}
                        </div>
                    ))}
                </div>

                {isMobile && (
                    <SegmentedControl
                        data={[
                            { label: tr('Text', 'Текст'), value: 'text' },
                            {
                                label: tr('How it will look', 'Как будет выглядеть'),
                                value: 'preview'
                            }
                        ]}
                        fullWidth
                        m={8}
                        onChange={(value) => setTab(value === 'preview' ? 'preview' : 'text')}
                        size="xs"
                        value={tab}
                    />
                )}

                <div className={classes.panes}>
                    <textarea
                        aria-label={tr('Article text', 'Текст статьи')}
                        className={classes.source}
                        onChange={(event) => {
                            const content = event.currentTarget.value
                            setForm((current) => ({ ...current, content }))
                        }}
                        placeholder={tr(
                            'Write as usual.\n\n## at the start of a line — a section heading\n- at the start of a line — a list item\n\nCommands, tables, «Attention» and «Tip» — with the buttons above.',
                            'Пишите как обычно.\n\n## в начале строки — заголовок раздела\n- в начале строки — пункт списка\n\nКоманды, таблицы, «Внимание» и «Совет» — кнопками сверху.'
                        )}
                        ref={textRef}
                        spellCheck={false}
                        style={isMobile && tab !== 'text' ? { display: 'none' } : undefined}
                        value={form.content}
                    />
                    <div
                        className={classes.previewPane}
                        style={isMobile && tab !== 'preview' ? { display: 'none' } : undefined}
                    >
                        {preview.trim() ? (
                            <AssistantMarkdown className={classes.article} text={preview} />
                        ) : (
                            <Text c="dimmed" fz={13}>
                                {tr(
                                    'The finished look of the article will appear here.',
                                    'Здесь появится готовый вид статьи.'
                                )}
                            </Text>
                        )}
                    </div>
                </div>

                <div className={classes.editorFooter}>
                    <Text c="dimmed" fz={12} style={{ flex: '1 1 200px' }}>
                        {signsCount(form.content.length)}
                        {savedAt &&
                            ` · ${tr('draft saved at', 'черновик сохранён в')} ${clockText(savedAt)}`}
                    </Text>
                    <Group gap={8} ml="auto">
                        <Button color="gray" disabled={busy} onClick={cancel} variant="light">
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="cyan"
                            leftSection={<TbDeviceFloppy size={16} />}
                            loading={busy}
                            onClick={save}
                        >
                            {tr('Save', 'Сохранить')}
                        </Button>
                    </Group>
                </div>
            </Card>
        </div>
    )
}
