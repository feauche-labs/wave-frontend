import {
    Alert,
    Badge,
    Button,
    Chip,
    Group,
    NumberInput,
    Paper,
    PasswordInput,
    SegmentedControl,
    Select,
    SimpleGrid,
    Stack,
    Switch,
    TagsInput,
    Text,
    TextInput,
    ThemeIcon
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { WaveRow } from '@widgets/wave-settings/wave-settings-parts'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    TbCircleCheck,
    TbCircleMinus,
    TbInfoCircle,
    TbLoader2,
    TbSend,
    TbShieldLock
} from 'react-icons/tb'

import { useGetWaveBackups } from '@shared/api/hooks/wave/wave-backups.hooks'
import { useTestWaveTelegram } from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { syncServerLanguage } from '@shared/ui/language-picker/language-picker.shared'

import classes from './wave-setup.module.css'

export interface IWaveSetupValues {
    bkDay: string
    bkEveryHours: number
    bkFrequency: string
    bkKeep: number
    bkPassword: string
    bkTime: string
    bkPasswordSaved: boolean
    bkToTelegram: boolean
    /** Текущий пароль — нужен, только если меняют логин или пароль. */
    currentPassword: string
    language: string
    login: string
    logoUrl: string
    panelName: string
    password: string
    password2: string
    rmExpire: boolean
    rmExpireValues: string[]
    rmNever: boolean
    rmNeverValues: string[]
    rmTraffic: boolean
    rmTrafficValues: string[]
    tgChat: string
    tgEnabled: boolean
    tgSend: string[]
    tgToken: string
    /** Токен уже сохранён в панели (само значение не показываем). */
    tgTokenSaved: boolean
    tgTopic: string
}

export const WAVE_SETUP_DEFAULTS: IWaveSetupValues = {
    language: 'ru',
    panelName: 'Wave',
    logoUrl: '',
    login: 'admin',
    password: '',
    password2: '',
    currentPassword: '',
    tgEnabled: true,
    tgToken: '',
    tgTokenSaved: false,
    tgChat: '',
    tgTopic: '',
    tgSend: ['users', 'nodes', 'crm', 'service', 'integrations'],
    bkFrequency: 'day',
    bkEveryHours: 6,
    bkTime: '03:00',
    bkDay: 'Sunday',
    bkKeep: 7,
    bkToTelegram: true,
    bkPassword: '',
    bkPasswordSaved: false,
    rmTraffic: true,
    rmTrafficValues: ['80', '95'],
    rmExpire: true,
    rmExpireValues: ['-72', '-24'],
    rmNever: false,
    rmNeverValues: ['24']
}

export interface IWaveSetupStepProps {
    set: (patch: Partial<IWaveSetupValues>) => void
    values: IWaveSetupValues
}

const TG_CATEGORIES = [
    { value: 'users', label: 'Users' },
    { value: 'nodes', label: 'Nodes' },
    { value: 'crm', label: 'Node payments' },
    { value: 'service', label: 'Service' },
    { value: 'tblocker', label: 'Torrent blocker' }
] as const

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Шаг 1: язык, название и логотип на странице входа. */
export function WaveSetupPanelStep({ set, values }: IWaveSetupStepProps) {
    const { i18n } = useTranslation()

    return (
        <Stack gap="lg">
            <Stack gap={6}>
                <Text fw={500} size="sm">
                    {wt('Panel language')}
                </Text>
                <SegmentedControl
                    data={[
                        { value: 'ru', label: 'Русский' },
                        { value: 'en', label: 'English' }
                    ]}
                    onChange={(language) => {
                        set({ language })
                        i18n.changeLanguage(language)
                        syncServerLanguage(language)
                    }}
                    value={values.language}
                    w={280}
                />
                <Text c="dimmed" size="xs">
                    {wt('Telegram notifications will come in the same language')}
                </Text>
            </Stack>
            <TextInput
                description={wt('Shown on the login page')}
                label={wt('Panel name')}
                onChange={(e) => set({ panelName: e.currentTarget.value })}
                value={values.panelName}
            />
            <TextInput
                description={wt(
                    'Picture for the login page. Leave empty — the Wave sign will be shown.'
                )}
                label={wt('Logo link')}
                onChange={(e) => set({ logoUrl: e.currentTarget.value })}
                placeholder="https://example.com/logo.png"
                value={values.logoUrl}
            />
        </Stack>
    )
}

