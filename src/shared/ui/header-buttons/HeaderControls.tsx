import { BoxProps, Group } from '@mantine/core'
import { ReactNode } from 'react'

import { GithubControl } from './GithubControl'
import { LanguageControl } from './LanguageControl'
import { LogoutControl } from './LogoutControl'
import { RecapControl } from './RecapControl'
import { VersionControl } from './VersionControl'

// Wave: без кнопок Telegram, поддержки и Prime Remnawave; GitHub ведёт в наш репозиторий.
interface HeaderControlsProps extends BoxProps {
    /** Wave: свои кнопки перед выбором языка (например, «Свои сайты»). */
    extra?: ReactNode
    githubLink?: string
    withGithub?: boolean
    withLanguage?: boolean
    withLogout?: boolean
    withRecap?: boolean
    withVersion?: boolean
}

export function HeaderControls({
    extra,
    githubLink,
    withGithub = true,
    withLogout = true,
    withLanguage = true,
    withVersion = true,
    withRecap = false,
    ...others
}: HeaderControlsProps) {
    return (
        <Group gap="xs" {...others}>
            {withVersion && <VersionControl />}
            {withGithub && <GithubControl link={githubLink!} />}
            {withRecap && <RecapControl />}
            {extra}
            {withLanguage && <LanguageControl />}
            {withLogout && <LogoutControl />}
        </Group>
    )
}
