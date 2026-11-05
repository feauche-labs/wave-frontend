import { Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useCallback, useEffect, useRef } from 'react'

import { wt } from '@shared/i18n/wave-translate'

/**
 * Wave: закрытие окна правки — кликом мимо, Esc, крестиком или кнопкой «Закрыть». Если в окне есть несохранённые
 * правки, сначала спрашиваем: случайный клик не должен стирать введённое. Пока идёт отправка, окно не закрывается —
 * иначе изменение применится без окна с итогом. Esc ловят все открытые окна Mantine разом: пока открыт вопрос из окна
 * правки (ask), само окно на Esc не закрывается — закрывается только вопрос.
 */

type TConfirm = Parameters<typeof modals.openConfirmModal>[0]

/** Что окну правки нужно от стража закрытия: открыть вопрос и сообщить о правках и отправке. */
export interface IGuard {
    ask: (props: TConfirm) => void
    onBusy: (value: boolean) => void
    onDirty: (value: boolean) => void
}

export function useCloseGuard(onClose: () => void, options: { lostText?: string } = {}) {
    const dirty = useRef(false)
    const busy = useRef(false)
    const asking = useRef(false)
    const onDirty = useCallback((value: boolean) => {
        dirty.current = value
    }, [])
    const onBusy = useCallback((value: boolean) => {
        busy.current = value
    }, [])
    const ask = useCallback((props: TConfirm) => {
        asking.current = true
        modals.openConfirmModal({
            ...props,
            onClose: () => {
                props.onClose?.()
                // Тот же Esc ещё дойдёт до окна правки — отметку снимаем уже после него.
                window.setTimeout(() => {
                    asking.current = false
                }, 0)
            }
        })
    }, [])
    const close = () => {
        if (asking.current || busy.current) return
        if (!dirty.current) return onClose()
        ask({
            title: wt('Close without saving?'),
            children: (
                <Text size="sm">
                    {options.lostText ?? wt('The changes in the window will be lost.')}
                </Text>
            ),
            labels: { confirm: wt('Close'), cancel: wt('Back to editing') },
            centered: true,
            cancelProps: { variant: 'subtle' },
            confirmProps: { color: 'red', variant: 'soft' },
            onConfirm: onClose
        })
    }
    return { ask, close, onBusy, onDirty }
}

/** Сообщает стражу, есть ли несохранённые правки и идёт ли отправка; при закрытии окна — сбрасывает отметки. */
export function useReportGuard(guard: IGuard, dirty: boolean, busy: boolean) {
    const { onBusy, onDirty } = guard
    useEffect(() => onDirty(dirty), [dirty, onDirty])
    useEffect(() => onBusy(busy), [busy, onBusy])
    useEffect(
        () => () => {
            onDirty(false)
            onBusy(false)
        },
        [onBusy, onDirty]
    )
}
