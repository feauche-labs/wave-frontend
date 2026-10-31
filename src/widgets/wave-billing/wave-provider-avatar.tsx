import { Avatar } from '@mantine/core'

import { useGetWaveProviderIcons } from '@shared/api/hooks/wave/wave-billing.hooks'
import { faviconResolver } from '@shared/utils/misc'

/**
 * Wave: значок провайдера. Сначала иконка, которую панель сама взяла с сайта (хранится у нас), потом кэш Google
 * по ссылке Ремны, а без них — первая буква названия.
 */
export function WaveProviderAvatar({
    provider,
    size = 38,
    src
}: {
    provider: { faviconLink?: null | string; name: string; uuid?: null | string }
    size?: number
    /** Своя картинка (превью в окне провайдера). null — показать букву. */
    src?: null | string
}) {
    const { data } = useGetWaveProviderIcons()
    const stored = provider.uuid ? data?.items[provider.uuid]?.dataUrl : null
    const image =
        src !== undefined ? src : (stored ?? faviconResolver(provider.faviconLink ?? null) ?? null)
    return (
        <Avatar
            alt={provider.name}
            color="cyan"
            radius="md"
            size={size}
            src={image}
            style={{ flexShrink: 0 }}
            variant="light"
        >
            {(provider.name.trim() || '?').slice(0, 1).toUpperCase()}
        </Avatar>
    )
}
