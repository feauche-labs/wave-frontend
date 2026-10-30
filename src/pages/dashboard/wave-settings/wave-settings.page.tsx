import { Stack, Text, Title } from '@mantine/core'
import { ApiTokensCardWidget } from '@widgets/remnawave-settings/api-tokens-card/api-tokens-card.widget'
import { AuthentificationSettingsCardWidget } from '@widgets/remnawave-settings/authentification-settings-card/authentification-settings-card.widget'
import { BackendToolsCardWidget } from '@widgets/remnawave-settings/backend-tools-card/backend-tools-card.widget'
import { BrandingSettingsCardWidget } from '@widgets/remnawave-settings/branding-settings-card/branding-settings-card.widget'
import { ExperimentalSettingsCardWidget } from '@widgets/remnawave-settings/experimental-settings-card/experimental-settings-card.widget'
import { WaveAuditCardWidget } from '@widgets/wave-settings/wave-audit-card.widget'
import {
    WaveBackupScheduleCardWidget,
    WaveBackupsCardWidget
} from '@widgets/wave-settings/wave-backups-card.widget'
import { WaveDataCardWidget } from '@widgets/wave-settings/wave-data-card.widget'
import { WaveSessionCardWidget } from '@widgets/wave-settings/wave-session-card.widget'
import { WaveEnvNote } from '@widgets/wave-settings/wave-settings-parts'
import waveClasses from '@widgets/wave-settings/wave-settings.module.css'
import { WaveTelegramCardWidget } from '@widgets/wave-settings/wave-telegram-card.widget'
import { WaveUserNotificationsCardWidget } from '@widgets/wave-settings/wave-user-notifications-card.widget'
import { WaveWebhookCardWidget } from '@widgets/wave-settings/wave-webhook-card.widget'
import { useWaveSetupStore } from '@widgets/wave-setup/wave-setup.store'
import { ComponentType, CSSProperties, ReactNode } from 'react'
import {
    TbArchive,
    TbBell,
    TbListDetails,
    TbPalette,
    TbServerCog,
    TbShieldLock,
    TbWand
} from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { useGetApiTokens, useGetRemnawaveSettings } from '@shared/api/hooks'
import { useGetWaveEnv } from '@shared/api/hooks/wave/wave-env.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { LoadingScreen, Page } from '@shared/ui'

/** Ряд карточек: одна во всю ширину или несколько рядом (template — ширины колонок). */
interface ICardRow {
    cards: ReactNode[]
    template?: string
}

interface ISection {
    description: string
    /** Ключи .env этого раздела — пока хоть один не сохранён в панели, показываем подсказку про .env. */
    envKeys?: string[]
    Icon: ComponentType<{ size?: number }>
    key: string
    label: string
    rows: ICardRow[]
}

