import { Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { TbAlertTriangle } from 'react-icons/tb'

import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'
import { wt } from '@shared/i18n/wave-translate'

export const showValidationErrorsModal = (errors: { message: string; path: string }[]) => {
    modals.open({
        title: (
            <BaseOverlayHeader
                iconColor="red"
                IconComponent={TbAlertTriangle}
                iconSize={20}
                iconVariant="soft"
                title={wt('Validation Error')}
                titleOrder={5}
            />
        ),
        children: (
            <Stack gap="sm" p="sm">
                <Stack gap={2} mt="xs">
                    {errors.map((err, idx) => (
                        <Text c="red" key={idx} size="sm">
                            • {err.path ? `${err.path}: ` : ''}
                            {err.message}
                        </Text>
                    ))}
                </Stack>
            </Stack>
        ),
        centered: true,
        size: 'lg'
    })
}
