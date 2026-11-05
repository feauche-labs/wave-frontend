import {
    ActionIcon,
    Alert,
    Box,
    Button,
    Card,
    Group,
    Modal,
    SimpleGrid,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbAlertTriangle, TbChevronDown, TbChevronUp, TbPlus, TbTrash } from 'react-icons/tb'

import { useIsMobile } from '@shared/hooks'
import { IGuard, useCloseGuard, useReportGuard } from '@shared/hooks/use-close-guard'

import { WaveSiteIcon } from './wave-site-icon'
import { IWaveSite, normalizedUrl, siteErrors, SITES_MAX } from './wave-sites.texts'

/**
 * Wave: окно «Свои сайты» — до пяти ссылок: название и адрес, порядок стрелками, удалить, добавить. Сохраняется
 * в панели (и попадает в резервную копию). Закрывается кликом мимо или Esc; с несохранёнными правками — спросит.
 */

const failText = (error: unknown) =>
    error instanceof Error && error.message && error.message !== 'Request failed'
        ? error.message
        : tr(
              'No answer from the panel — check the connection and try again.',
              'Панель не ответила — проверьте связь и повторите.'
          )

function Body({
    demo,
    guard,
    onCancel,
    onDone,
    onSave,
    sites
}: {
    demo: boolean
    guard: IGuard
    /** «Отмена» — со стражем: правки есть — спросит. */
    onCancel: () => void
    /** После сохранения — закрыть без вопроса. */
    onDone: () => void
    onSave: (items: IWaveSite[]) => Promise<void>
    sites: IWaveSite[]
}) {
    const [rows, setRows] = useState<IWaveSite[]>(() => sites.map((site) => ({ ...site })))
    const [initial] = useState(() => JSON.stringify(sites))
    const [touched, setTouched] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    useReportGuard(guard, JSON.stringify(rows) !== initial, busy)

    const update = (id: string, patch: Partial<IWaveSite>) =>
        setRows((list) => list.map((row) => (row.id === id ? { ...row, ...patch } : row)))
    const move = (index: number, to: number) =>
        setRows((list) => {
            const next = [...list]
            const [row] = next.splice(index, 1)
            next.splice(to, 0, row)
            return next
        })
    const invalid = rows.some((row) => Object.values(siteErrors(row)).some(Boolean))

    const save = async () => {
        setTouched(true)
        if (invalid) return
        setBusy(true)
        setError('')
        try {
            await onSave(
                rows.map((row) => ({ ...row, name: row.name.trim(), url: normalizedUrl(row.url) }))
            )
            setBusy(false)
            onDone()
        } catch (failure) {
            setError(failText(failure))
            setBusy(false)
        }
    }

    return (
        <Stack gap="md">
            <Text c="dimmed" fz="sm">
                {tr(
                    'Up to five sites you need at hand: the name is how it is signed in the panel, the link is the site address. They open in a new tab; the panel takes the icon from the site itself.',
                    'До пяти сайтов, которые нужны под рукой: название — как подписать в панели, ссылка — адрес сайта. Открываются в новой вкладке; значок панель возьмёт с самого сайта.'
                )}
            </Text>
            {rows.length ? (
                <Stack gap="xs">
                    {rows.map((row, index) => {
                        const errors = touched ? siteErrors(row) : { name: null, url: null }
                        return (
                            <Card key={row.id} p="sm">
                                <Group align="center" gap="sm" wrap="nowrap">
                                    <Stack gap={2}>
                                        <ActionIcon
                                            aria-label={tr('Move up', 'Поднять выше')}
                                            color="gray"
                                            disabled={busy || index === 0}
                                            onClick={() => move(index, index - 1)}
                                            size="sm"
                                            variant="subtle"
                                        >
                                            <TbChevronUp size={15} />
                                        </ActionIcon>
                                        <ActionIcon
                                            aria-label={tr('Move down', 'Опустить ниже')}
                                            color="gray"
                                            disabled={busy || index === rows.length - 1}
                                            onClick={() => move(index, index + 1)}
                                            size="sm"
                                            variant="subtle"
                                        >
                                            <TbChevronDown size={15} />
                                        </ActionIcon>
                                    </Stack>
                                    <WaveSiteIcon demo={demo} site={row} size={20} />
                                    <SimpleGrid
                                        cols={{ base: 1, sm: 2 }}
                                        spacing="xs"
                                        style={{ flex: 1, minWidth: 0 }}
                                    >
                                        <TextInput
                                            aria-label={tr('Name', 'Название')}
                                            disabled={busy}
                                            error={errors.name}
                                            onChange={(event) =>
                                                update(row.id, { name: event.currentTarget.value })
                                            }
                                            placeholder={tr(
                                                'Name, e.g. Hosting',
                                                'Название, например «Хостинг»'
                                            )}
                                            value={row.name}
                                        />
                                        <TextInput
                                            aria-label={tr('Link', 'Ссылка')}
                                            autoCapitalize="none"
                                            disabled={busy}
                                            error={errors.url}
                                            inputMode="url"
                                            onBlur={(event) =>
                                                update(row.id, {
                                                    url: normalizedUrl(event.currentTarget.value)
                                                })
                                            }
                                            onChange={(event) =>
                                                update(row.id, { url: event.currentTarget.value })
                                            }
                                            placeholder="https://example.com"
                                            spellCheck={false}
                                            styles={{
                                                input: {
                                                    fontFamily:
                                                        'var(--mantine-font-family-monospace)'
                                                }
                                            }}
                                            value={row.url}
                                        />
                                    </SimpleGrid>
                                    <ActionIcon
                                        aria-label={tr('Remove the site', 'Удалить сайт')}
                                        color="red"
                                        disabled={busy}
                                        onClick={() =>
                                            setRows((list) =>
                                                list.filter((item) => item.id !== row.id)
                                            )
                                        }
                                        variant="subtle"
                                    >
                                        <TbTrash size={16} />
                                    </ActionIcon>
                                </Group>
                            </Card>
                        )
                    })}
                </Stack>
            ) : (
                <Box
                    p="lg"
                    style={{ border: '1px dashed rgb(255 255 255 / 12%)', borderRadius: 8 }}
                >
                    <Text c="dimmed" fz="sm" ta="center">
                        {tr(
                            'Empty so far — add the first link.',
                            'Пока пусто — добавьте первую ссылку.'
                        )}
                    </Text>
                </Box>
            )}
            <Group gap="sm">
                <Button
                    color="gray"
                    disabled={busy || rows.length >= SITES_MAX}
                    leftSection={<TbPlus size={16} />}
                    onClick={() =>
                        setRows((list) => [...list, { id: crypto.randomUUID(), name: '', url: '' }])
                    }
                    variant="light"
                >
                    {tr('Add a site', 'Добавить сайт')}
                </Button>
                <Text c="dimmed" fz={12.5}>
                    {tr(`${rows.length} of ${SITES_MAX}`, `${rows.length} из ${SITES_MAX}`)}
                </Text>
            </Group>
            {touched && invalid && (
                <Text c="red.4" fz="sm">
                    {tr('Fix the fields marked red.', 'Исправьте поля, отмеченные красным.')}
                </Text>
            )}
            {error && (
                <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
                    {error}
                </Alert>
            )}
            <Text c="dimmed" fz={12}>
                {tr(
                    'Kept in the panel and included in the backup.',
                    'Хранится в панели и попадает в резервную копию.'
                )}
            </Text>
            <Group gap="sm" justify="flex-end">
                <Button color="gray" disabled={busy} onClick={onCancel} variant="subtle">
                    {tr('Cancel', 'Отмена')}
                </Button>
                <Button color="cyan" loading={busy} onClick={() => void save()} variant="soft">
                    {tr('Save', 'Сохранить')}
                </Button>
            </Group>
        </Stack>
    )
}

export function WaveSitesModal({
    demo = false,
    onClose,
    onSave,
    opened,
    sites
}: {
    /** Витрина: вместо значков сайтов — буквы. */
    demo?: boolean
    onClose: () => void
    onSave: (items: IWaveSite[]) => Promise<void>
    opened: boolean
    sites: IWaveSite[]
}) {
    const isMobile = useIsMobile()
    const guard = useCloseGuard(onClose)
    return (
        <Modal
            fullScreen={isMobile}
            onClose={guard.close}
            opened={opened}
            size={680}
            title={
                <Text c="white" fw={700}>
                    {tr('Own sites', 'Свои сайты')}
                </Text>
            }
        >
            {opened && (
                <Body
                    demo={demo}
                    guard={guard}
                    onCancel={guard.close}
                    onDone={onClose}
                    onSave={onSave}
                    sites={sites}
                />
            )}
        </Modal>
    )
}
