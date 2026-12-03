import { Button, Group, Modal, Progress, Stack, Stepper, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useApplyWaveEnv } from '@widgets/wave-settings/wave-apply'
import { ComponentType, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    TbArchive,
    TbArrowLeft,
    TbArrowRight,
    TbBellRinging,
    TbBrandTelegram,
    TbCheck,
    TbFlag,
    TbMinus,
    TbPalette,
    TbShieldLock
} from 'react-icons/tb'

import { instance } from '@shared/api/axios'
import { logoutEvents } from '@shared/emitters'
import { useIsMobile } from '@shared/hooks'
import { wt } from '@shared/i18n/wave-translate'
import { Logo } from '@shared/ui'

import {
    envChanges,
    isSetupDone,
    loadSetupValues,
    markSetupDone,
    WEEKDAY_NAMES,
    wasJustRegistered
} from './wave-setup-data'
import {
    IWaveSetupStepProps,
    IWaveSetupValues,
    WAVE_SETUP_DEFAULTS,
    WaveSetupBackupsStep,
    WaveSetupDoneStep,
    WaveSetupLoginStep,
    WaveSetupPanelStep,
    WaveSetupRemindersStep,
    WaveSetupTelegramStep
} from './wave-setup-steps'
import classes from './wave-setup.module.css'
import { useWaveSetupStore } from './wave-setup.store'

interface IStep {
    Body?: ComponentType<IWaveSetupStepProps>
    description: string
    Icon: ComponentType<{ size?: number }>
    key: string
    label: string
    title: string
}

const STEPS: IStep[] = [
    {
        key: 'panel',
        label: 'Panel',
        title: 'Panel',
        description: 'Language, name and logo on the login page',
        Icon: TbPalette,
        Body: WaveSetupPanelStep
    },
    {
        key: 'login',
        label: 'Login',
        title: 'Login to the panel',
        description: 'Your login and password',
        Icon: TbShieldLock,
        Body: WaveSetupLoginStep
    },
    {
        key: 'telegram',
        label: 'Telegram',
        title: 'Telegram notifications',
        description: 'Where the panel sends messages about users, nodes and payments',
        Icon: TbBrandTelegram,
        Body: WaveSetupTelegramStep
    },
    {
        key: 'backups',
        label: 'Backups',
        title: 'Backups',
        description: 'Database and panel keys — everything needed to bring the panel back',
        Icon: TbArchive,
        Body: WaveSetupBackupsStep
    },
    {
        key: 'reminders',
        label: 'Reminders',
        title: 'User reminders',
        description: 'When the panel reports on users by itself',
        Icon: TbBellRinging,
        Body: WaveSetupRemindersStep
    },
    {
        key: 'done',
        label: 'Done',
        title: 'All set',
        description: 'Here is what is turned on. Everything can be changed later in the settings.',
        Icon: TbFlag
    }
]

const STRONG_PASSWORD = /^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9]).{24,}$/

