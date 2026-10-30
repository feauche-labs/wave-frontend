import { AppShell, Box, Group } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'

import { LayoutBrand, LayoutMain } from '../layout-shared'
import classes from '../layout.module.css'
import { WaveNavBar } from '../wave-nav/wave-nav-bar'

interface IProps {
    headerControls: React.ReactNode
    isHiResDesktop: boolean
}

/** Wave: одна строка шапки — знак слева, меню по центру, кнопки справа. */
export const CompactLayout = (props: IProps) => {
    const { headerControls, isHiResDesktop } = props
    // Меню с подписями помещается в одну строку только на широком экране — на обычном показываем значки.
    const isWide = useMediaQuery('(min-width: 1680px)', true, { getInitialValueInEffect: false })

    return (
        <AppShell
            className={classes.appShellFadeIn}
            header={{ height: 60, offset: false }}
            padding="xl"
        >
            <AppShell.Header className={classes.header}>
                <Box
                    h={60}
                    px="lg"
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr auto 1fr',
                        alignItems: 'center',
                        gap: 16
                    }}
                >
                    <LayoutBrand gap="xs" style={{ flexShrink: 0 }} wrap="nowrap" />
                    <WaveNavBar iconsOnly={!isWide} />
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                        {headerControls}
                    </Group>
                </Box>
            </AppShell.Header>

            <LayoutMain
                pl={isHiResDesktop ? '10vw' : undefined}
                pr={isHiResDesktop ? '10vw' : undefined}
                pt="calc(var(--app-shell-header-height) + var(--mantine-spacing-md))"
            />
        </AppShell>
    )
}
