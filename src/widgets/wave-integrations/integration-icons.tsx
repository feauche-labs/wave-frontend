import { CSSProperties } from 'react'

/**
 * Wave: значки сервисов интеграций — их собственные значки (лежат в public/integration-icons, без загрузки со
 * стороны). Размер по умолчанию — как у значков верхнего меню.
 */

const image = (src: string, size: number, style?: CSSProperties) => (
    <img
        alt=""
        aria-hidden="true"
        height={size}
        src={src}
        style={{ display: 'block', borderRadius: 4, objectFit: 'contain', ...style }}
        width={size}
    />
)

export const DpiCheckerIcon = ({ size = 18 }: { size?: number }) =>
    image('/integration-icons/dpi.ico', size)

export const BsCheckerIcon = ({ size = 18 }: { size?: number }) =>
    image('/integration-icons/bschecker.svg', size)

export const CloudflareIcon = ({ size = 18 }: { size?: number }) =>
    image('/integration-icons/cloudflare.ico', size)

export const RegruIcon = ({ size = 18 }: { size?: number }) =>
    image('/integration-icons/regru.ico', size)

/** DNS: значки REG.RU и Cloudflare внахлёст — как в nodeservice. */
export function DnsIcon({ size = 18 }: { size?: number }) {
    const part = Math.round(size * 0.68)
    return (
        <span
            aria-hidden="true"
            style={{ position: 'relative', display: 'inline-block', width: size, height: size }}
        >
            {image('/integration-icons/regru.ico', part, { position: 'absolute', top: 0, left: 0 })}
            {image('/integration-icons/cloudflare.ico', part, {
                position: 'absolute',
                right: 0,
                bottom: 0,
                boxShadow: '0 0 0 1px var(--mantine-color-dark-7)'
            })}
        </span>
    )
}

export const DnsProviderIcon = ({
    provider,
    size = 16
}: {
    provider: 'cloudflare' | 'regru'
    size?: number
}) => (provider === 'cloudflare' ? <CloudflareIcon size={size} /> : <RegruIcon size={size} />)
