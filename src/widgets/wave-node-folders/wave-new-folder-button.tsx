import { ActionIcon, ActionIconGroup, Tooltip } from '@mantine/core'
import { useState } from 'react'
import { TbFolderPlus } from 'react-icons/tb'

import { useGetNodes } from '@shared/api/hooks'
import { useGetWaveNodeFolders } from '@shared/api/hooks/wave/wave-node-folders.hooks'
import { wt } from '@shared/i18n/wave-translate'

import { WaveFolderModal } from './wave-folder-modal'

/** Wave: кнопка «Новая папка» в шапке страницы нод. */
export function WaveNewFolderButton() {
    const [opened, setOpened] = useState(false)
    const { data: nodes } = useGetNodes()
    const { data: folders } = useGetWaveNodeFolders()

    return (
        <>
            <ActionIconGroup>
                <Tooltip label={wt('New folder')} withArrow>
                    <ActionIcon
                        aria-label={wt('New folder')}
                        color="cyan"
                        disabled={!folders}
                        onClick={() => setOpened(true)}
                        size="input-md"
                        variant="soft"
                    >
                        <TbFolderPlus size="24px" />
                    </ActionIcon>
                </Tooltip>
            </ActionIconGroup>
            {opened && folders && (
                <WaveFolderModal
                    folderId={null}
                    folders={folders}
                    nodes={nodes ?? []}
                    onClose={() => setOpened(false)}
                    opened
                />
            )}
        </>
    )
}
