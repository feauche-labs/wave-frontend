import {
    ActionIcon,
    Anchor,
    Badge,
    Button,
    Group,
    Loader,
    Modal,
    Skeleton,
    Stack,
    Text,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
    AssistantMarkdown,
    IMarkdownHeading,
    markdownHeadings
} from '@widgets/wave-assistant/wave-assistant-markdown'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { RefObject, useEffect, useMemo, useRef, useState } from 'react'
import {
    TbArrowBackUp,
    TbArrowLeft,
    TbHistory,
    TbMessageChatbot,
    TbPencil,
    TbTrash
} from 'react-icons/tb'
import { Link } from 'react-router'

import {
    TKbArticle,
    TKbSource,
    useGetKbArticle,
    useGetKbVersions,
    waveKnowledge
} from '@shared/api/hooks/wave/wave-knowledge.hooks'
import { ROUTES } from '@shared/constants'

import classes from './wave-knowledge.module.css'
import { editedByText, KB_SOURCE, updatedText, versionTimeText } from './wave-knowledge.texts'

/** Wave: «База знаний» — открытая статья: шапка с действиями, текст, оглавление справа, история версий. */

export function KbSourceBadge({ source }: { source: TKbSource }) {
    const { color, Icon, label } = KB_SOURCE[source]
    return (
        <Badge color={color} leftSection={<Icon size={12} />} radius="sm" tt="none" variant="light">
            {label()}
        </Badge>
    )
}

export function KbReadsBadge() {
    return (
        <Badge
            color="cyan"
            leftSection={<TbMessageChatbot size={12} />}
            radius="sm"
            tt="none"
            variant="light"
        >
            {tr('The assistant reads it', 'Читает ассистент')}
        </Badge>
    )
}

export function KbBackButton({ onBack }: { onBack?: () => void }) {
    if (!onBack) return null
    return (
        <Button
            color="gray"
            leftSection={<TbArrowLeft size={15} />}
            mb={8}
            ml={-8}
            onClick={onBack}
            size="xs"
            variant="subtle"
        >
            {tr('Back', 'Назад')}
        </Button>
    )
}

