import { Loader, Modal, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { create } from 'zustand'

import { instance } from '@shared/api/axios'
import { useSaveWaveEnv } from '@shared/api/hooks/wave/wave-env.hooks'
import { waveQueryKeys } from '@shared/api/hooks/wave/wave.query.hooks'
import { wt } from '@shared/i18n/wave-translate'

type TPhase = 'idle' | 'restarting' | 'slow'

const useWaveApplyStore = create<{ phase: TPhase }>(() => ({ phase: 'idle' }))

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Сервер после сохранения перезапускается: сначала пропадает, потом возвращается.
 * Ждём возвращения; если пропажу не застали (перезапуск быстрее опроса) — хватит 8 секунд ответов.
 */
export async function waitForPanel(onSlow?: () => void): Promise<boolean> {
    const started = Date.now()
    let wentDown = false
    await sleep(2_000)
    while (Date.now() - started < 90_000) {
        try {
            await instance.get('/api/wave/settings/env', { timeout: 3_000 })
            if (wentDown || Date.now() - started > 8_000) return true
        } catch {
            wentDown = true
        }
        if (Date.now() - started > 20_000) onSlow?.()
        await sleep(1_000)
    }
    return false
}

/** Сохранить настройки из .env и дождаться, пока панель перезапустится с ними. */
export function useApplyWaveEnv() {
    const queryClient = useQueryClient()
    const { mutateAsync } = useSaveWaveEnv()
    const [busy, setBusy] = useState(false)

    const apply = async (values: Record<string, null | string>): Promise<boolean> => {
        setBusy(true)
        try {
            try {
                await mutateAsync({ variables: { values } })
            } catch (error) {
                notifications.show({
                    title: wt('Not saved'),
                    message: error instanceof Error ? error.message : String(error),
                    color: 'red'
                })
                return false
            }

            useWaveApplyStore.setState({ phase: 'restarting' })
            const ok = await waitForPanel(() => useWaveApplyStore.setState({ phase: 'slow' }))
            useWaveApplyStore.setState({ phase: 'idle' })
            await queryClient.invalidateQueries({ queryKey: waveQueryKeys.getEnv.queryKey })

            notifications.show(
                ok
                    ? {
                          title: wt('Saved'),
                          message: wt('Settings saved and applied'),
                          color: 'teal'
                      }
                    : {
                          title: wt('The panel is restarting longer than usual'),
                          message: wt('Settings are saved. Refresh the page in a minute.'),
                          color: 'yellow'
                      }
            )
            return ok
        } finally {
            setBusy(false)
        }
    }

    return { apply, busy }
}

/** Окно на время перезапуска — чтобы не казалось, что панель сломалась. */
export function WaveApplyOverlay() {
    const phase = useWaveApplyStore((state) => state.phase)

    return (
        <Modal
            centered
            closeOnClickOutside={false}
            closeOnEscape={false}
            onClose={() => undefined}
            opened={phase !== 'idle'}
            overlayProps={{ backgroundOpacity: 0.6, blur: 4 }}
            radius="lg"
            size="sm"
            withCloseButton={false}
        >
            <Stack align="center" gap="sm" py="md">
                <Loader color="cyan" type="dots" />
                <Text fw={600}>{wt('Applying settings')}</Text>
                <Text c="dimmed" size="sm" ta="center">
                    {phase === 'slow'
                        ? wt('Taking longer than usual — wait a little more.')
                        : wt('The panel is restarting, it takes a few seconds.')}
                </Text>
            </Stack>
        </Modal>
    )
}