/** Wave: настройки — разделы списком слева, широкие карточки справа. */
export function WaveSettingsPage() {
    const { data: settings } = useGetRemnawaveSettings()
    const { data: apiTokens } = useGetApiTokens()
    const { data: env, dataUpdatedAt: envVersion } = useGetWaveEnv()
    const [params, setParams] = useSearchParams()
    const openSetup = useWaveSetupStore((state) => state.open)

    if (
        !settings?.oauth2Settings ||
        !settings.passkeySettings ||
        !settings.passwordSettings ||
        !settings.brandingSettings ||
        !apiTokens ||
        !env
    ) {
        return <LoadingScreen />
    }

    const sections: ISection[] = [
        {
            key: 'look',
            label: wt('Appearance'),
            description: wt('Panel name and logo on the login page'),
            Icon: TbPalette,
            rows: [
                {
                    cards: [
                        <BrandingSettingsCardWidget
                            brandingSettings={settings.brandingSettings}
                            key="b"
                        />
                    ]
                }
            ]
        },
        {
            key: 'access',
            label: wt('Login and security'),
            description: wt('How to log in to the panel and API tokens for bots'),
            Icon: TbShieldLock,
            rows: [
                {
                    template: 'minmax(0, 2fr) minmax(0, 1fr)',
                    cards: [
                        <AuthentificationSettingsCardWidget
                            key="a"
                            oauth2Settings={settings.oauth2Settings}
                            passkeySettings={settings.passkeySettings}
                            passwordSettings={settings.passwordSettings}
                        />,
                        <WaveSessionCardWidget items={env.items} key={`s${envVersion}`} />
                    ]
                },
                { cards: [<ApiTokensCardWidget apiTokensData={apiTokens} key="t" />] }
            ]
        },
        {
            key: 'notify',
            label: wt('Notifications'),
            description: wt('Telegram, reminders about users and webhook'),
            envKeys: [
                'IS_TELEGRAM_NOTIFICATIONS_ENABLED',
                'WEBHOOK_ENABLED',
                'BANDWIDTH_USAGE_NOTIFICATIONS_ENABLED'
            ],
            Icon: TbBell,
            rows: [
                { cards: [<WaveTelegramCardWidget items={env.items} key={`tg${envVersion}`} />] },
                {
                    cards: [
                        <WaveUserNotificationsCardWidget
                            items={env.items}
                            key={`un${envVersion}`}
                        />
                    ]
                },
                { cards: [<WaveWebhookCardWidget items={env.items} key={`wh${envVersion}`} />] }
            ]
        },
        {
            key: 'backups',
            label: wt('Backups'),
            description: wt('Backups of the panel, schedule and restore'),
            Icon: TbArchive,
            rows: [
                { cards: [<WaveBackupsCardWidget key="bk" />] },
                { cards: [<WaveBackupScheduleCardWidget key="bs" />] }
            ]
        },
        {
            key: 'audit',
            label: wt('Action log'),
            description: wt('Who changed what and when'),
            Icon: TbListDetails,
            rows: [{ cards: [<WaveAuditCardWidget key="au" />] }]
        },
        {
            key: 'system',
            label: wt('System'),
            description: wt('Data storage, links, queues and experimental features'),
            envKeys: ['SERVICE_CLEAN_USAGE_HISTORY', 'SHORT_UUID_METHOD', 'METRICS_USER'],
            Icon: TbServerCog,
            rows: [
                { cards: [<WaveDataCardWidget items={env.items} key={`dt${envVersion}`} />] },
                {
                    template: 'minmax(0, 1fr) minmax(0, 1fr)',
                    cards: [
                        <BackendToolsCardWidget key="bt" />,
                        <ExperimentalSettingsCardWidget key="ex" />
                    ]
                }
            ]
        }
    ]

    const current = sections.find((section) => section.key === params.get('section')) ?? sections[0]
    const select = (key: string) => {
        setParams({ section: key }, { replace: true })
        window.scrollTo({ top: 0 })
    }

    return (
        <Page title={wt('Wave settings')}>
            <div className={waveClasses.settingsLayout}>
                <nav aria-label={wt('Settings')} className={waveClasses.rail}>
                    <Text className={waveClasses.railTitle}>{wt('Settings')}</Text>
                    {sections.map((section) => (
                        <button
                            aria-current={section.key === current.key ? 'page' : undefined}
                            className={waveClasses.railItem}
                            data-active={section.key === current.key || undefined}
                            key={section.key}
                            onClick={() => select(section.key)}
                            type="button"
                        >
                            <section.Icon size={16} />
                            <span>{section.label}</span>
                        </button>
                    ))}
                    <div className={waveClasses.railDivider} />
                    <button className={waveClasses.railItem} onClick={openSetup} type="button">
                        <TbWand className={waveClasses.setupGlyph} size={16} />
                        <span>{wt('First setup')}</span>
                    </button>
                </nav>

                <Stack className={waveClasses.content} gap="md">
                    <Stack gap={2}>
                        <Title order={3}>{current.label}</Title>
                        <Text c="dimmed" size="sm">
                            {current.description}
                        </Text>
                    </Stack>
                    {current.envKeys?.some((key) => !env.items[key]?.fromPanel) && <WaveEnvNote />}
                    {current.rows.map((row, index) => (
                        <div
                            className={waveClasses.cardRow}
                            key={`${current.key}-${index}`}
                            style={
                                row.template
                                    ? ({ '--wave-row': row.template } as CSSProperties)
                                    : undefined
                            }
                        >
                            {row.cards}
                        </div>
                    ))}
                </Stack>
            </div>
        </Page>
    )
}
