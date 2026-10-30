/* eslint-disable no-param-reassign */
import xbytes from 'xbytes'

import { wtUnits } from '@shared/i18n/wave-translate'

export function prettifyBytesUtil(
    bytesInput: null | number | string | undefined,
    returnZero: true
): string
export function prettifyBytesUtil(
    bytesInput: null | number | string | undefined,
    returnZero?: false
): string | undefined
export function prettifyBytesUtil(
    bytesInput: null | number | string | undefined,
    returnZero: boolean = false
): string | undefined {
    if (!bytesInput) {
        return returnZero ? '0' : undefined
    }
    if (typeof bytesInput === 'string') {
        bytesInput = Number(bytesInput)
    }

    // Wave: единицы на языке панели.
    return wtUnits(xbytes(bytesInput, { iec: true }))
}

export function prettySiBytesUtil(
    bytesInput: number | string | undefined,
    returnZero: boolean = false
): string | undefined {
    if (!bytesInput) {
        return returnZero ? wtUnits('0 B') : undefined
    }
    if (typeof bytesInput === 'string') {
        bytesInput = Number(bytesInput)
    }

    return wtUnits(xbytes(bytesInput, { iec: false }))
}

export function prettySiRealtimeBytesUtil(
    bytesInput: number | string | undefined,
    returnZero: boolean = false,
    withSeconds: boolean = false
): string | undefined {
    if (!bytesInput) {
        return returnZero ? wtUnits('0 B/s') : undefined
    }
    if (typeof bytesInput === 'string') {
        bytesInput = Number(bytesInput)
    }

    const res = xbytes(bytesInput, { iec: false, bits: true })

    return wtUnits(`${res}${withSeconds ? '/s' : ''}`)
}
