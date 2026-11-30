import { Button, Stack, Tabs } from '@mantine/core'
import { ApiTokensCardWidget } from '@widgets/remnawave-settings/api-tokens-card/api-tokens-card.widget'
import { AuthentificationSettingsCardWidget } from '@widgets/remnawave-settings/authentification-settings-card/authentification-settings-card.widget'
import { BackendToolsCardWidget } from '@widgets/remnawave-settings/backend-tools-card/backend-tools-card.widget'
import { BrandingSettingsCardWidget } from '@widgets/remnawave-settings/branding-settings-card/branding-settings-card.widget'
import { ExperimentalSettingsCardWidget } from '@widgets/remnawave-settings/experimental-settings-card/experimental-settings-card.widget'
import { WaveAppearanceCardWidget } from '@widgets/wave-settings/wave-appearance-card.widget'
import { WaveAssistantSection } from '@widgets/wave-settings/wave-assistant-section'
import { WaveBackupsSection } from '@widgets/wave-settings/wave-backups-card.widget'
import { WaveMonitoringSection } from '@widgets/wave-settings/wave-monitoring-card.widget'
import { WaveSessionCardWidget } from '@widgets/wave-settings/wave-session-card.widget'
import {
    WaveEnvNote,
    WaveEnvSection,
    WaveSettingsGrid
} from '@widgets/wave-settings/wave-settings-parts'
import { WaveTelegramCardWidget } from '@widgets/wave-settings/wave-telegram-card.widget'
import { WaveUserNotificationsCardWidget } from '@widgets/wave-settings/wave-user-notifications-card.widget'
import { WaveWebhookCardWidget } from '@widgets/wave-settings/wave-webhook-card.widget'
import { useWaveSetupStore } from '@widgets/wave-setup/wave-setup.store'
import { ComponentType, ReactNode } from 'react'
import {
    TbActivityHeartbeat,
    TbArchive,
    TbBell,
    TbMessageChatbot,
    TbPalette,
    TbServerCog,
    TbSettings,
    TbShieldLock,
    TbWand
} from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { useGetApiTokens, useGetRemnawaveSettings } from '@shared/api/hooks'
import { useGetWaveEnv } from '@shared/api/hooks/wave/wave-env.hooks'
import { useGetWaveMonitorSettings } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { LoadingScreen, Page, PageHeaderShared } from '@shared/ui'

interface ISection {
    content: ReactNode
    description: string
    /** Ключи .env этого раздела — пока хоть один не сохранён в панели, показываем подсказку про .env. */
    envKeys?: string[]
    Icon: ComponentType<{ size?: number }>
    key: string
    label: string
}

/**
 * Wave: настройки — разделы блоками-вкладками (как в настройках подписки Ремны), карточки в общей сетке
 * в две колонки, строки одного вида, одна полоса «Сохранить» на раздел.
 */
export function WaveSettingsPage() {
    const { data: settings } = useGetRemnawaveSettings()
    const { data: apiTokens } = useGetApiTokens()
    const { data: env, dataUpdatedAt: envVersion } = useGetWaveEnv()
    const { data: monitor, dataUpdatedAt: monitorVersion } = useGetWaveMonitorSettings()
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
            description: wt('Panel colours, name and logo on the login page'),
            Icon: TbPalette,
            content: (
                <WaveSettingsGrid>
                    <WaveAppearanceCardWidget />
                    <BrandingSettingsCardWidget brandingSettings={settings.brandingSettings} />
                </WaveSettingsGrid>
            )
        },
        {
            key: 'access',
            label: wt('Login and security'),
            description: wt('How to log in to the panel and API tokens for bots'),
            Icon: TbShieldLock,
            content: (
                <WaveEnvSection key={`a${envVersion}`}>
                    <WaveSettingsGrid split={2}>
                        <AuthentificationSettingsCardWidget
                            oauth2Settings={settings.oauth2Settings}
                            passkeySettings={settings.passkeySettings}
                            passwordSettings={settings.passwordSettings}
                        />
                        <WaveSessionCardWidget items={env.items} />
                        <ApiTokensCardWidget apiTokensData={apiTokens} />
                    </WaveSettingsGrid>
                </WaveEnvSection>
            )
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
            content: (
                <WaveEnvSection key={`n${envVersion}`}>
                    <WaveSettingsGrid split={1}>
                        <WaveTelegramCardWidget items={env.items} />
                        <WaveUserNotificationsCardWidget items={env.items} />
                        <WaveWebhookCardWidget items={env.items} />
                    </WaveSettingsGrid>
                </WaveEnvSection>
            )
        },
        {
            key: 'monitoring',
            label: wt('Monitoring'),
            description: wt('When a node counts as failed — thresholds for events and messages'),
            Icon: TbActivityHeartbeat,
            content: monitor ? (
                <WaveMonitoringSection key={`mo${monitorVersion}`} settings={monitor} />
            ) : (
                <LoadingScreen height="40vh" />
            )
        },
        {
            key: 'backups',
            label: wt('Backups'),
            description: wt('Backups of the panel, schedule and restore'),
            Icon: TbArchive,
            content: <WaveBackupsSection />
        },
        {
            key: 'assistant',
            label: wt('Assistant'),
            description: wt('Providers, default model, rights and knowledge base of the assistant'),
            Icon: TbMessageChatbot,
            content: <WaveAssistantSection />
        },
        {
            key: 'system',
            label: wt('System'),
            description: wt('Server tools and experimental features'),
            Icon: TbServerCog,
            content: (
                <WaveSettingsGrid>
                    <BackendToolsCardWidget />
                    <ExperimentalSettingsCardWidget />
                </WaveSettingsGrid>
            )
        }
    ]

    const current = sections.find((section) => section.key === params.get('section')) ?? sections[0]
    const select = (key: string) => setParams({ section: key }, { replace: true })

    return (
        <Page title={wt('Wave settings')}>
            <PageHeaderShared
                actions={
                    <Button
                        color="gray"
                        leftSection={<TbWand size={16} />}
                        onClick={openSetup}
                        variant="light"
                    >
                        {wt('First setup')}
                    </Button>
                }
                icon={<TbSettings size={24} />}
                title={wt('Wave settings')}
            />

            {/* Разделы — блоками-вкладками, как в настройках подписки Ремны. */}
            <Tabs
                color="cyan"
                keepMounted={false}
                onChange={(value) => value && select(value)}
                value={current.key}
            >
                <Tabs.List>
                    {sections.map((section) => (
                        <Tabs.Tab
                            key={section.key}
                            leftSection={<section.Icon size={18} />}
                            title={section.description}
                            value={section.key}
                        >
                            {section.label}
                        </Tabs.Tab>
                    ))}
                </Tabs.List>

                {sections.map((section) => (
                    <Tabs.Panel key={section.key} pt="xl" value={section.key}>
                        <Stack gap="md">
                            {section.envKeys?.some((key) => !env.items[key]?.fromPanel) && (
                                <WaveEnvNote />
                            )}
                            {section.content}
                        </Stack>
                    </Tabs.Panel>
                ))}
            </Tabs>
        </Page>
    )
}
