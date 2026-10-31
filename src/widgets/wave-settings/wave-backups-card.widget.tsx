import {
    ActionIcon,
    Alert,
    Badge,
    Button,
    Code,
    Group,
    Loader,
    Modal,
    PasswordInput,
    Progress,
    SegmentedControl,
    Select,
    Stack,
    Switch,
    Table,
    Text,
    TextInput,
    ThemeIcon,
    Tooltip
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { notifications } from '@mantine/notifications'
import { useQueryClient } from '@tanstack/react-query'
import { ReactNode, useEffect, useRef, useState } from 'react'
import {
    TbAlertTriangle,
    TbArchive,
    TbBrandTelegram,
    TbCalendarTime,
    TbCircleCheck,
    TbCircleX,
    TbCloudUpload,
    TbDownload,
    TbHistory,
    TbLock,
    TbPlayerPlay,
    TbTrash,
    TbSend
} from 'react-icons/tb'

import {
    deleteWaveBackup,
    downloadWaveBackup,
    restoreWaveBackup,
    TWaveBackup,
    TWaveBackupJob,
    TWaveBackupSettings,
    uploadWaveBackup,
    useCreateWaveBackup,
    useGetWaveBackups,
    useSaveWaveBackupSettings,
    WAVE_BACKUPS_KEY
} from '@shared/api/hooks/wave/wave-backups.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { SettingsCardShared } from '@shared/ui/settings-card'

import { waitForPanel } from './wave-apply'
import {
    WaveCheckRow,
    WaveFill,
    WaveNumberField,
    WaveRows,
    WaveSaveBar,
    WaveSettingsGrid
} from './wave-settings-parts'
import classes from './wave-settings.module.css'

const KIND_LABEL: Record<TWaveBackup['kind'], string> = {
    schedule: 'On schedule',
    manual: 'Manual',
    upload: 'Uploaded',
    'before-restore': 'Before restore'
}

/** Что делается сейчас — понятными словами. */
const STEP_LABEL: Record<string, string> = {
    start: 'Starting…',
    dump: 'Copying the database…',
    verify: 'Checking the backup with a trial restore…',
    pack: 'Packing…',
    telegram: 'Sending to Telegram…',
    inspect: 'Reading the backup…',
    safety: 'Saving the current state just in case…',
    restore: 'Restoring the database…',
    swap: 'Switching to the restored database…',
    migrate: 'Updating the database structure…',
    restart: 'Restarting the panel…'
}

const formatSize = (bytes: number) =>
    bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} ${wt('MB')}`
        : `${Math.max(1, Math.round(bytes / 1024))} ${wt('KB')}`

const formatDate = (iso: string) =>
    new Date(iso).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    })

const formatWhen = (iso: string) => {
    const date = new Date(iso)
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    const today = new Date()
    const yesterday = new Date(today.getTime() - 86_400_000)
    const tomorrow = new Date(today.getTime() + 86_400_000)
    if (date.toDateString() === today.toDateString()) return `${wt('today at')} ${time}`
    if (date.toDateString() === yesterday.toDateString()) return `${wt('yesterday at')} ${time}`
    if (date.toDateString() === tomorrow.toDateString()) return `${wt('tomorrow at')} ${time}`
    return formatDate(iso)
}

const showError = (title: string, error: unknown) =>
    notifications.show({
        title,
        message: error instanceof Error ? error.message : String(error),
        color: 'red'
    })

/** Wave: резервные копии — список и действия (по образцу nodeservice и скрипта remnawave.sh). */
export function WaveBackupsCardWidget() {
    const queryClient = useQueryClient()
    const { data } = useGetWaveBackups()
    const { mutate: create, isPending: creating } = useCreateWaveBackup()
    const fileRef = useRef<HTMLInputElement>(null)
    const [uploading, setUploading] = useState<null | number>(null)
    const [restoreTarget, setRestoreTarget] = useState<null | TWaveBackup>(null)
    const [deleteTarget, setDeleteTarget] = useState<null | TWaveBackup>(null)
    const [restoring, setRestoring] = useState(false)

    const refresh = () => queryClient.invalidateQueries({ queryKey: WAVE_BACKUPS_KEY })
    const job = data?.job
    const running = job?.ok === null
    const last = data?.items.find((item) => item.kind !== 'upload')

    const startCreate = () =>
        create(
            {},
            {
                onSuccess: () => void refresh(),
                onError: (error) => showError(wt('Backups'), error)
            }
        )

    const onFile = async (file: File | undefined) => {
        if (!file) return
        setUploading(0)
        try {
            await uploadWaveBackup(file, setUploading)
            notifications.show({
                title: wt('Backups'),
                message: wt('The backup is uploaded — you can restore from it'),
                color: 'teal'
            })
            await refresh()
        } catch (error) {
            showError(wt('Backups'), error)
        } finally {
            setUploading(null)
            if (fileRef.current) fileRef.current.value = ''
        }
    }

    return (
        <SettingsCardShared.Container>
            <SettingsCardShared.Header
                description={wt(
                    'Database and panel keys — everything needed to bring the panel back'
                )}
                icon={<TbArchive size={24} />}
                iconColor="teal"
                iconVariant="soft"
                title={wt('Backups')}
            />
            <SettingsCardShared.Content>
                {!data ? (
                    <Group justify="center" py="xl">
                        <Loader color="cyan" type="dots" />
                    </Group>
                ) : (
                    <Stack gap="md">
                        {!data.tools.ok && (
                            <Alert
                                color="red"
                                icon={<TbAlertTriangle size={18} />}
                                radius="md"
                                variant="light"
                            >
                                {wt(
                                    'This build of the panel has no tools for database backups. Update the panel.'
                                )}
                            </Alert>
                        )}
                        {data.storage.persistent === false && (
                            <Alert
                                color="yellow"
                                icon={<TbAlertTriangle size={18} />}
                                radius="md"
                                variant="light"
                            >
                                <Stack gap={6}>
                                    <Text size="sm">
                                        {wt(
                                            'Backups are stored inside the container and will disappear when the panel is updated. Add a volume to the panel service in docker-compose.yml:'
                                        )}
                                    </Text>
                                    <Code block>
                                        {'      - wave-backups:/var/lib/wave/backups'}
                                    </Code>
                                    <Text c="dimmed" size="xs">
                                        {wt(
                                            'Until then, turn on sending backups to Telegram — they will be kept there.'
                                        )}
                                    </Text>
                                </Stack>
                            </Alert>
                        )}

                        <div className={classes.statusStrip}>
                            <Group gap="sm" wrap="nowrap">
                                {running ? (
                                    <Loader color="cyan" size="sm" />
                                ) : (
                                    <ThemeIcon
                                        color={job?.ok === false ? 'red' : last ? 'teal' : 'gray'}
                                        radius="xl"
                                        size="lg"
                                        variant="light"
                                    >
                                        {job?.ok === false ? (
                                            <TbCircleX size={20} />
                                        ) : (
                                            <TbCircleCheck size={20} />
                                        )}
                                    </ThemeIcon>
                                )}
                                <StatusText job={job} last={last} nextAt={data.nextAt} />
                            </Group>
                            <Group gap="xs" wrap="nowrap">
                                <input
                                    accept=".gz,.tgz,.enc,application/gzip"
                                    hidden
                                    onChange={(e) => void onFile(e.currentTarget.files?.[0])}
                                    ref={fileRef}
                                    type="file"
                                />
                                <Tooltip
                                    label={wt(
                                        'Also accepts a backup made by the remnawave.sh script'
                                    )}
                                    multiline
                                    w={240}
                                >
                                    <Button
                                        color="gray"
                                        disabled={running}
                                        leftSection={<TbCloudUpload size={16} />}
                                        loading={uploading !== null}
                                        onClick={() => fileRef.current?.click()}
                                        variant="light"
                                    >
                                        {wt('Upload backup')}
                                    </Button>
                                </Tooltip>
                                <Button
                                    color="teal"
                                    disabled={!data.tools.ok || running}
                                    leftSection={<TbPlayerPlay size={16} />}
                                    loading={creating}
                                    onClick={startCreate}
                                    variant="light"
                                >
                                    {wt('Create backup now')}
                                </Button>
                            </Group>
                        </div>
                        {uploading !== null && <Progress animated color="cyan" value={uploading} />}

                        {data.items.length === 0 ? (
                            <Text c="dimmed" py="md" size="sm" ta="center">
                                {wt(
                                    'No backups yet — press «Create backup now» or turn on the schedule.'
                                )}
                            </Text>
                        ) : (
                            <Table highlightOnHover verticalSpacing={8}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th>{wt('Created')}</Table.Th>
                                        <Table.Th>{wt('Kind')}</Table.Th>
                                        <Table.Th>{wt('Size')}</Table.Th>
                                        <Table.Th />
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {data.items.map((item) => (
                                        <BackupRow
                                            busy={running}
                                            item={item}
                                            key={item.name}
                                            onDelete={() => setDeleteTarget(item)}
                                            onRestore={() => setRestoreTarget(item)}
                                        />
                                    ))}
                                </Table.Tbody>
                            </Table>
                        )}
                    </Stack>
                )}
            </SettingsCardShared.Content>

            <RestoreModal
                item={restoreTarget}
                onClose={() => setRestoreTarget(null)}
                onStarted={() => {
                    setRestoreTarget(null)
                    setRestoring(true)
                    void refresh()
                }}
            />
            <DeleteModal
                item={deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onDone={() => void refresh()}
            />
            {restoring && <RestoreProgress job={job} onClose={() => setRestoring(false)} />}
        </SettingsCardShared.Container>
    )
}

function StatusText({
    job,
    last,
    nextAt
}: {
    job: null | TWaveBackupJob | undefined
    last: TWaveBackup | undefined
    nextAt: null | string
}) {
    if (job?.ok === null) {
        return (
            <Stack gap={0}>
                <Text fw={600} size="sm">
                    {job.kind === 'restore' ? wt('Restoring') : wt('Making a backup')}
                </Text>
                <Text c="dimmed" size="xs">
                    {wt(STEP_LABEL[job.step] ?? job.step)}
                </Text>
            </Stack>
        )
    }
    if (job?.ok === false) {
        return (
            <Stack gap={0}>
                <Text c="red.4" fw={600} size="sm">
                    {job.kind === 'restore' ? wt('Restore failed') : wt('Backup failed')}
                </Text>
                <Text c="dimmed" size="xs">
                    {job.error}
                </Text>
            </Stack>
        )
    }
    return (
        <Stack gap={0}>
            <Text fw={600} size="sm">
                {last
                    ? `${wt('Last backup:')} ${formatWhen(last.createdAt)}`
                    : wt('No backups yet')}
            </Text>
            <Text c="dimmed" size="xs">
                {nextAt
                    ? `${wt('Next on schedule:')} ${formatWhen(nextAt)}`
                    : wt('Schedule is off — turn it on below')}
            </Text>
        </Stack>
    )
}

function BackupRow({
    busy,
    item,
    onDelete,
    onRestore
}: {
    busy: boolean
    item: TWaveBackup
    onDelete: () => void
    onRestore: () => void
}) {
    return (
        <Table.Tr>
            <Table.Td>
                <Group gap={6} wrap="nowrap">
                    <Text ff="monospace" size="sm">
                        {formatDate(item.createdAt)}
                    </Text>
                    {item.verified === true && (
                        <Tooltip label={wt('Checked by a trial restore')}>
                            <TbCircleCheck color="var(--mantine-color-teal-5)" size={15} />
                        </Tooltip>
                    )}
                    {item.verified === false && (
                        <Tooltip
                            label={wt('The trial restore failed — this backup may be damaged')}
                        >
                            <TbCircleX color="var(--mantine-color-red-5)" size={15} />
                        </Tooltip>
                    )}
                    {item.encrypted && (
                        <Tooltip label={wt('Protected with a password')}>
                            <TbLock color="var(--mantine-color-yellow-5)" size={15} />
                        </Tooltip>
                    )}
                    {item.telegram?.sentAt && (
                        <Tooltip label={wt('Sent to Telegram')}>
                            <TbBrandTelegram color="var(--mantine-color-blue-5)" size={15} />
                        </Tooltip>
                    )}
                    {item.telegram?.error && (
                        <Tooltip
                            label={`${wt('Not sent to Telegram')}: ${item.telegram.error}`}
                            multiline
                            w={260}
                        >
                            <TbBrandTelegram color="var(--mantine-color-red-5)" size={15} />
                        </Tooltip>
                    )}
                </Group>
            </Table.Td>
            <Table.Td>
                <Group gap={6} wrap="nowrap">
                    <Badge color="gray" size="sm" variant="light">
                        {wt(KIND_LABEL[item.kind])}
                    </Badge>
                    {item.source === 'remnawave.sh' && (
                        <Badge color="grape" size="sm" variant="light">
                            remnawave.sh
                        </Badge>
                    )}
                </Group>
            </Table.Td>
            <Table.Td>
                <Text size="sm">{formatSize(item.size)}</Text>
            </Table.Td>
            <Table.Td>
                <Group gap={4} justify="flex-end" wrap="nowrap">
                    <Tooltip label={wt('Download')}>
                        <ActionIcon
                            color="gray"
                            onClick={() =>
                                void downloadWaveBackup(item.name).catch((error: unknown) =>
                                    showError(wt('Backups'), error)
                                )
                            }
                            variant="subtle"
                        >
                            <TbDownload size={16} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label={wt('Restore')}>
                        <ActionIcon
                            color="orange"
                            disabled={busy}
                            onClick={onRestore}
                            variant="subtle"
                        >
                            <TbHistory size={16} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label={wt('Delete')}>
                        <ActionIcon color="red" disabled={busy} onClick={onDelete} variant="subtle">
                            <TbTrash size={16} />
                        </ActionIcon>
                    </Tooltip>
                </Group>
            </Table.Td>
        </Table.Tr>
    )
}

const CONFIRM_WORD = 'ВОССТАНОВИТЬ'

function RestoreModal({
    item,
    onClose,
    onStarted
}: {
    item: null | TWaveBackup
    onClose: () => void
    onStarted: () => void
}) {
    const [adminPassword, setAdminPassword] = useState('')
    const [password, setPassword] = useState('')
    const [confirm, setConfirm] = useState('')
    const [sending, setSending] = useState(false)

    const reset = () => {
        setAdminPassword('')
        setPassword('')
        setConfirm('')
    }

    const start = async () => {
        if (!item) return
        setSending(true)
        try {
            await restoreWaveBackup(item.name, {
                confirm: confirm.trim().toUpperCase(),
                adminPassword,
                password: password || undefined
            })
            reset()
            onStarted()
        } catch (error) {
            showError(wt('Restore'), error)
        } finally {
            setSending(false)
        }
    }

    return (
        <Modal
            centered
            onClose={() => {
                reset()
                onClose()
            }}
            opened={!!item}
            title={wt('Restore from backup')}
        >
            {item && (
                <Stack gap="md">
                    <Alert
                        color="orange"
                        icon={<TbAlertTriangle size={18} />}
                        radius="md"
                        variant="light"
                    >
                        <Text size="sm">
                            {wt('The panel will return to the state of')}{' '}
                            {formatWhen(item.createdAt)}.{' '}
                            {wt(
                                'Everything changed after that will be lost. Before restoring, the panel saves the current state as a separate backup, then restarts.'
                            )}
                        </Text>
                    </Alert>
                    {item.source === 'remnawave.sh' && (
                        <Text c="dimmed" size="sm">
                            {wt(
                                'Backup from remnawave.sh: the panel database is restored, your current login stays the same.'
                            )}
                        </Text>
                    )}
                    {item.encrypted && (
                        <PasswordInput
                            label={wt('Backup password')}
                            onChange={(e) => setPassword(e.currentTarget.value)}
                            value={password}
                        />
                    )}
                    <PasswordInput
                        description={wt('The one you use to log in to the panel')}
                        label={wt('Your panel password')}
                        onChange={(e) => setAdminPassword(e.currentTarget.value)}
                        value={adminPassword}
                    />
                    <TextInput
                        description={wt('So that nothing is restored by accident')}
                        label={`${wt('Type the word')} ${CONFIRM_WORD}`}
                        onChange={(e) => setConfirm(e.currentTarget.value)}
                        placeholder={CONFIRM_WORD}
                        value={confirm}
                    />
                    <Group justify="flex-end">
                        <Button
                            onClick={() => {
                                reset()
                                onClose()
                            }}
                            variant="subtle"
                        >
                            {wt('Cancel')}
                        </Button>
                        <Button
                            color="red"
                            variant="soft"
                            disabled={
                                confirm.trim().toUpperCase() !== CONFIRM_WORD ||
                                !adminPassword ||
                                (item.encrypted && !password)
                            }
                            loading={sending}
                            onClick={() => void start()}
                        >
                            {wt('Restore')}
                        </Button>
                    </Group>
                </Stack>
            )}
        </Modal>
    )
}

function DeleteModal({
    item,
    onClose,
    onDone
}: {
    item: null | TWaveBackup
    onClose: () => void
    onDone: () => void
}) {
    const [busy, setBusy] = useState(false)

    const remove = async (name: string) => {
        setBusy(true)
        try {
            await deleteWaveBackup(name)
            onDone()
            onClose()
        } catch (error) {
            showError(wt('Backups'), error)
        } finally {
            setBusy(false)
        }
    }

    return (
        <Modal centered onClose={onClose} opened={!!item} title={wt('Delete backup?')}>
            {item && (
                <Stack gap="md">
                    <Text size="sm">
                        {wt('Backup of')} {formatWhen(item.createdAt)} ({formatSize(item.size)}){' '}
                        {wt('will be deleted from the server. This cannot be undone.')}
                    </Text>
                    <Group justify="flex-end">
                        <Button onClick={onClose} variant="subtle">
                            {wt('Cancel')}
                        </Button>
                        <Button
                            color="red"
                            loading={busy}
                            onClick={() => void remove(item.name)}
                            variant="soft"
                        >
                            {wt('Delete')}
                        </Button>
                    </Group>
                </Stack>
            )}
        </Modal>
    )
}

/** Окно на время восстановления: шаги, потом перезапуск панели и обновление страницы. */
function RestoreProgress({
    job,
    onClose
}: {
    job: null | TWaveBackupJob | undefined
    onClose: () => void
}) {
    const reloading = useRef(false)
    const failed = job?.kind === 'restore' && job.ok === false
    const done = job?.kind === 'restore' && job.ok === true

    // Восстановление закончилось — панель перезапускается; дождаться и обновить страницу (данные другие).
    useEffect(() => {
        if (!done || reloading.current) return
        reloading.current = true
        void waitForPanel().then(() => window.location.reload())
    }, [done])

    return (
        <Modal
            centered
            closeOnClickOutside={false}
            closeOnEscape={false}
            onClose={onClose}
            opened
            overlayProps={{ backgroundOpacity: 0.6, blur: 4 }}
            size="sm"
            withCloseButton={failed}
        >
            <Stack align="center" gap="sm" py="md">
                {failed ? (
                    <>
                        <ThemeIcon color="red" radius="xl" size="xl" variant="light">
                            <TbCircleX size={26} />
                        </ThemeIcon>
                        <Text fw={600}>{wt('Restore failed')}</Text>
                        <Text c="dimmed" size="sm" ta="center">
                            {job?.error}
                        </Text>
                        <Text c="dimmed" size="xs" ta="center">
                            {wt('The panel was not changed.')}
                        </Text>
                        <Button color="gray" onClick={onClose} variant="light">
                            {wt('Close')}
                        </Button>
                    </>
                ) : (
                    <>
                        <Loader color="cyan" type="dots" />
                        <Text fw={600}>{wt('Restoring')}</Text>
                        <Text c="dimmed" size="sm" ta="center">
                            {done
                                ? wt('Restarting the panel…')
                                : wt(STEP_LABEL[job?.step ?? 'start'] ?? 'Starting…')}
                        </Text>
                        <Text c="dimmed" size="xs" ta="center">
                            {wt('Do not close the page — it will refresh by itself.')}
                        </Text>
                    </>
                )}
            </Stack>
        </Modal>
    )
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Wave: раздел «Резервные копии» — список, расписание, доставка и пароль; одна полоса «Сохранить». */
export function WaveBackupsSection() {
    const { data } = useGetWaveBackups()
    return (
        <ScheduleForm
            key={data ? JSON.stringify(data.settings) : 'loading'}
            list={<WaveBackupsCardWidget />}
            settings={data?.settings ?? null}
        />
    )
}

function ScheduleForm({
    list,
    settings: loaded
}: {
    list: ReactNode
    settings: null | TWaveBackupSettings
}) {
    if (!loaded) return <>{list}</>
    return <ScheduleFormLoaded list={list} settings={loaded} />
}

function ScheduleFormLoaded({
    list,
    settings
}: {
    list: ReactNode
    settings: TWaveBackupSettings
}) {
    const queryClient = useQueryClient()
    const { mutate: save, isPending } = useSaveWaveBackupSettings()
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const [initial] = useState(() => ({
        enabled: settings.enabled,
        frequency: settings.frequency,
        everyHours: settings.everyHours,
        time: settings.time,
        weekday: settings.weekday,
        keep: settings.keep,
        toTelegram: settings.toTelegram,
        otherChat: !!settings.chat,
        chat: settings.chat?.split(':')[0] ?? '',
        topic: settings.chat?.split(':')[1] ?? '',
        encrypt: settings.hasPassword,
        password: ''
    }))
    const [form, setForm] = useState(initial)
    const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }))
    const dirty = JSON.stringify(form) !== JSON.stringify(initial)
    const scheduled = form.enabled

    const submit = () => {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) {
            notifications.show({
                title: wt('Not saved'),
                message: wt('Time must look like 03:00'),
                color: 'red'
            })
            return
        }
        if (form.encrypt && !settings.hasPassword && !form.password) {
            notifications.show({
                title: wt('Not saved'),
                message: wt('Enter a password to encrypt backups'),
                color: 'red'
            })
            return
        }
        const chatId = form.chat.trim()
        const topic = form.topic.trim()
        const chat = form.otherChat && chatId ? (topic ? `${chatId}:${topic}` : chatId) : null
        save(
            {
                variables: {
                    enabled: form.enabled,
                    frequency: form.frequency,
                    everyHours: form.everyHours,
                    time: form.time,
                    weekday: form.weekday,
                    keep: form.keep,
                    timezone: browserZone,
                    toTelegram: form.toTelegram,
                    chat,
                    password: !form.encrypt
                        ? settings.hasPassword
                            ? ''
                            : undefined
                        : form.password || undefined
                }
            },
            {
                onSuccess: () => {
                    notifications.show({
                        title: wt('Saved'),
                        message: wt('Backup schedule saved'),
                        color: 'teal'
                    })
                    void queryClient.invalidateQueries({ queryKey: WAVE_BACKUPS_KEY })
                },
                onError: (error) => showError(wt('Not saved'), error)
            }
        )
    }

    const toggle = (key: 'enabled' | 'encrypt' | 'otherChat' | 'toTelegram', disabled = false) => (
        <Switch
            checked={form[key]}
            color="teal.8"
            disabled={disabled}
            onChange={(e) => set({ [key]: e.currentTarget.checked })}
            size="md"
        />
    )

    return (
        <Stack gap="md">
            {list}
            <WaveSettingsGrid>
                <SettingsCardShared.Container>
                    <SettingsCardShared.Header
                        description={wt('When to make backups and where to send them')}
                        icon={<TbCalendarTime size={24} />}
                        iconColor="teal"
                        iconVariant="soft"
                        title={wt('Schedule')}
                    />
                    <SettingsCardShared.Content>
                        <WaveRows valueWidth={320}>
                            <WaveCheckRow
                                description={`${wt('Time — by your clock')} (${browserZone})`}
                                title={wt('Make backups on schedule')}
                                toggle={toggle('enabled')}
                            />
                            <WaveCheckRow
                                description={wt('From every hour to once a week')}
                                title={wt('How often')}
                                value={
                                    <WaveFill>
                                        <SegmentedControl
                                            data={[
                                                { value: 'hours', label: wt('By hours') },
                                                { value: 'day', label: wt('Every day') },
                                                { value: 'week', label: wt('Every week') }
                                            ]}
                                            disabled={!scheduled}
                                            fullWidth
                                            onChange={(frequency) =>
                                                set({
                                                    frequency: frequency as typeof form.frequency
                                                })
                                            }
                                            value={form.frequency}
                                        />
                                    </WaveFill>
                                }
                            />
                            {form.frequency === 'hours' ? (
                                <WaveCheckRow
                                    description={wt('From every hour to once a day')}
                                    title={wt('Every')}
                                    value={
                                        <WaveNumberField
                                            disabled={!scheduled}
                                            label={wt('Every')}
                                            max={23}
                                            min={1}
                                            onChange={(value) => set({ everyHours: value || 1 })}
                                            unit={wt('h')}
                                            value={form.everyHours}
                                        />
                                    }
                                />
                            ) : (
                                <WaveCheckRow
                                    description={
                                        form.frequency === 'week'
                                            ? wt('Day of the week and time')
                                            : wt('Every day at this time')
                                    }
                                    title={wt('When')}
                                    value={
                                        <WaveFill>
                                            <Group gap="xs" grow wrap="nowrap">
                                                {form.frequency === 'week' && (
                                                    <Select
                                                        allowDeselect={false}
                                                        aria-label={wt('Day')}
                                                        data={WEEKDAYS.map((day, index) => ({
                                                            value: String(index + 1),
                                                            label: wt(day)
                                                        }))}
                                                        disabled={!scheduled}
                                                        onChange={(v) =>
                                                            v && set({ weekday: Number(v) })
                                                        }
                                                        value={String(form.weekday)}
                                                    />
                                                )}
                                                <TimeInput
                                                    aria-label={wt('Time')}
                                                    disabled={!scheduled}
                                                    onChange={(e) =>
                                                        set({ time: e.currentTarget.value })
                                                    }
                                                    value={form.time}
                                                />
                                            </Group>
                                        </WaveFill>
                                    }
                                />
                            )}
                            <WaveCheckRow
                                description={wt('Older ones are deleted')}
                                title={wt('Keep')}
                                value={
                                    <WaveNumberField
                                        disabled={!scheduled}
                                        label={wt('Keep')}
                                        max={500}
                                        min={1}
                                        onChange={(value) => set({ keep: value || 1 })}
                                        unit={wt('copies')}
                                        value={form.keep}
                                    />
                                }
                            />
                        </WaveRows>
                    </SettingsCardShared.Content>
                </SettingsCardShared.Container>

                <SettingsCardShared.Container>
                    <SettingsCardShared.Header
                        description={wt('Where backups go and how they are protected')}
                        icon={<TbSend size={24} />}
                        iconColor="blue"
                        iconVariant="soft"
                        title={wt('Delivery and password')}
                    />
                    <SettingsCardShared.Content>
                        <WaveRows valueWidth={320}>
                            <WaveCheckRow
                                description={wt('Large files are sent in parts')}
                                title={wt('Send backups to Telegram')}
                                toggle={toggle('toTelegram')}
                            />
                            <WaveCheckRow
                                description={wt('Off — to the same chat as notifications')}
                                title={wt('Own chat for backups')}
                                toggle={toggle('otherChat', !form.toTelegram)}
                                value={
                                    <WaveFill>
                                        <Group gap="xs" wrap="nowrap">
                                            <TextInput
                                                aria-label={wt('Chat ID')}
                                                disabled={!form.toTelegram || !form.otherChat}
                                                onChange={(e) =>
                                                    set({ chat: e.currentTarget.value })
                                                }
                                                placeholder="-1001234567890"
                                                style={{ flex: 1 }}
                                                value={form.chat}
                                            />
                                            <TextInput
                                                aria-label={wt('Topic')}
                                                disabled={!form.toTelegram || !form.otherChat}
                                                onChange={(e) =>
                                                    set({ topic: e.currentTarget.value })
                                                }
                                                placeholder={wt('Topic')}
                                                value={form.topic}
                                                w={90}
                                            />
                                        </Group>
                                    </WaveFill>
                                }
                            />
                            <WaveCheckRow
                                description={wt(
                                    'Keep the password — without it the backup cannot be restored'
                                )}
                                title={wt('Encrypt backups')}
                                toggle={toggle('encrypt')}
                                value={
                                    <WaveFill>
                                        <PasswordInput
                                            aria-label={wt('Backup password')}
                                            disabled={!form.encrypt}
                                            onChange={(e) =>
                                                set({ password: e.currentTarget.value })
                                            }
                                            placeholder={
                                                settings.hasPassword
                                                    ? wt('Saved — enter a new one to replace')
                                                    : wt('Password')
                                            }
                                            value={form.password}
                                        />
                                    </WaveFill>
                                }
                            />
                        </WaveRows>
                    </SettingsCardShared.Content>
                </SettingsCardShared.Container>
            </WaveSettingsGrid>

            <WaveSaveBar
                dirty={dirty}
                onReset={() => setForm(initial)}
                onSave={submit}
                pending={isPending}
            />
        </Stack>
    )
}