/** Шаг 2: логин и пароль; двухфакторка встанет сюда позже. */
export function WaveSetupLoginStep({ set, values }: IWaveSetupStepProps) {
    const mismatch = values.password2 !== '' && values.password !== values.password2

    return (
        <Stack gap="lg">
            <TextInput
                description={wt('The name you use to log in to the panel')}
                label={wt('Login name')}
                onChange={(e) => set({ login: e.currentTarget.value })}
                value={values.login}
            />
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <PasswordInput
                    description={wt('Leave empty to keep the current one')}
                    label={wt('New password')}
                    onChange={(e) => set({ password: e.currentTarget.value })}
                    value={values.password}
                />
                <PasswordInput
                    description={wt('To make sure there is no typo')}
                    error={mismatch ? wt('Passwords do not match') : undefined}
                    label={wt('Repeat the password')}
                    onChange={(e) => set({ password2: e.currentTarget.value })}
                    value={values.password2}
                />
            </SimpleGrid>
            <PasswordInput
                description={wt('Needed only if you change the login or the password')}
                label={wt('Current password')}
                onChange={(e) => set({ currentPassword: e.currentTarget.value })}
                value={values.currentPassword}
            />
            <Paper p="md" radius="md" style={{ borderStyle: 'dashed', opacity: 0.75 }} withBorder>
                <Group gap="md" wrap="nowrap">
                    <ThemeIcon color="gray" radius="md" size="lg" variant="light">
                        <TbShieldLock size={20} />
                    </ThemeIcon>
                    <Stack gap={0} style={{ flex: 1 }}>
                        <Text fw={500} size="sm">
                            {wt('Two-factor protection')}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {wt('A code from the app on every login. Will appear here soon.')}
                        </Text>
                    </Stack>
                    <Badge color="gray" variant="light">
                        {wt('Soon')}
                    </Badge>
                </Group>
            </Paper>
        </Stack>
    )
}

/** Шаг 3: бот, чат, проверочное сообщение и что присылать. */
export function WaveSetupTelegramStep({ set, values }: IWaveSetupStepProps) {
    const [test, setTest] = useState<'idle' | 'ok'>('idle')
    const { mutate: sendTest, isPending: sending } = useTestWaveTelegram()
    const off = !values.tgEnabled

    return (
        <Stack gap="lg">
            <WaveRow
                control={
                    <Switch
                        checked={values.tgEnabled}
                        color="teal.8"
                        onChange={(e) => set({ tgEnabled: e.currentTarget.checked })}
                        size="md"
                    />
                }
                description={wt('Messages come from your bot to the chat you choose')}
                title={wt('Send notifications to Telegram')}
            />
            <PasswordInput
                description={wt('Get it from @BotFather. Stored encrypted.')}
                disabled={off}
                label={wt('Bot token')}
                onChange={(e) => set({ tgToken: e.currentTarget.value })}
                placeholder={
                    values.tgTokenSaved
                        ? wt('Saved — enter a new one to replace')
                        : '7123456789:AAH…'
                }
                value={values.tgToken}
            />
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <TextInput
                    description={wt('Group, channel or your personal chat')}
                    disabled={off}
                    label={wt('Chat ID')}
                    onChange={(e) => set({ tgChat: e.currentTarget.value })}
                    placeholder="-1001234567890"
                    value={values.tgChat}
                />
                <TextInput
                    description={wt('Only for groups with topics')}
                    disabled={off}
                    label={wt('Topic')}
                    onChange={(e) => set({ tgTopic: e.currentTarget.value })}
                    placeholder={wt('optional')}
                    value={values.tgTopic}
                />
            </SimpleGrid>
            <Group gap="sm">
                <Button
                    color="gray"
                    disabled={off}
                    leftSection={<TbSend size={16} />}
                    loading={sending}
                    onClick={() =>
                        sendTest(
                            {
                                variables: {
                                    chat: values.tgChat.trim(),
                                    topic: values.tgTopic.trim() || undefined,
                                    token: values.tgToken.trim() || undefined
                                }
                            },
                            {
                                onSuccess: () => setTest('ok'),
                                onError: (error) => {
                                    setTest('idle')
                                    notifications.show({
                                        title: 'Telegram',
                                        message: error.message,
                                        color: 'red'
                                    })
                                }
                            }
                        )
                    }
                    variant="light"
                >
                    {wt('Send test message')}
                </Button>
                {test === 'ok' && !off && (
                    <Group gap={6}>
                        <TbCircleCheck color="var(--mantine-color-teal-5)" size={18} />
                        <Text c="teal.4" size="sm">
                            {wt('Sent — check the chat')}
                        </Text>
                    </Group>
                )}
            </Group>
            <Stack gap={8}>
                <Text fw={500} size="sm">
                    {wt('What to send')}
                </Text>
                <Chip.Group multiple onChange={(tgSend) => set({ tgSend })} value={values.tgSend}>
                    <Group gap="xs">
                        {TG_CATEGORIES.map((category) => (
                            <Chip
                                color="teal"
                                disabled={off}
                                key={category.value}
                                value={category.value}
                                variant="light"
                            >
                                {wt(category.label)}
                            </Chip>
                        ))}
                    </Group>
                </Chip.Group>
            </Stack>
        </Stack>
    )
}

