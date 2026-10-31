import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Modal } from '@mantine/core'
import { WaveProviderForm } from '@widgets/wave-billing/wave-provider-form'
import { TbServer } from 'react-icons/tb'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import { wt } from '@shared/i18n/wave-translate'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

/** Wave: новый провайдер — название и сайт, иконку панель берёт с сайта сама (как в nodeservice). */
export const CreateInfraProviderModal = NiceModal.create(() => {
    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({ modal })

    return (
        <Modal
            {...modalProps}
            centered
            size="md"
            title={
                <BaseOverlayHeader
                    iconColor="teal"
                    IconComponent={TbServer}
                    iconVariant="soft"
                    title={wt('New provider')}
                />
            }
        >
            <WaveProviderForm onDone={hide} provider={null} />
        </Modal>
    )
})
