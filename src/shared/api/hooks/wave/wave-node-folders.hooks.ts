import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { instance } from '../../axios'
import { handleRequestError } from '../../helpers'

/** Wave: папки нод — только группировка в панели. */
const foldersSchema = z.object({
    folders: z.array(z.object({ id: z.string(), name: z.string() })),
    placement: z.record(z.string(), z.string()),
    /** Порядок верхнего уровня: папки («folder:<id>») вперемешку с нодами вне папок. */
    rootOrder: z.array(z.string()).default([])
})

export type TWaveNodeFolders = z.output<typeof foldersSchema>

export const WAVE_NODE_FOLDERS_KEY = ['wave', 'node-folders'] as const

export function useGetWaveNodeFolders() {
    return useQuery({
        queryKey: WAVE_NODE_FOLDERS_KEY,
        queryFn: async () => {
            try {
                const { data } = await instance.get('/api/wave/nodes/folders')
                return z.object({ response: foldersSchema }).parse(data).response
            } catch (error) {
                return handleRequestError(error)
            }
        }
    })
}

export async function saveWaveNodeFolders(value: TWaveNodeFolders): Promise<TWaveNodeFolders> {
    try {
        const { data } = await instance.put('/api/wave/nodes/folders', value)
        return z.object({ response: foldersSchema }).parse(data).response
    } catch (error) {
        return handleRequestError(error)
    }
}
