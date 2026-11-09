import type { IKbForm } from './wave-knowledge-editor'

import {
    Button,
    Card,
    Group,
    Skeleton,
    Stack,
    Text,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { AssistantNodesProvider } from '@widgets/wave-assistant/wave-assistant-markdown'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TbBook2, TbPin, TbPlus, TbSearch } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import {
    TKbArticle,
    TKbArticleSummary,
    useGetKbArticle,
    useGetKbArticles,
    useGetKbTerms,
    waveKnowledge
} from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { useIsMobile } from '@shared/hooks'
import { PageHeaderShared } from '@shared/ui'

import { KbArticlePane, KbHistoryModal } from './wave-knowledge-article'
import { KbDictionaryPane, termMatches } from './wave-knowledge-dictionary'
import { KbEditor } from './wave-knowledge-editor'
import classes from './wave-knowledge.module.css'
import { wordsCount } from './wave-knowledge.texts'

/**
 * Wave: «База знаний» ассистента, как в nodeservice: слева поиск, «Новая статья» и список (сверху закреплены
 * «О вашей панели» и словарь), справа открытая статья; «Изменить» открывает правку на всю ширину. Адрес:
 * ?article=<uuid> — открытая статья, ?view=dictionary&q=… — словарь.
 */

/** Ниже этой высоты страница не ужимается — на совсем низком окне она листается. */
const MIN_HEIGHT = 560

/**
 * На компьютере страница ровно по окну, как «Ассистент»: снизу поле оболочки, листаются список и статья внутри.
 * На телефоне — обычная страница, листается целиком.
 */
function useFitWindow(fit: boolean) {
    const ref = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
        const root = ref.current
        if (!root) return undefined
        if (!fit) {
            root.style.height = ''
            return undefined
        }
        const main = root.closest('main')
        const update = () => {
            const top = root.getBoundingClientRect().top + window.scrollY
            const gap = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0
            root.style.height = `${Math.max(window.innerHeight - top - gap, MIN_HEIGHT)}px`
        }
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [fit])
    return ref
}

function ArticleItem({
    active,
    article,
    onOpen
}: {
    active: boolean
    article: TKbArticleSummary
    onOpen: () => void
}) {
    const about = article.kind === 'about'
    const excerpt = about
        ? tr('The assistant reads it in every conversation', 'Ассистент читает её в каждой беседе')
        : article.excerpt
    return (
        <UnstyledButton className={classes.item} data-active={active || undefined} onClick={onOpen}>
            <Group gap={6} wrap="nowrap">
                {about && (
                    <TbPin
                        color="var(--mantine-color-cyan-4)"
                        size={14}
                        style={{ flexShrink: 0 }}
                    />
                )}
                <Text className={classes.itemTitle} lineClamp={2}>
                    {article.title}
                </Text>
            </Group>
            {excerpt && (
                <Text c="dimmed" fz={12} lineClamp={1}>
                    {excerpt}
                </Text>
            )}
            {article.tags.length > 0 && (
                <Group gap={4} mt={2}>
                    {article.tags.slice(0, 3).map((tag) => (
                        <span className={classes.tag} key={tag}>
                            {tag}
                        </span>
                    ))}
                </Group>
            )}
        </UnstyledButton>
    )
}

