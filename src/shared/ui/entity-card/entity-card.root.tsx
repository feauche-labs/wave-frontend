import { Box, Card } from '@mantine/core'
import clsx from 'clsx'

import classes from './entity-card.module.css'

interface EntityCardProps {
    children: React.ReactNode
    isActive?: boolean
    onClick?: () => void
}

export function EntityCardRoot(props: EntityCardProps) {
    const { children, isActive = true, onClick } = props

    return (
        <Card
            className={classes.card}
            data-clickable={onClick ? true : undefined}
            // Wave: плитка вместо тонкой строки — профили, сквады, страницы подписки, шаблоны, плагины.
            data-layout="tile"
            onClick={onClick}
            onKeyDown={
                onClick
                    ? (event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return
                          if (event.target !== event.currentTarget) return

                          event.preventDefault()
                          onClick()
                      }
                    : undefined
            }
            pb={12}
            pl={16}
            pr={12}
            pt={14}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
        >
            <Box className={clsx(classes.rail, { [classes.railInactive]: !isActive })} />
            {children}
        </Card>
    )
}