/** Шаг 4: как часто делать копии, сколько хранить, Telegram и пароль. */
export function WaveSetupBackupsStep({ set, values }: IWaveSetupStepProps) {
    const weekly = values.bkFrequency === 'week'
    const hourly = values.bkFrequency === 'hours'

    return (
        <Stack gap="lg">
            <Stack gap={6}>
                <Text fw={500} size="sm">
                    {wt('How often')}
                </Text>
                <SegmentedControl
                    data={[
                        { value: 'hours', label: wt('By hours') },
                        { value: 'day', label: wt('Every day') },
                        { value: 'week', label: wt('Every week') }
                    ]}
                    fullWidth
                    onChange={(bkFrequency) => set({ bkFrequency })}
                    value={values.bkFrequency}
                />
            </Stack>
            <SimpleGrid cols={{ base: 1, sm: weekly ? 3 : 2 }}>
                {hourly && (
                    <NumberInput
                        description={wt('From every hour to once a day')}
                        label={wt('Every')}
                        max={23}
                        min={1}
                        onChange={(v) => set({ bkEveryHours: Number(v) || 1 })}
                        suffix={` ${wt('h')}`}
                        value={values.bkEveryHours}
                    />
                )}
                {weekly && (
                    <Select
                        data={WEEKDAYS.map((day) => ({ value: day, label: wt(day) }))}
                        label={wt('Day')}
                        onChange={(v) => v && set({ bkDay: v })}
                        value={values.bkDay}
                    />
                )}
                {!hourly && (
                    <TextInput
                        description={wt('In the panel time zone')}
                        label={wt('Time')}
                        onChange={(e) => set({ bkTime: e.currentTarget.value })}
                        value={values.bkTime}
                    />
                )}
                <NumberInput
                    description={wt('Older ones are deleted')}
                    label={wt('Keep')}
                    max={500}
                    min={1}
                    onChange={(v) => set({ bkKeep: Number(v) || 1 })}
                    suffix={` ${wt('copies')}`}
                    value={values.bkKeep}
                />
            </SimpleGrid>
            <WaveRow
                control={
                    <Switch
                        checked={values.bkToTelegram && values.tgEnabled}
                        color="teal.8"
                        disabled={!values.tgEnabled}
                        onChange={(e) => set({ bkToTelegram: e.currentTarget.checked })}
                        size="md"
                    />
                }
                description={
                    values.tgEnabled
                        ? wt('To the same chat as notifications. Large files are sent in parts.')
                        : wt('Turn on Telegram in the previous step to send backups there')
                }
                title={wt('Send backups to Telegram')}
            />
            <PasswordInput
                description={wt(
                    'Without it the backup is not encrypted. Keep the password — without it the backup cannot be restored.'
                )}
                label={wt('Backup password')}
                onChange={(e) => set({ bkPassword: e.currentTarget.value })}
                placeholder={
                    values.bkPasswordSaved
                        ? wt('Saved — enter a new one to replace')
                        : wt('optional')
                }
                value={values.bkPassword}
            />
            <Alert color="teal" icon={<TbInfoCircle size={18} />} radius="md" variant="light">
                {wt('When you press «Next», the panel makes the first backup right away.')}
            </Alert>
        </Stack>
    )
}

/** Шаг 5: напоминания о пользователях. */
export function WaveSetupRemindersStep({ set, values }: IWaveSetupStepProps) {
    const reminders = [
        {
            on: values.rmTraffic,
            values: values.rmTrafficValues,
            title: 'Traffic is running out',
            hint: 'When the user has used this many percent of the limit',
            toggle: (rmTraffic: boolean) => set({ rmTraffic }),
            change: (rmTrafficValues: string[]) => set({ rmTrafficValues })
        },
        {
            on: values.rmExpire,
            values: values.rmExpireValues,
            title: 'Subscription ends',
            hint: 'Hours: minus — before the end, plus — after',
            toggle: (rmExpire: boolean) => set({ rmExpire }),
            change: (rmExpireValues: string[]) => set({ rmExpireValues })
        },
        {
            on: values.rmNever,
            values: values.rmNeverValues,
            title: 'Never connected',
            hint: 'Hours after creation without a single connection',
            toggle: (rmNever: boolean) => set({ rmNever }),
            change: (rmNeverValues: string[]) => set({ rmNeverValues })
        }
    ]

    return (
        <Stack gap={0}>
            {reminders.map((reminder) => (
                <WaveRow
                    control={
                        <Switch
                            checked={reminder.on}
                            color="teal.8"
                            onChange={(e) => reminder.toggle(e.currentTarget.checked)}
                            size="md"
                        />
                    }
                    description={wt(reminder.hint)}
                    key={reminder.title}
                    title={wt(reminder.title)}
                >
                    <TagsInput
                        disabled={!reminder.on}
                        onChange={reminder.change}
                        size="sm"
                        value={reminder.values}
                    />
                </WaveRow>
            ))}
        </Stack>
    )
}

