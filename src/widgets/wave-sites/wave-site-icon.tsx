import { Avatar } from '@mantine/core'
import { useState } from 'react'
import { TbWorld } from 'react-icons/tb'

import { IWaveSite } from './wave-sites.texts'

/**
 * Значок сайта: картинку панель берёт с самого сайта и хранит у себя (браузер чужие сайты не трогает) и отдаёт
 * вместе со списком. Значка нет или он не открылся — глобус. demo — витрина: вместо значка первая буква названия.
 */

const COLORS = ['cyan', 'violet', 'teal', 'orange', 'pink', 'indigo', 'lime', 'grape']

export function WaveSiteIcon({
    demo = false,
    site,
    size = 18
}: {
    demo?: boolean
    site: Pick<IWaveSite, 'id' | 'name' | 'url'> & { icon?: null | string }
    size?: number
}) {
    const src = site.icon ?? ''
    const [broken, setBroken] = useState('')
    if (demo) {
        const letter = (site.name.trim()[0] ?? '?').toUpperCase()
        const color =
            COLORS[
                [...site.name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % COLORS.length
            ]
        return (
            <Avatar color={color} radius={Math.round(size / 4)} size={size} variant="filled">
                <span style={{ fontSize: Math.round(size * 0.55), fontWeight: 700 }}>{letter}</span>
            </Avatar>
        )
    }
    if (!src || broken === src)
        return <TbWorld size={size} style={{ flexShrink: 0, opacity: 0.6 }} />
    // Светлая подложка: значки рисуют под светлую вкладку браузера — чёрный на тёмном фоне панели не виден.
    const pad = Math.max(2, Math.round(size * 0.14))
    return (
        <span
            style={{
                display: 'inline-flex',
                flexShrink: 0,
                padding: pad,
                borderRadius: Math.round(size / 3.5),
                background: 'rgb(255 255 255 / 92%)'
            }}
        >
            <img
                alt=""
                height={size - pad * 2}
                onError={() => setBroken(src)}
                referrerPolicy="no-referrer"
                src={src}
                style={{ display: 'block', objectFit: 'contain' }}
                width={size - pad * 2}
            />
        </span>
    )
}