/** Оглавление справа: переход к разделу и подсветка текущего при прокрутке. */
function KbToc({
    items,
    scrollRef
}: {
    items: IMarkdownHeading[]
    scrollRef: RefObject<HTMLDivElement | null>
}) {
    const [active, setActive] = useState(items[0]?.id ?? '')
    // После нажатия в оглавлении подсветка остаётся на выбранном разделе, пока идёт плавная прокрутка.
    const pinnedUntil = useRef(0)

    useEffect(() => {
        const root = scrollRef.current
        if (!root || typeof IntersectionObserver === 'undefined') return undefined
        const heads = items
            .map((item) => root.querySelector<HTMLElement>(`#${CSS.escape(item.id)}`))
            .filter((head): head is HTMLElement => head !== null)
        const observer = new IntersectionObserver(
            (entries) => {
                if (Date.now() < pinnedUntil.current) return
                const visible = entries.filter((entry) => entry.isIntersecting)
                if (!visible.length) return
                const top = visible.reduce((a, b) =>
                    a.boundingClientRect.top <= b.boundingClientRect.top ? a : b
                )
                setActive(top.target.id)
            },
            { root, rootMargin: '0px 0px -68% 0px', threshold: 0 }
        )
        heads.forEach((head) => observer.observe(head))
        return () => observer.disconnect()
    }, [items, scrollRef])

    return (
        <nav aria-label={tr('Contents', 'Содержание статьи')} className={classes.toc}>
            <div className={classes.tocLabel}>{tr('Contents', 'Содержание')}</div>
            {items.map((item) => (
                <UnstyledButton
                    className={classes.tocItem}
                    data-active={active === item.id || undefined}
                    data-level={item.level}
                    key={item.id}
                    onClick={() => {
                        pinnedUntil.current = Date.now() + 1200
                        scrollRef.current
                            ?.querySelector(`#${CSS.escape(item.id)}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        setActive(item.id)
                    }}
                >
                    {item.text}
                </UnstyledButton>
            ))}
        </nav>
    )
}

function ArticleSkeleton() {
    return (
        <>
            <div className={classes.paneHead}>
                <Group justify="space-between">
                    <Skeleton height={24} radius="sm" width="45%" />
                    <Skeleton height={36} radius="md" width={120} />
                </Group>
            </div>
            <div className={classes.paneScroll}>
                <Stack gap="sm">
                    <Skeleton height={14} radius="sm" width="80%" />
                    <Skeleton height={14} radius="sm" />
                    <Skeleton height={14} radius="sm" width="70%" />
                    <Skeleton height={90} mt="sm" radius="md" />
                </Stack>
            </div>
        </>
    )
}

export function KbArticlePane({
    onBack,
    onDelete,
    onEdit,
    onHistory,
    onRestore,
    uuid
}: {
    onBack?: () => void
    onDelete: (article: TKbArticle) => void
    onEdit: (article: TKbArticle) => void
    onHistory: (article: TKbArticle) => void
    onRestore: (article: TKbArticle) => void
    uuid: string
}) {
    const { data: article, error, isLoading, refetch } = useGetKbArticle(uuid)
    const scrollRef = useRef<HTMLDivElement>(null)
    const toc = useMemo(() => markdownHeadings(article?.content ?? ''), [article?.content])

    if (isLoading) return <ArticleSkeleton />
    if (!article)
        return (
            <Stack align="center" gap="sm" m="auto" p="xl">
                <KbBackButton onBack={onBack} />
                <Text c="dimmed" fz="sm" ta="center">
                    {error instanceof Error
                        ? error.message
                        : tr('The article was not found.', 'Статья не найдена.')}
                </Text>
                <Button color="gray" onClick={() => void refetch()} size="xs" variant="light">
                    {tr('Try again', 'Повторить')}
                </Button>
            </Stack>
        )
    const about = article.kind === 'about'
    const assistantEdited = article.editedBy === 'assistant' && article.source !== 'assistant'

    return (
        <>
            <div className={classes.paneHead}>
                <KbBackButton onBack={onBack} />
                <Group align="flex-start" gap="sm" justify="space-between">
                    <Stack gap={6} miw={0} style={{ flex: '1 1 320px' }}>
                        <Group gap={8} wrap="wrap">
                            <Text className={classes.paneTitle}>{article.title}</Text>
                            {article.archived && (
                                <Badge color="yellow" radius="sm" tt="none" variant="light">
                                    {tr('In the archive', 'В архиве')}
                                </Badge>
                            )}
                            {!about && <KbSourceBadge source={article.source} />}
                            {about && <KbReadsBadge />}
                            {article.tags.map((tag) => (
                                <span className={classes.tag} key={tag}>
                                    {tag}
                                </span>
                            ))}
                        </Group>
                        {(onBack || assistantEdited) && (
                            <Text c="dimmed" fz={12}>
                                {tr('Updated', 'Обновлено')} {updatedText(article.updatedAt)}
                                {assistantEdited
                                    ? ` · ${tr('added to by the assistant', 'дописал ассистент')}`
                                    : ''}
                            </Text>
                        )}
                        {article.source === 'assistant' && article.conversationUuid && (
                            <Text c="dimmed" fz={12}>
                                {tr(
                                    'Written by the assistant at your request after the conversation',
                                    'Записал ассистент по вашей просьбе после беседы'
                                )}{' '}
                                <Anchor
                                    c="cyan.4"
                                    component={Link}
                                    fz={12}
                                    to={`${ROUTES.DASHBOARD.ASSISTANT}?conversation=${article.conversationUuid}`}
                                >
                                    «{article.conversationTitle ?? tr('conversation', 'беседа')}»
                                </Anchor>
                            </Text>
                        )}
                    </Stack>
                    <Group gap={8} wrap="nowrap">
                        {!onBack && !assistantEdited && (
                            <Text c="dimmed" fz={11.5} style={{ whiteSpace: 'nowrap' }}>
                                {tr('Updated', 'Обновлено')} {updatedText(article.updatedAt)}
                            </Text>
                        )}
                        <Button
                            color="gray"
                            leftSection={<TbPencil size={15} />}
                            onClick={() => onEdit(article)}
                            variant="light"
                        >
                            {tr('Edit', 'Изменить')}
                        </Button>
                        <Tooltip label={tr('Version history', 'История версий')}>
                            <ActionIcon
                                aria-label={tr('Version history', 'История версий')}
                                color="gray"
                                onClick={() => onHistory(article)}
                                size={36}
                                variant="light"
                            >
                                <TbHistory size={17} />
                            </ActionIcon>
                        </Tooltip>
                        {article.archived && (
                            <Button
                                color="cyan"
                                leftSection={<TbArrowBackUp size={15} />}
                                onClick={() => onRestore(article)}
                                variant="light"
                            >
                                {tr('Restore', 'Вернуть из архива')}
                            </Button>
                        )}
                        {!about && (
                            <Tooltip
                                label={
                                    article.archived
                                        ? tr('Delete for good', 'Удалить навсегда')
                                        : tr('Move to the archive', 'Убрать в архив')
                                }
                            >
                                <ActionIcon
                                    aria-label={
                                        article.archived
                                            ? tr('Delete for good', 'Удалить навсегда')
                                            : tr('Move to the archive', 'Убрать в архив')
                                    }
                                    color="red"
                                    onClick={() => onDelete(article)}
                                    size={36}
                                    variant="light"
                                >
                                    <TbTrash size={17} />
                                </ActionIcon>
                            </Tooltip>
                        )}
                    </Group>
                </Group>
            </div>
            <div className={classes.paneBody}>
                <div className={classes.paneScroll} ref={scrollRef}>
                    {about && (
                        <div className={classes.banner}>
                            {tr(
                                'The assistant reads this article at the start of every conversation. What it remembers from your words it adds at the end; if it wrote something wrong, fix or delete it.',
                                'Ассистент читает эту статью в начале каждой беседы. Что запомнил с ваших слов — дописывает в конец; если записал не так, поправьте или удалите.'
                            )}
                        </div>
                    )}
                    {article.content.trim() ? (
                        <AssistantMarkdown
                            className={classes.article}
                            headingIds
                            text={article.content}
                        />
                    ) : (
                        <Text c="dimmed" fz="sm">
                            {tr('The article is empty.', 'Статья пока пустая.')}
                        </Text>
                    )}
                </div>
                {toc.length >= 2 && <KbToc items={toc} scrollRef={scrollRef} />}
            </div>
        </>
    )
}

/** История версий: снимок перед каждой правкой, можно вернуть любой (как в nodeservice). */
export function KbHistoryModal({
    article,
    onClose
}: {
    article: null | TKbArticle
    onClose: () => void
}) {
    const { data, isLoading } = useGetKbVersions(article?.uuid ?? null, article !== null)
    const [busy, setBusy] = useState<null | string>(null)
    const revert = async (version: string, at: string) => {
        if (!article) return
        setBusy(version)
        try {
            await waveKnowledge.revert(article.uuid, version)
            onClose()
            notifications.show({
                color: 'teal',
                message: `${tr('The article is back to the version of', 'Статья вернулась к версии от')} ${versionTimeText(at)}.`,
                title: tr('Version restored', 'Версия возвращена')
            })
        } catch (error) {
            notifications.show({
                color: 'red',
                message: error instanceof Error ? error.message : String(error)
            })
        } finally {
            setBusy(null)
        }
    }
    return (
        <Modal
            centered
            onClose={onClose}
            opened={article !== null}
            size={480}
            title={tr('Version history', 'История версий')}
        >
            <Text c="dimmed" fz="sm" mb="md">
                «{article?.title}» —{' '}
                {tr(
                    'a copy is kept before every change. Any of them can be brought back; the current text then becomes a version too.',
                    'перед каждой правкой сохраняется копия. Вернуть можно любую — нынешний текст тогда тоже станет версией.'
                )}
            </Text>
            {isLoading && <Loader color="cyan" size="sm" />}
            {!isLoading && (data ?? []).length === 0 && (
                <Text c="dimmed" fz="sm" py="lg" ta="center">
                    {tr(
                        'No earlier versions yet — they appear after the first change.',
                        'Прежних версий пока нет — они появятся после первой правки.'
                    )}
                </Text>
            )}
            <Stack gap={6}>
                {(data ?? []).map((version) => (
                    <Group
                        gap="sm"
                        justify="space-between"
                        key={version.uuid}
                        style={{
                            background: 'var(--mantine-color-dark-6)',
                            border: '1px solid var(--mantine-color-dark-4)',
                            borderRadius: 10,
                            padding: '10px 12px'
                        }}
                        wrap="nowrap"
                    >
                        <Stack gap={0} miw={0}>
                            <Text c="white" fw={500} fz={13.5} truncate>
                                {version.title}
                            </Text>
                            <Text c="dimmed" fz={12}>
                                {tr('Version of', 'Версия от')} {versionTimeText(version.savedAt)} ·{' '}
                                {editedByText(version.editedBy)}
                            </Text>
                        </Stack>
                        <Button
                            color="gray"
                            leftSection={<TbArrowBackUp size={14} />}
                            loading={busy === version.uuid}
                            onClick={() => void revert(version.uuid, version.savedAt)}
                            size="xs"
                            style={{ flexShrink: 0 }}
                            variant="light"
                        >
                            {tr('Bring back', 'Вернуть')}
                        </Button>
                    </Group>
                ))}
            </Stack>
        </Modal>
    )
}
