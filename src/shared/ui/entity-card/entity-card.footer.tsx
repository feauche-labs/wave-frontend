import { CopyButton, Text, Tooltip, UnstyledButton } from '@mantine/core'
import i18n from 'i18next'
import { ReactNode } from 'react'
import { TbCheck, TbCopy } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

import classes from './entity-card.module.css'

/**
 * Wave: низ плитки — короткий ID (нажатие копирует полный) и полезное справа: дата изменения, ноды, формат.
 */
export function EntityCardFooter({ children, uuid }: { children?: ReactNode; uuid: string }) {
    return (
        <div className={classes.footer}>
            <CopyButton timeout={1500} value={uuid}>
                {({ copied, copy }) => (
                    <Tooltip label={copied ? wt('ID copied') : wt('Copy ID')} withArrow>
                        <UnstyledButton
                            className={classes.footerId}
                            data-copied={copied || undefined}
                            onClick={(event) => {
                                event.stopPropagation()
                                copy()
                            }}
                        >
                            {copied ? <TbCheck size={13} /> : <TbCopy size={13} />}
                            <span>ID {uuid.slice(0, 8)}</span>
                        </UnstyledButton>
                    </Tooltip>
                )}
            </CopyButton>
            {children && <div className={classes.footerExtra}>{children}</div>}
        </div>
    )
}

/** «Изменён 30 окт» (другой год — с годом). */
export function EntityCardChanged({ date }: { date: Date | string }) {
    const value = new Date(date)
    const ru = (i18n.resolvedLanguage ?? i18n.language ?? '').startsWith('ru')
    const text = value.toLocaleDateString(ru ? 'ru-RU' : 'en-US', {
        day: 'numeric',
        month: 'short',
        ...(value.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' })
    })
    return (
        <Text c="dimmed" component="span" size="xs" title={value.toLocaleString()}>
            {wt('Changed')} {text.replace('.', '')}
        </Text>
    )
}
