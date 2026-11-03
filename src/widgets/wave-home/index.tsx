import { Stack, Tabs } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { TbActivity, TbChartHistogram, TbGauge } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { WaveHomeCapacity } from './wave-home-capacity'
import { WaveHomeNow } from './wave-home-now'
import { WaveHomeStats } from './wave-home-stats'

export type TWaveHomeView = 'capacity' | 'now' | 'stats'

/** Вкладка главной — в адресе (?view=), чтобы ссылка открывала её же. */
export function useWaveHomeView(): TWaveHomeView {
    const [params] = useSearchParams()
    const raw = params.get('view')
    return raw === 'stats' || raw === 'capacity' ? raw : 'now'
}

/**
 * Wave: главная по вкладкам, как в nodeservice — «Сейчас» (парк нод; ниже — карточки Ремны), «Статистика» (за сутки,
 * неделю, 30 дней), «Ёмкость» (запас нод). Карточки Ремны страница показывает сама — только на «Сейчас».
 */
export function WaveHomeTabs() {
    const view = useWaveHomeView()
    const [, setParams] = useSearchParams()
    const setView = (next: TWaveHomeView) =>
        setParams(
            (prev) => {
                const copy = new URLSearchParams(prev)
                if (next === 'now') copy.delete('view')
                else copy.set('view', next)
                return copy
            },
            { replace: true }
        )

    return (
        <Tabs
            color="cyan"
            keepMounted={false}
            mb="lg"
            onChange={(value) => value && setView(value as TWaveHomeView)}
            value={view}
        >
            <Tabs.List mb="md">
                <Tabs.Tab leftSection={<TbActivity size={18} />} value="now">
                    {tr('Now', 'Сейчас')}
                </Tabs.Tab>
                <Tabs.Tab leftSection={<TbChartHistogram size={18} />} value="stats">
                    {tr('Statistics', 'Статистика')}
                </Tabs.Tab>
                <Tabs.Tab leftSection={<TbGauge size={18} />} value="capacity">
                    {tr('Capacity', 'Ёмкость')}
                </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="now">
                <Stack gap="sm">
                    <WaveHomeNow />
                </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="stats">
                <WaveHomeStats />
            </Tabs.Panel>
            <Tabs.Panel value="capacity">
                <WaveHomeCapacity />
            </Tabs.Panel>
        </Tabs>
    )
}