const fail = (message: string) => {
    notifications.show({ title: wt('First setup'), message, color: 'red' })
    return false
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Wave: окно первой настройки — слева шаги, справа текущий шаг. Значения сохраняются по-настоящему. */
export function WaveSetupWizard() {
    const isMobile = useIsMobile()
    const { close, open, opened } = useWaveSetupStore()

    // Окно открывается само, пока первую настройку не прошли (отметка — на сервере).
    useEffect(() => {
        void isSetupDone().then((done) => {
            if (!done) open()
        })
    }, [open])

    return (
        <Modal
            centered
            closeOnClickOutside={false}
            fullScreen={isMobile}
            onClose={() => {
                void markSetupDone()
                close()
            }}
            opened={opened}
            overlayProps={{ backgroundOpacity: 0.65, blur: 6 }}
            padding={0}
            size={1080}
            styles={{ body: { padding: 0 } }}
            withCloseButton={false}
        >
            {/* Содержимое создаётся заново при каждом открытии — шаги и значения с чистого листа. */}
            {opened && <WizardContent />}
        </Modal>
    )
}

function WizardContent() {
    useTranslation() // перерисовка при смене языка прямо в окне
    const isMobile = useIsMobile()
    const { close } = useWaveSetupStore()
    const { apply } = useApplyWaveEnv()

    // Администратора только что создали при регистрации — менять логин и пароль сразу же незачем.
    const [steps] = useState(() =>
        wasJustRegistered() ? STEPS.filter((item) => item.key !== 'login') : STEPS
    )
    const [active, setActive] = useState(0)
    const [reached, setReached] = useState(0)
    const [skipped, setSkipped] = useState<Set<string>>(new Set())
    const [backupStarted, setBackupStarted] = useState(false)
    const [values, setValues] = useState<IWaveSetupValues>(WAVE_SETUP_DEFAULTS)
    const [initial, setInitial] = useState<IWaveSetupValues>(WAVE_SETUP_DEFAULTS)
    const [busy, setBusy] = useState(false)

    // То, что уже настроено в панели, — в поля шагов.
    useEffect(() => {
        void loadSetupValues().then((loaded) => {
            setValues(loaded)
            setInitial(loaded)
        })
    }, [])

    const set = (patch: Partial<IWaveSetupValues>) => setValues((prev) => ({ ...prev, ...patch }))

    const goTo = (index: number) => {
        setActive(index)
        setReached((prev) => Math.max(prev, index))
    }

    /** Проверить и сохранить шаг. false — остаёмся на шаге (причина уже показана). */
    const saveStep = async (key: string): Promise<boolean> => {
        if (key === 'panel') {
            if (values.panelName === initial.panelName && values.logoUrl === initial.logoUrl)
                return true
            try {
                await instance.patch('/api/remnawave-settings', {
                    brandingSettings: {
                        title: values.panelName.trim() || null,
                        logoUrl: values.logoUrl.trim() || null
                    }
                })
                return true
            } catch (error) {
                return fail(errorText(error))
            }
        }
        if (key === 'login') {
            const changing = values.login.trim() !== initial.login || !!values.password
            if (!changing) return true
            if (values.password && !STRONG_PASSWORD.test(values.password)) {
                return fail(
                    wt(
                        'Password: at least 24 characters with uppercase and lowercase letters and digits'
                    )
                )
            }
            if (values.password !== values.password2) return fail(wt('Passwords do not match'))
            if (!values.currentPassword) return fail(wt('Enter the current password'))
            return true
        }
        if (key === 'telegram') {
            if (!values.tgEnabled) return true
            if (!values.tgToken && !values.tgTokenSaved) return fail(wt('Enter the bot token'))
            if (!values.tgChat.trim()) return fail(wt('Enter the chat ID'))
            return true
        }
        if (key === 'backups') {
            try {
                await instance.put('/api/wave/backups/settings', {
                    enabled: true,
                    frequency: values.bkFrequency,
                    everyHours: values.bkEveryHours,
                    time: values.bkTime,
                    weekday: WEEKDAY_NAMES.indexOf(values.bkDay) + 1 || 7,
                    keep: values.bkKeep,
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    toTelegram: values.bkToTelegram && values.tgEnabled,
                    chat: null,
                    ...(values.bkPassword ? { password: values.bkPassword } : {})
                })
            } catch (error) {
                return fail(errorText(error))
            }
            // Первая копия — сразу; её состояние видно на последнем шаге.
            await instance
                .post('/api/wave/backups')
                .then(() => setBackupStarted(true))
                .catch((error: unknown) => fail(errorText(error)))
            return true
        }
        return true
    }

    const next = async (skip: boolean) => {
        const step = steps[active]
        if (!skip) {
            setBusy(true)
            const ok = await saveStep(step.key)
            setBusy(false)
            if (!ok) return
        }
        setSkipped((prev) => {
            const copy = new Set(prev)
            if (skip) copy.add(step.key)
            else copy.delete(step.key)
            return copy
        })
        goTo(active + 1)
    }

    /** «Настроить позже»: ничего не применяем, но и окно больше само не всплывает. */
    const later = () => {
        void markSetupDone()
        close()
    }

    /** Последний шаг: уведомления и напоминания (один перезапуск панели), потом логин и пароль. */
    const finish = async () => {
        setBusy(true)
        try {
            await markSetupDone()
            const changes = envChanges(values, initial, skipped)
            if (Object.keys(changes).length > 0 && !(await apply(changes))) return

            const loginChanged = values.login.trim() !== initial.login
            if (!skipped.has('login') && (loginChanged || values.password)) {
                try {
                    const { data } = await instance.put('/api/wave/admin/credentials', {
                        currentPassword: values.currentPassword,
                        username: values.login.trim(),
                        ...(values.password ? { newPassword: values.password } : {})
                    })
                    if (data.response.usernameChanged) {
                        close()
                        notifications.show({
                            title: wt('Login changed'),
                            message: wt('Log in again with the new login'),
                            color: 'teal'
                        })
                        logoutEvents.emit()
                        return
                    }
                    notifications.show({
                        title: wt('Saved'),
                        message: wt('Password changed'),
                        color: 'teal'
                    })
                } catch (error) {
                    fail(errorText(error))
                    goTo(steps.findIndex((item) => item.key === 'login'))
                    return
                }
            }
            close()
        } finally {
            setBusy(false)
        }
    }

    const step = steps[active]
    const isLast = active === steps.length - 1
    const Body = step.Body

    return (
        <div className={classes.shell}>
            <aside className={classes.aside}>
                <Group gap="sm" wrap="nowrap">
                    <Logo size={30} />
                    <Stack gap={0}>
                        <Text fw={700} size="lg">
                            {wt('First setup')}
                        </Text>
                        <Text c="dimmed" size="xs">
                            {wt('A couple of minutes — and the panel is ready')}
                        </Text>
                    </Stack>
                    {isMobile && !isLast && (
                        <Button color="gray" ml="auto" onClick={later} size="xs" variant="subtle">
                            {wt('Later')}
                        </Button>
                    )}
                </Group>

                {isMobile ? (
                    <Progress
                        color="teal"
                        radius="xl"
                        size="sm"
                        value={((active + 1) / steps.length) * 100}
                    />
                ) : (
                    <Stepper
                        active={active}
                        allowNextStepsSelect={false}
                        color="teal"
                        iconSize={34}
                        onStepClick={(index) => index <= reached && goTo(index)}
                        orientation="vertical"
                        size="sm"
                    >
                        {steps.map((item, index) => (
                            <Stepper.Step
                                allowStepSelect={index <= reached}
                                completedIcon={
                                    skipped.has(item.key) ? (
                                        <TbMinus size={16} />
                                    ) : (
                                        <TbCheck size={16} />
                                    )
                                }
                                color={skipped.has(item.key) ? 'gray' : undefined}
                                description={skipped.has(item.key) ? wt('skipped') : undefined}
                                icon={<item.Icon size={16} />}
                                key={item.key}
                                label={wt(item.label)}
                            />
                        ))}
                    </Stepper>
                )}

                {!isLast && !isMobile && (
                    <Button color="gray" mt="auto" onClick={later} variant="subtle">
                        {wt('Set up later')}
                    </Button>
                )}
            </aside>

            <main className={classes.main}>
                <Stack gap={4}>
                    <Text c="dimmed" size="xs" tt="uppercase">
                        {wt('Step')} {active + 1} {wt('of')} {steps.length}
                    </Text>
                    <Title order={3}>{wt(step.title)}</Title>
                    <Text c="dimmed" size="sm">
                        {wt(step.description)}
                    </Text>
                </Stack>

                <div className={classes.body}>
                    {Body ? (
                        <Body set={set} values={values} />
                    ) : (
                        <WaveSetupDoneStep
                            backupStarted={backupStarted}
                            skipped={skipped}
                            values={values}
                        />
                    )}
                </div>

                <div className={classes.footer}>
                    {active > 0 && !isLast ? (
                        <Button
                            color="gray"
                            leftSection={<TbArrowLeft size={16} />}
                            onClick={() => goTo(active - 1)}
                            variant="subtle"
                        >
                            {wt('Back')}
                        </Button>
                    ) : (
                        <span />
                    )}
                    <Group gap="sm">
                        {!isLast && (
                            <Button
                                color="gray"
                                disabled={busy}
                                onClick={() => void next(true)}
                                variant="light"
                            >
                                {wt('Skip')}
                            </Button>
                        )}
                        {isLast ? (
                            <Button
                                color="teal"
                                loading={busy}
                                onClick={() => void finish()}
                                rightSection={<TbArrowRight size={16} />}
                            >
                                {wt('Apply and go to the panel')}
                            </Button>
                        ) : (
                            <Button
                                color="teal"
                                disabled={
                                    step.key === 'login' &&
                                    values.password2 !== '' &&
                                    values.password !== values.password2
                                }
                                loading={busy}
                                onClick={() => void next(false)}
                                rightSection={<TbArrowRight size={16} />}
                            >
                                {wt('Next')}
                            </Button>
                        )}
                    </Group>
                </div>
            </main>
        </div>
    )
}
