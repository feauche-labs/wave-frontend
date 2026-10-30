/* eslint-disable @stylistic/indent */

import { Box, BoxProps, ElementProps } from '@mantine/core'

interface LogoProps
    extends ElementProps<'svg', keyof BoxProps>, Omit<BoxProps, 'children' | 'ref'> {
    size?: number | string
}

/** Wave: знак — одна плавная волна (вариант 1 из витрины). */
export function Logo({ size, style, ...props }: LogoProps) {
    return (
        <Box
            component="svg"
            fill="none"
            style={{ width: size, height: size, ...style }}
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            {...props}
        >
            <path
                d="M2.5 13.5c2.4-5 4.8-5 7.2 0s4.8 5 7.2 0c1.3-2.7 2.6-3.6 4.6-2.6"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.4}
            />
        </Box>
    )
}