function ListSkeleton() {
    return (
        <Stack gap={6}>
            {[0, 1, 2, 3].map((index) => (
                <Skeleton height={56} key={index} radius="md" />
            ))}
        </Stack>
    )
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

const tagsOf = (value: string) =>
    value
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

/** Правка: статья целиком (для новой — пусто). Ждём загрузки, чтобы не править старый текст. */
function EditorLoader({
    onCancel,
    onSave,
    uuid
}: {
    onCancel: () => void
    onSave: (form: IKbForm, article: null | TKbArticle) => Promise<void>
    uuid: null | string
}) {
    const { data, isLoading } = useGetKbArticle(uuid)
    if (uuid && isLoading)
        return (
            <Card className={classes.editorCard} p="md" withBorder>
                <Skeleton height={36} radius="md" />
                <Skeleton height={240} mt="md" radius="md" />
            </Card>
        )
    return (
        <KbEditor
            article={uuid ? (data ?? null) : null}
            key={uuid ?? 'new'}
            onCancel={onCancel}
            onSave={(form) => onSave(form, uuid ? (data ?? null) : null)}
        />
    )
}

export function WaveKnowledge() {
    const isMobile = useIsMobile()
    const rootRef = useFitWindow(!isMobile)
    const [params, setParams] = useSearchParams()
    const opened = params.get('article')
    const dictionary = params.get('view') === 'dictionary'
    const dictionaryQuery = params.get('q') ?? ''
    const [editing, setEditing] = useState<null | { uuid: null | string }>(null)
    const [query, setQuery] = useState('')
    const [search] = useDebouncedValue(query.trim(), 250)
    const [archived, setArchived] = useState(false)
    const [historyOf, setHistoryOf] = useState<null | TKbArticle>(null)
    // На телефоне: открыта статья или словарь — показываем их вместо списка (с «Назад»).
    const [paneOnPhone, setPaneOnPhone] = useState(Boolean(opened) || dictionary)

    const list = useGetKbArticles(search, archived)
    const terms = useGetKbTerms()
    const items = list.data ?? []
    const pinned = items.filter((item) => item.kind === 'about')
    const rest = items.filter((item) => item.kind !== 'about')
    const foundTerms = useMemo(
        () =>
            search
                ? (terms.data ?? []).filter((term) => termMatches(term, search)).length
                : (terms.data?.length ?? 0),
        [terms.data, search]
    )
    const showDictionary = !archived && (!search || foundTerms > 0)

    // Открытая статья: из адреса, иначе на компьютере — первая в списке (сверху «О вашей панели»).
    const selected =
        dictionary || editing
            ? null
            : (opened ?? (isMobile || list.isPlaceholderData ? null : (items[0]?.uuid ?? null)))

    const openArticle = (uuid: string) => {
        setParams({ article: uuid })
        setPaneOnPhone(true)
    }
    const openDictionary = () => {
        setParams(search ? { view: 'dictionary', q: search } : { view: 'dictionary' })
        setPaneOnPhone(true)
    }

    const save = async (form: IKbForm, article: null | TKbArticle) => {
        const input = { content: form.content, tags: tagsOf(form.tags), title: form.title.trim() }
        const saved = article
            ? await waveKnowledge.update(article.uuid, input)
            : await waveKnowledge.create(input)
        setEditing(null)
        setArchived(saved.archived)
        setParams({ article: saved.uuid })
        notifications.show({
            color: 'teal',
            message: tr(
                'The assistant already sees the new text.',
                'Ассистент уже видит новый текст.'
            ),
            title: article
                ? tr('Article saved', 'Статья сохранена')
                : tr('Article created', 'Статья создана')
        })
    }

    const askRemove = (article: TKbArticle) =>
        modals.openConfirmModal({
            cancelProps: { variant: 'subtle' },
            centered: true,
            children: (
                <Text fz="sm">
                    {article.archived
                        ? tr(
                              'The article will disappear from the knowledge base for good — it cannot be brought back.',
                              'Статья исчезнет из базы насовсем — вернуть её будет нельзя.'
                          )
                        : tr(
                              'The article moves to the archive and the assistant stops finding it. It can be brought back any time: «Show the archive» below the list.',
                              'Статья переедет в архив, ассистент перестанет её находить. Вернуть можно в любой момент: «Показать архив» внизу списка.'
                          )}
                </Text>
            ),
            confirmProps: { color: 'red', variant: 'light' },
            labels: {
                cancel: tr('Cancel', 'Отмена'),
                confirm: article.archived
                    ? tr('Delete for good', 'Удалить навсегда')
                    : tr('To the archive', 'В архив')
            },
            onConfirm: () => void removeNow(article),
            title: article.archived
                ? `${tr('Delete', 'Удалить')} «${article.title}» ${tr('for good', 'навсегда')}?`
                : `${tr('Move', 'Убрать')} «${article.title}» ${tr('to the archive', 'в архив')}?`
        })

    const removeNow = async (article: TKbArticle) => {
        try {
            if (article.archived) await waveKnowledge.remove(article.uuid)
            else await waveKnowledge.update(article.uuid, { archived: true })
            setParams({})
            setPaneOnPhone(false)
            notifications.show({
                color: 'teal',
                message: article.archived
                    ? tr('The article is deleted.', 'Статья удалена.')
                    : tr(
                          'The article is in the archive: «Show the archive» below the list.',
                          'Статья в архиве: «Показать архив» внизу списка.'
                      )
            })
        } catch (error) {
            notifications.show({ color: 'red', message: errorText(error) })
        }
    }

    const restore = async (article: TKbArticle) => {
        try {
            await waveKnowledge.update(article.uuid, { archived: false })
            setArchived(false)
            notifications.show({
                color: 'teal',
                message: tr('The assistant finds it again.', 'Ассистент снова её находит.'),
                title: tr('The article is back from the archive', 'Статья вернулась из архива')
            })
        } catch (error) {
            notifications.show({ color: 'red', message: errorText(error) })
        }
    }

    const showSide = !editing && (!isMobile || !paneOnPhone)
    const showPane = !editing && (!isMobile || paneOnPhone)
    const onBack = isMobile
        ? () => {
              setPaneOnPhone(false)
              setParams({})
          }
        : undefined

    return (
        <AssistantNodesProvider>
            <div className={classes.root} ref={rootRef}>
                <PageHeaderShared
                    description={
                        editing
                            ? tr(
                                  'On the left — text with formatting, on the right — how it will look',
                                  'Слева — текст с разметкой, справа — как будет выглядеть'
                              )
                            : tr(
                                  'Articles and instructions — the assistant finds them and uses them in answers',
                                  'Статьи и инструкции — ассистент находит их и применяет в ответах'
                              )
                    }
                    icon={<TbBook2 size={24} />}
                    title={
                        editing
                            ? editing.uuid
                                ? tr('Editing an article', 'Изменение статьи')
                                : tr('New article', 'Новая статья')
                            : tr('Knowledge base', 'База знаний')
                    }
                />

                {editing && (
                    <EditorLoader
                        onCancel={() => setEditing(null)}
                        onSave={save}
                        uuid={editing.uuid}
                    />
                )}

                {!editing && (
                    <div className={classes.layout}>
                        {showSide && (
                            <Card className={classes.side} p={12} withBorder>
                                <TextInput
                                    aria-label={tr('Search the knowledge base', 'Поиск по базе')}
                                    leftSection={<TbSearch size={15} />}
                                    onChange={(event) => setQuery(event.currentTarget.value)}
                                    placeholder={tr('Search the base…', 'Поиск по базе…')}
                                    value={query}
                                />
                                <Button
                                    color="cyan"
                                    fullWidth
                                    leftSection={<TbPlus size={16} />}
                                    onClick={() => setEditing({ uuid: null })}
                                >
                                    {tr('New article', 'Новая статья')}
                                </Button>
                                <div className={classes.list}>
                                    {list.isLoading ? (
                                        <ListSkeleton />
                                    ) : (
                                        <Stack gap={2}>
                                            {pinned.map((article) => (
                                                <ArticleItem
                                                    active={selected === article.uuid}
                                                    article={article}
                                                    key={article.uuid}
                                                    onOpen={() => openArticle(article.uuid)}
                                                />
                                            ))}
                                            {showDictionary && (
                                                <UnstyledButton
                                                    className={classes.item}
                                                    data-active={dictionary || undefined}
                                                    onClick={openDictionary}
                                                >
                                                    <Group gap={6} wrap="nowrap">
                                                        <TbBook2
                                                            color="var(--mantine-color-cyan-4)"
                                                            size={14}
                                                            style={{ flexShrink: 0 }}
                                                        />
                                                        <Text
                                                            className={classes.itemTitle}
                                                            truncate
                                                        >
                                                            {tr('Dictionary', 'Словарь')}
                                                        </Text>
                                                    </Group>
                                                    <Text c="dimmed" fz={12} lineClamp={1}>
                                                        {search
                                                            ? `${tr('Found', 'Нашлось')}: ${wordsCount(foundTerms)}`
                                                            : foundTerms
                                                              ? `${wordsCount(foundTerms)} — ${tr('your words and abbreviations', 'ваши слова и сокращения')}`
                                                              : tr(
                                                                    'Empty for now — words from nodeservice can be moved here',
                                                                    'Пока пусто — можно перенести слова из nodeservice'
                                                                )}
                                                    </Text>
                                                </UnstyledButton>
                                            )}
                                            {(pinned.length > 0 || showDictionary) &&
                                                rest.length > 0 && (
                                                    <div className={classes.divider} />
                                                )}
                                            {rest.map((article) => (
                                                <ArticleItem
                                                    active={selected === article.uuid}
                                                    article={article}
                                                    key={article.uuid}
                                                    onOpen={() => openArticle(article.uuid)}
                                                />
                                            ))}
                                            {rest.length === 0 && (
                                                <Text
                                                    c="dimmed"
                                                    fz={12.5}
                                                    px={8}
                                                    py="md"
                                                    ta="center"
                                                >
                                                    {archived
                                                        ? tr(
                                                              'The archive is empty.',
                                                              'В архиве пусто.'
                                                          )
                                                        : search
                                                          ? tr(
                                                                'No articles found.',
                                                                'Статей не нашлось.'
                                                            )
                                                          : tr(
                                                                'No articles yet. Write the first one — or ask the assistant in a conversation: «save this as an article».',
                                                                'Статей пока нет. Напишите первую — или попросите ассистента в беседе: «сохрани это как статью».'
                                                            )}
                                                </Text>
                                            )}
                                        </Stack>
                                    )}
                                </div>
                                <UnstyledButton
                                    className={classes.archiveToggle}
                                    onClick={() => {
                                        setArchived(!archived)
                                        setParams({})
                                    }}
                                >
                                    {archived
                                        ? `← ${tr('Articles', 'Статьи')}`
                                        : `${tr('Show the archive', 'Показать архив')} →`}
                                </UnstyledButton>
                            </Card>
                        )}

                        {showPane && (
                            <Card className={classes.pane} p={0} withBorder>
                                {dictionary && (
                                    <KbDictionaryPane
                                        initialQuery={dictionaryQuery}
                                        key={dictionaryQuery}
                                        onBack={onBack}
                                    />
                                )}
                                {selected && (
                                    <KbArticlePane
                                        key={selected}
                                        onBack={onBack}
                                        onDelete={askRemove}
                                        onEdit={(article) => setEditing({ uuid: article.uuid })}
                                        onHistory={setHistoryOf}
                                        onRestore={(article) => void restore(article)}
                                        uuid={selected}
                                    />
                                )}
                                {!dictionary && !selected && !list.isLoading && (
                                    <Stack align="center" gap={6} m="auto" p="xl">
                                        <TbBook2 color="var(--mantine-color-dimmed)" size={28} />
                                        <Text c="dimmed" fz="sm" ta="center">
                                            {tr(
                                                'Pick an article on the left.',
                                                'Выберите статью слева.'
                                            )}
                                        </Text>
                                    </Stack>
                                )}
                            </Card>
                        )}
                    </div>
                )}

                <KbHistoryModal article={historyOf} onClose={() => setHistoryOf(null)} />
            </div>
        </AssistantNodesProvider>
    )
}
