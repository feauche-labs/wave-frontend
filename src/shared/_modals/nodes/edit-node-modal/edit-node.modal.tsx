import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Modal } from '@mantine/core'
import { WaveNodeWindow } from '@widgets/wave-node-modal/wave-node-window'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import { queryClient } from '@shared/api'
import { QueryKeys } from '@shared/api/hooks'

import { EditNodeByUuidModalContent } from './edit-node.modal.content'

interface IProps {
    nodeUuid: string
}

export const EditNodeModal = NiceModal.create((props: IProps) => {
    const { nodeUuid } = props

    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({
        modal,
        onClose() {
            queryClient.refetchQueries({
                queryKey: QueryKeys.nodes.getAllNodes.queryKey
            })
        }
    })

    // Wave: окно ноды Wave — паспорт слева, вкладки справа; имя ноды и кнопки — в паспорте, без шапки Ремны.
    return (
        <Modal {...modalProps} size={1220} withCloseButton={false}>
            <EditNodeByUuidModalContent
                nodeUuid={nodeUuid}
                onClose={hide}
                wave={(parts) => (
                    <WaveNodeWindow nodeUuid={nodeUuid} onClose={hide} parts={parts} />
                )}
            />
        </Modal>
    )
})