function SummaryRow({
    label,
    skipped,
    value
}: {
    label: string
    skipped?: boolean
    value: string
}) {
    return (
        <div className={classes.summaryRow}>
            {skipped ? (
                <TbCircleMinus color="var(--mantine-color-gray-6)" size={20} />
            ) : (
                <TbCircleCheck color="var(--mantine-color-teal-5)" size={20} />
            )}
            <Stack gap={0} style={{ flex: 1 }}>
                <Text fw={500} size="sm">
                    {label}
                </Text>
                <Text c="dimmed" size="xs">
                    {skipped ? wt('Skipped — you can set it up later in the settings') : value}
                </Text>
            </Stack>
        </div>
    )
}

/** Шаг 6: что получилось. */
export function WaveSetupDoneStep({
    backupStarted,
    skipped,
    values
}: {
    backupStarted: boolean
    skipped: Set<string>
    values: IWaveSetupValues
}) {
    const { data: backups } = useGetWaveBackups()
    const job = backups?.job
    const backup: 'done' | 'failed' | 'none' | 'running' = !backupStarted
        ? 'none'
        : job?.ok === null
          ? 'running'
          : job?.ok === false
            ? 'failed'
            : 'done'
    const schedule =
        values.bkFrequency === 'hours'
            ? `${wt('every')} ${values.bkEveryHours} ${wt('h')}`
            : values.bkFrequency === 'week'
              ? `${wt(values.bkDay).toLowerCase()}, ${values.bkTime}`
              : `${wt('every day at')} ${values.bkTime}`
    const reminders = [
        values.rmTraffic && wt('Traffic is running out'),
        values.rmExpire && wt('Subscription ends'),
        values.rmNever && wt('Never connected')
    ].filter(Boolean)

    return (
        <Stack gap="lg">
            <div>
                <SummaryRow
                    label={wt('Panel')}
                    skipped={skipped.has('panel')}
                    value={`${values.panelName} · ${values.language === 'ru' ? 'Русский' : 'English'}`}
                />
                <SummaryRow
                    label={wt('Login')}
                    skipped={skipped.has('login')}
                    value={`${values.login} · ${values.password ? wt('password changed') : wt('password unchanged')}`}
                />
                <SummaryRow
                    label="Telegram"
                    skipped={skipped.has('telegram')}
                    value={
                        values.tgEnabled
                            ? `${wt('on')} · ${values.tgSend.length} ${wt('of')} ${TG_CATEGORIES.length} ${wt('kinds of events')}`
                            : wt('off')
                    }
                />
                <SummaryRow
                    label={wt('Backups')}
                    skipped={skipped.has('backups')}
                    value={`${schedule} · ${wt('keep')} ${values.bkKeep}${values.bkToTelegram && values.tgEnabled ? ` · ${wt('to Telegram')}` : ''}`}
                />
                <SummaryRow
                    label={wt('User reminders')}
                    skipped={skipped.has('reminders')}
                    value={reminders.length ? reminders.join(', ') : wt('off')}
                />
            </div>
            {backup !== 'none' && (
                <Alert
                    color={backup === 'done' ? 'teal' : backup === 'failed' ? 'red' : 'gray'}
                    icon={
                        backup === 'done' ? (
                            <TbCircleCheck size={18} />
                        ) : backup === 'failed' ? (
                            <TbCircleMinus size={18} />
                        ) : (
                            <TbLoader2 size={18} />
                        )
                    }
                    radius="md"
                    variant="light"
                >
                    {backup === 'done'
                        ? wt('The first backup is made and checked by a trial restore.')
                        : backup === 'failed'
                          ? `${wt('Backup failed')}: ${job?.error ?? ''}`
                          : wt('Making the first backup…')}
                </Alert>
            )}
            <Text c="dimmed" size="sm">
                {wt('You can run this setup again at any time: Settings → «Run first setup».')}
            </Text>
        </Stack>
    )
}
