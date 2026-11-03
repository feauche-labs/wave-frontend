import { SegmentedControl } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { WaveHomeCapacity } from '@widgets/wave-home/wave-home-capacity'
import { WaveHomeMain } from '@widgets/wave-home/wave-home-main'
import { TStatsDays, WaveHomeStats } from '@widgets/wave-home/wave-home-stats'
import { useTranslation } from 'react-i18next'
import { TbChartBar, TbGauge } from 'react-icons/tb'
import { useSearchParams } from 'react-router'

import { Page, PageHeaderShared } from '@shared/ui'

/**
 * Wave: «Главная» в меню — наша главная (только важное), «Статистика» и «Ёмкость». Главная Ремны, как была, —
 * там же последним пунктом («Оригинальная главная»).
 */

export function WaveHomePage() {
    const { t } = useTranslation()
    return (
        <Page title={t('constants.home')}>
            <WaveHomeMain />
        </Page>
    )
}

/** Срок — в адресе (?days=7), чтобы ссылка открывала его же. */
export function WaveStatsPage() {
    const [params, setParams] = useSearchParams()
    const raw = Number(params.get('days'))
    const days: TStatsDays = raw === 7 || raw === 30 ? raw : 1

    return (
        <Page title={tr('Statistics', 'Статистика')}>
            <PageHeaderShared
                actions={
                    <SegmentedControl
                        data={[
                            { value: '1', label: tr('24 hours', '24 часа') },
                            { value: '7', label: tr('7 days', '7 дней') },
                            { value: '30', label: tr('30 days', '30 дней') }
                        ]}
                        onChange={(value) =>
                            setParams(value === '1' ? {} : { days: value }, { replace: true })
                        }
                        value={String(days)}
                    />
                }
                description={tr(
                    'Traffic, online peaks, outages and spending for the period',
                    'Трафик, пики онлайна, сбои и расходы за выбранный срок'
                )}
                icon={<TbChartBar size={24} />}
                title={tr('Statistics', 'Статистика')}
            />
            <WaveHomeStats days={days} />
        </Page>
    )
}

export function WaveCapacityPage() {
    return (
        <Page title={tr('Capacity', 'Ёмкость')}>
            <PageHeaderShared
                description={tr(
                    'How many more people the nodes can take and what will run out first: processor, memory or channel',
                    'Сколько ещё людей потянут ноды и что кончится первым: процессор, память или канал'
                )}
                icon={<TbGauge size={24} />}
                title={tr('Capacity', 'Ёмкость')}
            />
            <WaveHomeCapacity />
        </Page>
    )
}
