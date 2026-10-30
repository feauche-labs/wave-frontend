import { Alert, Box, Collapse, Group, Stack, Text } from '@mantine/core'
import { CSSProperties, ReactNode } from 'react'
import { TbInfoCircle } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

import classes from './wave-settings.module.css'

/**
 * Строка настройки: слева — что это и зачем, справа — переключатель или поле.
 * children — то, что раскрывается под строкой (например, поля при включённом переключателе).
 */
export function WaveRow({
    children,
    control,
    description,
    expanded = true,
    title
}: {
    children?: ReactNode
    control?: ReactNode
    description?: ReactNode
    expanded?: boolean
    title: ReactNode
}) {
    return (
        <Box className={classes.row}>
            <Group gap="lg" justify="space-between" wrap="nowrap">
                <Stack gap={2} miw={0}>
                    <Text fw={500} size="sm">
                        {title}
                    </Text>
                    {description && (
                        <Text c="dimmed" size="xs">
                            {description}
                        </Text>
                    )}
                </Stack>
                {control && <Box className={classes.rowControl}>{control}</Box>}
            </Group>
            {children && (
                <Collapse expanded={expanded}>
                    <Box className={classes.rowBody}>{children}</Box>
                </Collapse>
            )}
        </Box>
    )
}

/** Небольшой заголовок группы строк внутри карточки. */
export function WaveGroupTitle({ children }: { children: ReactNode }) {
    return (
        <Text c="dimmed" className={classes.groupTitle} fw={600} size="xs" tt="uppercase">
            {children}
        </Text>
    )
}

/** Колонки внутри широкой карточки: на узком экране встают друг под другом. */
export function WaveColumns({ children, cols }: { children: ReactNode; cols: 2 | 3 }) {
    return (
        <div className={classes.columns} style={{ '--wave-cols': cols } as CSSProperties}>
            {children}
        </div>
    )
}

export function WaveColumn({ children, title }: { children: ReactNode; title?: ReactNode }) {
    return (
        <div className={classes.column}>
            {title && <WaveGroupTitle>{title}</WaveGroupTitle>}
            {children}
        </div>
    )
}

/** Одна спокойная подсказка на вкладку вместо значков «из .env» у каждого поля. */
export function WaveEnvNote() {
    return (
        <Alert color="gray" icon={<TbInfoCircle size={18} />} radius="md" variant="light">
            {wt(
                'Values are taken from the .env file for now. After you save here, the panel uses the values from this page.'
            )}
        </Alert>
    )
}
