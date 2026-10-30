import { ActionIcon, Menu, Text } from '@mantine/core'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { TbLanguage } from 'react-icons/tb'

// Wave: только русский и английский (персидский с письмом справа налево и китайский убраны).
const data = [
    { label: 'Русский', emoji: '🇷🇺', value: 'ru' },
    { label: 'English', emoji: '🇬🇧', value: 'en' }
]

export function LanguagePicker() {
    const { i18n } = useTranslation()

    useEffect(() => {
        const savedLanguage = localStorage.getItem('i18nextLng')
        if (savedLanguage && data.some((item) => item.value === savedLanguage)) {
            i18n.changeLanguage(savedLanguage)
        }
    }, [i18n])

    const items = data.map((item) => (
        <Menu.Item
            key={item.value}
            leftSection={<Text>{item.emoji}</Text>}
            onClick={() => i18n.changeLanguage(item.value)}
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
