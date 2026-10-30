import { SimpleGrid } from '@mantine/core'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import {
    PiClockCountdownDuotone,
    PiClockUserDuotone,
    PiProhibitDuotone,
    PiPulseDuotone,
    PiUsersDuotone
} from 'react-icons/pi'

import { useGetSystemStats } from '@shared/api/hooks'
import { IMetricCardProps, MetricCardShared } from '@shared/ui/metrics/metric-card'
import { wt } from '@shared/i18n/wave-translate'

export function UsersMetrics() {
    const { t } = useTranslation()

    const { data: systemInfo, isLoading } = useGetSystemStats()

    const users = systemInfo?.users

    const cards: IMetricCardProps[] = [
        {
            IconComponent: PiUsersDuotone,
            iconColor: 'blue',
            title: t('common.field.total'),
            value: users?.totalUsers ?? 0,
            iconVariant: 'soft'
        },
        {
            IconComponent: PiPulseDuotone,
            iconColor: 'teal',
            title: wt('Active'),
            value: users?.statusCounts.ACTIVE ?? 0,
            iconVariant: 'soft'
        },
        {
            IconComponent: PiClockUserDuotone,
            iconColor: 'red',
            title: wt('Expired'),
            value: users?.statusCounts.EXPIRED ?? 0,
            iconVariant: 'soft'
        },
        {
            IconComponent: PiClockCountdownDuotone,
            iconColor: 'orange',
            title: wt('Limited'),
            value: users?.statusCounts.LIMITED ?? 0,
            iconVariant: 'soft'
        },
        {
            IconComponent: PiProhibitDuotone,
            iconColor: 'gray',
            title: wt('Disabled'),
            value: users?.statusCounts.DISABLED ?? 0,
            iconVariant: 'soft'
        }
    ]
    return (
        <SimpleGrid cols={{ base: 1, xs: 2, xl: 5 }} spacing="xs">
            {cards.map((card, index) => (
                <motion.div
                    animate={{ opacity: 1, y: 0 }}
                    initial={{ opacity: 0, y: 0 }}
                    key={card.title}
                    transition={{
                        duration: 0.2,
                        delay: index * 0.07,
                        ease: 'easeIn'
                    }}
                >
                    <MetricCardShared
                        iconColor={card.iconColor}
                        isLoading={isLoading}
                        key={card.title}
                        {...card}
                    />
                </motion.div>
            ))}
        </SimpleGrid>
    )
}
