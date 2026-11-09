import {
    ActionIcon,
    Button,
    Group,
    Menu,
    ScrollArea,
    Stack,
    Text,
    TextInput,
    UnstyledButton
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbDots, TbPencil, TbPlus, TbSearch, TbTrash } from 'react-icons/tb'

import {
    TAssistantConversation,
    useGetWaveAssistantConversations,
    waveAssistant
} from '@shared/api/hooks/wave/wave-assistant.hooks'

import { useAssistantDrawer } from './wave-assistant-drawer'
import classes from './wave-assistant.module.css'
import { dayGroup, dayGroupLabel, shortWhen, TDayGroup } from './wave-assistant.texts'

/** Wave: список бесед ассистента — «Новая беседа», поиск, группы по дням, переименовать и удалить. */
export function AssistantConversations({
    active,
    onNew,
    onPick
}: {
    active: null | string
    onNew: () => void
    onPick: (uuid: string) => void
}) {
    const [query, setQuery] = useState('')
    const [debounced] = useDebouncedValue(query.trim(), 300)
    const { data, isLoading } = useGetWaveAssistantConversations(debounced)
    const items = data ?? []
    const groups: TDayGroup[] = ['today', 'yesterday', 'earlier']

    const rename = (item: TAssistantConversation) => {
        let title = item.title
        modals.openConfirmModal({
            title: tr('Rename the conversation', 'Переименовать беседу'),
            centered: true,
            children: (
                <TextInput
                    data-autofocus
                    defaultValue={item.title}
                    maxLength={80}
                    onChange={(event) => {
                        title = event.currentTarget.value
                    }}
                />
            ),
            labels: { confirm: tr('Save', 'Сохранить'), cancel: tr('Cancel', 'Отмена') },
            confirmProps: { color: 'cyan' },
            onConfirm: () => {
                if (title.trim()) void waveAssistant.renameConversation(item.uuid, title.trim())
            }
        })
    }

    const remove = (item: TAssistantConversation) =>
        modals.openConfirmModal({
            title: tr('Delete the conversation?', 'Удалить беседу?'),
            centered: true,
            children: (
                <Text fz="sm">
                    {tr(
                        `«${item.title}» will be deleted with all messages. What the assistant wrote to the knowledge base stays there.`,
                        `«${item.title}» удалится со всеми сообщениями. Что ассистент записал в базу знаний, там и останется.`
                    )}
                </Text>
            ),
            labels: { confirm: tr('Delete', 'Удалить'), cancel: tr('Cancel', 'Отмена') },
            confirmProps: { color: 'red' },
            onConfirm: async () => {
                await waveAssistant.removeConversation(item.uuid)
                useAssistantDrawer.getState().forget(item.uuid)
                if (item.uuid === active) onNew()
            }
        })

    return (
        <Stack gap="sm" h="100%" style={{ minHeight: 0 }}>
            <Button
                color="cyan"
                fullWidth
                justify="flex-start"
                leftSection={<TbPlus size={16} />}
                onClick={onNew}
                variant="light"
            >
                {tr('New conversation', 'Новая беседа')}
            </Button>
            <TextInput
                leftSection={<TbSearch size={14} />}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder={tr('Search conversations', 'Найти в беседах')}
                size="sm"
                value={query}
            />
            <ScrollArea offsetScrollbars style={{ flex: 1, minHeight: 0 }}>
                <Stack gap="sm">
                    {!isLoading && items.length === 0 && (
                        <Text c="dimmed" fz="sm" px={10}>
                            {debounced
                                ? tr('Nothing found.', 'Ничего не нашлось.')
                                : tr('No conversations yet.', 'Бесед пока нет.')}
                        </Text>
                    )}
                    {groups.map((group) => {
                        const list = items.filter((item) => dayGroup(item.updatedAt) === group)
                        if (!list.length) return null
                        return (
                            <Stack gap={2} key={group}>
                                <Text c="dimmed" fw={600} fz={11} px={10} tt="uppercase">
                                    {dayGroupLabel(group)}
                                </Text>
                                {list.map((item) => (
                                    <Group
                                        className={classes.convItem}
                                        data-active={item.uuid === active || undefined}
                                        gap={4}
                                        key={item.uuid}
                                        wrap="nowrap"
                                    >
                                        <UnstyledButton
                                            onClick={() => onPick(item.uuid)}
                                            style={{ flex: 1, minWidth: 0 }}
                                        >
                                            <Text fz="sm" lineClamp={1}>
                                                {item.title}
                                            </Text>
                                            <Text c="dimmed" fz={11}>
                                                {item.running
                                                    ? tr('answering…', 'отвечает…')
                                                    : shortWhen(item.updatedAt)}
                                            </Text>
                                        </UnstyledButton>
                                        <Menu position="bottom-end" shadow="md" withinPortal>
                                            <Menu.Target>
                                                <ActionIcon
                                                    aria-label={tr('Actions', 'Действия')}
                                                    color="gray"
                                                    size="sm"
                                                    variant="subtle"
                                                >
                                                    <TbDots size={16} />
                                                </ActionIcon>
                                            </Menu.Target>
                                            <Menu.Dropdown>
                                                <Menu.Item
                                                    leftSection={<TbPencil size={14} />}
                                                    onClick={() => rename(item)}
                                                >
                                                    {tr('Rename', 'Переименовать')}
                                                </Menu.Item>
                                                <Menu.Item
                                                    color="red"
                                                    leftSection={<TbTrash size={14} />}
                                                    onClick={() => remove(item)}
                                                >
                                                    {tr('Delete', 'Удалить')}
                                                </Menu.Item>
                                            </Menu.Dropdown>
                                        </Menu>
                                    </Group>
                                ))}
                            </Stack>
                        )
                    })}
                </Stack>
            </ScrollArea>
        </Stack>
    )
}
