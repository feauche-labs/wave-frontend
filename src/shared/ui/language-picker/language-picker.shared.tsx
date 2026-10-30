import { ActionIcon, Menu, Text } from '@mantine/core'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { TbLanguage } from 'react-icons/tb'

import { hasAuthorizationToken, instance } from '@shared/api/axios'

// Wave: только русский и английский (персидский с письмом справа налево и китайский убраны).
const data = [
    { label: 'Русский', emoji: '🇷🇺', value: 'ru' },
    { label: 'English', emoji: '🇬🇧', value: 'en' }
]

/** Wave: сервер пишет Telegram-уведомления на языке панели — сообщаем ему выбранный язык. */
export const syncServerLanguage = (language: string) => {
    if (!hasAuthorizationToken()) return
    instance
        .put('/api/wave/settings/language', { language: language.startsWith('ru') ? 'ru' : 'en' })
        .catch(() => undefined)
}

export function LanguagePicker() {
    const { i18n } = useTranslation()

    useEffect(() => {
        const savedLanguage = localStorage.getItem('i18nextLng')
        if (savedLanguage && data.some((item) => item.value === savedLanguage)) {
            i18n.changeLanguage(savedLanguage)
        }
        syncServerLanguage(i18n.resolvedLanguage ?? i18n.language)
    }, [i18n])

    const changeLanguage = (value: string) => {
        i18n.changeLanguage(value)
        syncServerLanguage(value)
    }

    const items = data.map((item) => (
        <Menu.Item
            key={item.value}
            leftSection={<Text>{item.emoji}</Text>}
            onClick={() => changeLanguage(item.value)}
        >
            {item.label}
        </Menu.Item>
    ))

    return (
        <Menu position="bottom-end" width={150} withinPortal>
            <Menu.Target>
                <ActionIcon color="gray" size="xl" style={{ borderColor: 'transparent' }}>
                    <TbLanguage size={22} />
                </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>{items}</Menu.Dropdown>
        </Menu>
    )
}
