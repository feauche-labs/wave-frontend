import { notifications } from '@mantine/notifications'
import { TbCheck as IconCheck } from 'react-icons/tb'
import { wt } from '@shared/i18n/wave-translate'

export const baseNotificationsMutations = (id: string, refetch: () => void) => {
    return {
        onMutate: () => {
            notifications.show({
                id,
                loading: true,
                title: wt('Processing'),
                message: wt('This operation may take some time...'),
                autoClose: false,
                withCloseButton: false
            })

            return undefined
        },
        onSettled(error: unknown) {
            if (error) {
                notifications.update({
                    id,
                    color: 'red',
                    title: wt('Error'),
                    message: error instanceof Error ? error.message : 'Unknown error',
                    loading: false,
                    autoClose: 5000
                })
            }
        },
        onSuccess: () => {
            notifications.update({
                icon: <IconCheck size={18} />,
                id,
                color: 'teal',
                title: wt('Success'),
                message: wt('Task added to queue. Please wait for it to be processed.'),
                loading: false,
                autoClose: 3000
            })

            refetch()
        }
    }
}
