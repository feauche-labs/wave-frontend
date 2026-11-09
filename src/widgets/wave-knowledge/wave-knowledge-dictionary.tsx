import {
    Anchor,
    Button,
    Collapse,
    Group,
    Loader,
    Modal,
    Stack,
    Text,
    Textarea,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useMemo, useState } from 'react'
import { TbChevronDown, TbFileImport, TbPlus, TbSearch } from 'react-icons/tb'

import {
    IKbTermInput,
    TKbImportReport,
    TKbTerm,
    useGetKbImport,
    useGetKbTerms,
    waveKnowledge
} from '@shared/api/hooks/wave/wave-knowledge.hooks'

import { KbBackButton, KbReadsBadge } from './wave-knowledge-article'
import classes from './wave-knowledge.module.css'
import { rowsFrom, wordsCount } from './wave-knowledge.texts'

/**
 * Wave: словарь ассистента — в nodeservice это была одна огромная таблица «Пояснения», здесь поиск и спокойный
 * список. Нажали слово — пояснение целиком, «Изменить» и «Удалить» тут же.
 */

const norm = (value: string) => value.toLowerCase().replaceAll('ё', 'е')
const wordsOf = (value: string) =>
    norm(value)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)

/** Слово подходит под запрос: каждое слово запроса — начало слова в названии (или в пояснении, если длиннее 3). */
export function termMatches(term: TKbTerm, query: string): boolean {
    const words = wordsOf(query)
    if (!words.length) return true
    const names = wordsOf([term.title, ...term.aliases].join(' '))
    const text = wordsOf(term.text)
    return words.every(
        (word) =>
            names.some((name) => name.startsWith(word)) ||
            (word.length > 3 && text.some((item) => item.startsWith(word)))
    )
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function TermForm({
    initial,
    onCancel,
    onSave
}: {
    initial: IKbTermInput
    onCancel: () => void
    onSave: (value: IKbTermInput) => Promise<void>
}) {
    const [title, setTitle] = useState(initial.title)
    const [aliases, setAliases] = useState(initial.aliases.join(', '))
    const [text, setText] = useState(initial.text)
    const [busy, setBusy] = useState(false)
    const ready = title.trim() !== '' && text.trim() !== ''
    const save = async () => {
        setBusy(true)
        try {
            await onSave({
                aliases: aliases
                    .split(',')
                    .map((alias) => alias.trim())
                    .filter(Boolean),
                text: text.trim(),
                title: title.trim()
            })
        } catch (error) {
            notifications.show({ color: 'red', message: errorText(error) })
        } finally {
            setBusy(false)
        }
    }
    return (
        <div className={classes.termForm}>
            <Stack gap="xs">
                <TextInput
                    autoFocus
                    label={tr('Word', 'Слово')}
                    maxLength={120}
                    onChange={(event) => setTitle(event.currentTarget.value)}
                    placeholder={tr('For example: BS', 'Например: БС')}
                    value={title}
                />
                <TextInput
                    description={tr(
                        'Comma separated: abbreviations and other names — the assistant finds the word by them too',
                        'Через запятую: сокращения и другие названия — по ним ассистент тоже найдёт'
                    )}
                    label={tr('Also called', 'Ещё называют')}
                    onChange={(event) => setAliases(event.currentTarget.value)}
                    placeholder={tr('whitelist, whitelists', 'белый список, белые списки')}
                    value={aliases}
                />
                <Textarea
                    autosize
                    label={tr('Explanation', 'Пояснение')}
                    maxLength={2000}
                    minRows={2}
                    onChange={(event) => setText(event.currentTarget.value)}
                    placeholder={tr(
                        'In simple words, a sentence or two',
                        'Простыми словами, одно-два предложения'
                    )}
                    value={text}
                />
                <Group gap={8} justify="flex-end">
                    <Button color="gray" disabled={busy} onClick={onCancel} variant="light">
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button color="cyan" disabled={!ready} loading={busy} onClick={save}>
                        {tr('Save', 'Сохранить')}
                    </Button>
                </Group>
            </Stack>
        </div>
    )
}

const TERM_SOURCE = {
    assistant: () => tr('Written by the assistant', 'Записал ассистент'),
    import: () => tr('Moved from nodeservice', 'Перенесено из nodeservice'),
    owner: () => tr('Added by you', 'Добавили вы')
} as const

function TermRow({
    onEdit,
    open,
    setOpen,
    term
}: {
    onEdit: () => void
    open: boolean
    setOpen: (open: boolean) => void
    term: TKbTerm
}) {
    const remove = () =>
        modals.openConfirmModal({
            cancelProps: { variant: 'subtle' },
            centered: true,
            children: <Text fz="sm">{term.text}</Text>,
            confirmProps: { color: 'red', variant: 'light' },
            labels: { cancel: tr('Cancel', 'Отмена'), confirm: tr('Delete', 'Удалить') },
            onConfirm: () =>
                void waveKnowledge
                    .removeTerm(term.uuid)
                    .catch((error: unknown) =>
                        notifications.show({ color: 'red', message: errorText(error) })
                    ),
            title: `${tr('Delete the word', 'Удалить слово')} «${term.title}»?`
        })
    return (
        <div className={classes.termRow}>
            <UnstyledButton onClick={() => setOpen(!open)} w="100%">
                <Group gap={8} wrap="nowrap">
                    <Text c="white" fw={600} fz={14} style={{ flexShrink: 0 }}>
                        {term.title}
                    </Text>
                    {term.aliases.length > 0 && (
                        <Text c="dimmed" fz={12.5} truncate>
                            {term.aliases.join(' · ')}
                        </Text>
                    )}
                </Group>
                {/* Свёрнутое — одной строкой с многоточием: line-clamp в кнопке в Safari оставляет пустую высоту. */}
                <Text c="gray.4" fz={13} lh={1.55} mt={2} truncate={!open}>
                    {term.text}
                </Text>
            </UnstyledButton>
            {open && (
                <Group gap="md" mt={6}>
                    <Text c="dimmed" fz={12}>
                        {TERM_SOURCE[term.source]()}
                        {term.conversationTitle
                            ? ` ${tr('after the conversation', 'после беседы')} «${term.conversationTitle}»`
                            : ''}
                    </Text>
                    <Anchor c="cyan.4" component="button" fz={12.5} onClick={onEdit}>
                        {tr('Edit', 'Изменить')}
                    </Anchor>
                    <Anchor c="red.4" component="button" fz={12.5} onClick={remove}>
                        {tr('Delete', 'Удалить')}
                    </Anchor>
                </Group>
            )}
        </div>
    )
}

/** Отчёт переноса словаря nodeservice: что перенесётся, что убрано, что склеено — и кнопка «Перенести». */
export function KbImportModal({
    onClose,
    opened,
    report
}: {
    onClose: () => void
    opened: boolean
    report: TKbImportReport | undefined
}) {
    const [showRemoved, setShowRemoved] = useState(false)
    const [showMerged, setShowMerged] = useState(false)
    const [busy, setBusy] = useState(false)
    const mergedRows = (report?.merged ?? []).reduce((sum, item) => sum + item.from.length, 0)
    const run = async () => {
        setBusy(true)
        try {
            const result = await waveKnowledge.importDictionary()
            onClose()
            notifications.show({
                color: 'teal',
                message: [
                    `${tr('Added', 'Добавлено')}: ${wordsCount(result.added)}`,
                    result.skipped ? `${tr('already there', 'уже были')}: ${result.skipped}` : '',
                    result.article
                        ? `${tr('and the article', 'и статья')} «${report?.article ?? ''}»`
                        : ''
                ]
                    .filter(Boolean)
                    .join(', '),
                title: tr('The dictionary is moved', 'Словарь перенесён')
            })
        } catch (error) {
            notifications.show({ color: 'red', message: errorText(error) })
        } finally {
            setBusy(false)
        }
    }
    return (
        <Modal
            centered
            onClose={onClose}
            opened={opened}
            size={560}
            title={tr('Move the dictionary from nodeservice', 'Перенести словарь из nodeservice')}
        >
            {!report ? (
                <Loader color="cyan" size="sm" />
            ) : (
                <Stack gap="md">
                    <Text fz="sm">
                        {tr('Will be moved', 'Перенесётся')}: <b>{wordsCount(report.words)}</b>{' '}
                        {tr('and the article', 'и статья')} «{report.article}».{' '}
                        {tr(
                            'Words that are already in the dictionary are skipped.',
                            'Слова, которые уже есть в словаре, пропускаются.'
                        )}
                    </Text>
                    <Text c="dimmed" fz="sm">
                        {tr(
                            `The nodeservice list had ${report.rows} rows. Cleaned before moving:`,
                            `В списке nodeservice было ${report.rows} строк. Перед переносом почищено:`
                        )}
                    </Text>
                    <div>
                        <UnstyledButton onClick={() => setShowRemoved(!showRemoved)}>
                            <Group gap={6}>
                                <Text fw={600} fz="sm">
                                    {tr('Removed', 'Убрано')} {report.removed.length} —{' '}
                                    {tr(
                                        'pieces of articles, not words',
                                        'это куски статей, а не слова'
                                    )}
                                </Text>
                                <TbChevronDown
                                    size={14}
                                    style={{
                                        transform: showRemoved ? 'rotate(180deg)' : undefined
                                    }}
                                />
                            </Group>
                        </UnstyledButton>
                        <Collapse expanded={showRemoved}>
                            <Stack gap={4} mah={220} pt={6} style={{ overflowY: 'auto' }}>
                                {report.removed.map((item) => (
                                    <Text c="dimmed" fz={12.5} key={item.title}>
                                        • <b>{item.title}</b> — {item.text}
                                    </Text>
                                ))}
                            </Stack>
                        </Collapse>
                    </div>
                    <div>
                        <UnstyledButton onClick={() => setShowMerged(!showMerged)}>
                            <Group gap={6}>
                                <Text fw={600} fz="sm">
                                    {tr('Repeats merged', 'Склеены повторы')}:{' '}
                                    {wordsCount(report.merged.length)} {tr('from', 'из')}{' '}
                                    {rowsFrom(mergedRows)}
                                </Text>
                                <TbChevronDown
                                    size={14}
                                    style={{
                                        transform: showMerged ? 'rotate(180deg)' : undefined
                                    }}
                                />
                            </Group>
                        </UnstyledButton>
                        <Collapse expanded={showMerged}>
                            <Stack gap={4} mah={220} pt={6} style={{ overflowY: 'auto' }}>
                                {report.merged.map((item) => (
                                    <Text c="dimmed" fz={12.5} key={item.title}>
                                        • <b>{item.title}</b> ← {item.from.join(', ')}
                                    </Text>
                                ))}
                            </Stack>
                        </Collapse>
                    </div>
                    <Group gap={8} justify="flex-end">
                        <Button color="gray" disabled={busy} onClick={onClose} variant="light">
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="cyan"
                            leftSection={<TbFileImport size={16} />}
                            loading={busy}
                            onClick={run}
                        >
                            {tr('Move', 'Перенести')}
                        </Button>
                    </Group>
                </Stack>
            )}
        </Modal>
    )
}

export function KbDictionaryPane({
    initialQuery,
    onBack
}: {
    initialQuery: string
    onBack?: () => void
}) {
    const { data: terms, isLoading } = useGetKbTerms()
    const { data: report } = useGetKbImport()
    const [query, setQuery] = useState(initialQuery)
    const [open, setOpen] = useState<null | string>(null)
    const [editing, setEditing] = useState<null | string>(null)
    const [importOpen, setImportOpen] = useState(false)
    const found = useMemo(
        () => (terms ?? []).filter((term) => termMatches(term, query)),
        [terms, query]
    )
    const count = terms?.length ?? 0

    return (
        <>
            <div className={classes.paneHead}>
                <KbBackButton onBack={onBack} />
                <Group align="flex-start" gap="sm" justify="space-between">
                    <Stack gap={4} miw={0} style={{ flex: '1 1 320px' }}>
                        <Group gap={8}>
                            <Text className={classes.paneTitle}>{tr('Dictionary', 'Словарь')}</Text>
                            <KbReadsBadge />
                        </Group>
                        <Text c="dimmed" fz={12.5}>
                            {wordsCount(count)}.{' '}
                            {tr(
                                'The assistant adds words itself when it explains a new one, and looks here when you write abbreviations like «BS».',
                                'Ассистент пополняет сам, когда объясняет новое слово, и ищет здесь, когда вы пишете сокращения вроде «БС».'
                            )}
                        </Text>
                    </Stack>
                    <Button
                        color="gray"
                        leftSection={<TbPlus size={15} />}
                        onClick={() => setEditing('new')}
                        variant="light"
                    >
                        {tr('Add a word', 'Добавить слово')}
                    </Button>
                </Group>
                {report && !report.importedAt && (
                    <div className={classes.notice}>
                        <Text fz={12.5} style={{ flex: '1 1 260px' }}>
                            {tr(
                                `Your nodeservice dictionary can be moved here: ${report.words} words after cleaning.`,
                                `Сюда можно перенести ваш словарь из nodeservice: ${wordsCount(report.words)} после чистки.`
                            )}
                        </Text>
                        <Button
                            color="cyan"
                            leftSection={<TbFileImport size={15} />}
                            onClick={() => setImportOpen(true)}
                            size="xs"
                        >
                            {tr('See and move', 'Посмотреть и перенести')}
                        </Button>
                    </div>
                )}
                <TextInput
                    leftSection={<TbSearch size={16} />}
                    mt="sm"
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder={tr(
                        'Find a word: BS, bridge…',
                        'Найти слово: БС, белый вход, мост…'
                    )}
                    value={query}
                />
            </div>
            <div className={classes.paneScroll}>
                {isLoading && <Loader color="cyan" size="sm" />}
                {editing === 'new' && (
                    <TermForm
                        initial={{ aliases: [], text: '', title: query.trim() }}
                        onCancel={() => setEditing(null)}
                        onSave={async (value) => {
                            const term = await waveKnowledge.createTerm(value)
                            setEditing(null)
                            setQuery(term.title)
                            setOpen(term.uuid)
                        }}
                    />
                )}
                {!isLoading && found.length === 0 && editing !== 'new' && (
                    <Stack align="center" gap={8} py="xl">
                        <Text c="dimmed" fz="sm" ta="center">
                            {count === 0
                                ? tr(
                                      'The dictionary is empty for now. The assistant adds words itself; you can add your own.',
                                      'Словарь пока пуст. Ассистент пополняет его сам; можно добавить и свои слова.'
                                  )
                                : tr('No such word yet.', 'Такого слова пока нет.')}
                        </Text>
                        <Button
                            color="cyan"
                            leftSection={<TbPlus size={15} />}
                            onClick={() => setEditing('new')}
                            size="xs"
                            variant="light"
                        >
                            {query.trim()
                                ? `${tr('Add', 'Добавить')} «${query.trim()}»`
                                : tr('Add a word', 'Добавить слово')}
                        </Button>
                    </Stack>
                )}
                <div>
                    {found.map((term) =>
                        editing === term.uuid ? (
                            <TermForm
                                initial={term}
                                key={term.uuid}
                                onCancel={() => setEditing(null)}
                                onSave={async (value) => {
                                    await waveKnowledge.updateTerm(term.uuid, value)
                                    setEditing(null)
                                }}
                            />
                        ) : (
                            <TermRow
                                key={term.uuid}
                                onEdit={() => setEditing(term.uuid)}
                                open={open === term.uuid}
                                setOpen={(next) => setOpen(next ? term.uuid : null)}
                                term={term}
                            />
                        )
                    )}
                </div>
            </div>
            <KbImportModal
                onClose={() => setImportOpen(false)}
                opened={importOpen}
                report={report}
            />
        </>
    )
}
