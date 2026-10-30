import { rem } from '@mantine/core'
import { TbBrandGithub } from 'react-icons/tb'

import { HeaderControl } from './HeaderControl'

interface GithubControlProps {
    link: string
}

// Wave: репозиторий закрытый — без счётчика звёзд, просто ссылка.
export function GithubControl({ link, ...others }: GithubControlProps) {
    return (
        <HeaderControl
            component="a"
            href={link}
            rel="noopener noreferrer"
            target="_blank"
            {...others}
        >
            <TbBrandGithub style={{ width: rem(22), height: rem(22) }} />
        </HeaderControl>
    )
}
