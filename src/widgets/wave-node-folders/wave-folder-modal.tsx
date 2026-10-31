import { Button, Group, Modal, MultiSelect, Stack, Text, TextInput } from '@mantine/core'
import { GetNodesCommand } from '@remnawave/backend-contract'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { TbFolder } from 'react-icons/tb'

import {
    saveWaveNodeFolders,
    TWaveNodeFolders,
    WAVE_NODE_FOLDERS_KEY
} from '@shared/api/hooks/wave/wave-node-folders.hooks'
import { wt } from '@shared/i18n/wave-translate'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

type TNode = GetNodesCommand.Response['response'][number]

/**
 * Wave: новая папка или правка папки — название и какие ноды в ней. Нода бывает только в одной папке:
 * выбранная здесь уходит из прежней.
 */
export function WaveFolderModal({
    folderId,
    folders,
    nodes,
    onClose,
    opened
}: {
    folderId: null | string
    folders: TWaveNodeFolders
    nodes: TNode[]
    onClose: () => void
    opened: boolean
}) {
    const client = useQueryClient()
    const current = folders.folders.find((folder) => folder.id === folderId)
    const [name, setName] = useState(current?.name ?? '')
    const [selected, setSelected] = useState<string[]>(
        current
            ? Object.entries(folders.placement)
                  .filter(([, folder]) => folder === current.id)
                  .map(([node]) => node)
            : []
    )
    const [busy, setBusy] = useState(false)

    const save = async () => {
        const id = current?.id ?? crypto.randomUUID()
        const placement = Object.fromEntries(
            Object.entries(folders.placement).filter(([, folder]) => folder !== id)
        )
        for (const node of selected) placement[node] = id
        setBusy(true)
        try {
            const next = await saveWaveNodeFolders({
                ...folders,
                folders: current
                    ? folders.folders.map((folder) =>
                          folder.id === id ? { ...folder, name: name.trim() } : folder
                      )
                    : [...folders.folders, { id, name: name.trim() }],
                placement
            })
            client.setQueryData(WAVE_NODE_FOLDERS_KEY, next)
            onClose()
        } catch {
            // Ошибку показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    const folderName = (node: string) =>
        folders.folders.find((folder) => folder.id === folders.placement[node])?.name

    return (
        <Modal
            centered
            onClose={onClose}
            opened={opened}
            title={
                <BaseOverlayHeader
                    iconColor="cyan"
                    IconComponent={TbFolder}
                    iconVariant="soft"
                    title={current ? wt('Folder') : wt('New folder')}
                />
            }
        >
            <Stack gap="md">
                <TextInput
                    data-autofocus
                    label={wt('Name')}
                    maxLength={60}
                    onChange={(e) => setName(e.currentTarget.value)}
                    placeholder={wt('For example, Europe or Aeza')}
                    value={name}
                />
                <MultiSelect
                    clearable
                    data={nodes.map((node) => {
                        const other = folderName(node.uuid)
                        return {
                            value: node.uuid,
                            label:
                                other && folders.placement[node.uuid] !== current?.id
                                    ? `${node.name} · ${other}`
                                    : node.name
                        }
                    })}
                    label={wt('Nodes in the folder')}
                    maxDropdownHeight={280}
                    onChange={setSelected}
                    placeholder={wt('Choose nodes')}
                    searchable
                    value={selected}
                />
                <Text c="dimmed" size="xs">
                    {wt(
                        'A node can be in one folder only — the chosen ones move here from other folders.'
                    )}
                </Text>
                <Group justify="flex-end" mt="sm">
                    <Button color="gray" onClick={onClose} variant="subtle">
                        {wt('Cancel')}
                    </Button>
                    <Button
                        color="teal"
                        disabled={!name.trim()}
                        loading={busy}
                        onClick={() => void save()}
                        variant="soft"
                    >
                        {wt('Save')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    )
}
