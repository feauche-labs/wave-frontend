import { ElementType } from 'react'

export interface MenuItem {
    /** Wave: красная точка у раздела в верхнем меню — внутри что-то требует внимания. */
    alert?: boolean
    header?: string
    icon?: ElementType
    id?: string
    section: {
        /** Wave: красная точка у пункта — внутри что-то требует внимания. */
        alert?: boolean
        /** Wave: счётчик справа у пункта верхнего меню. */
        badge?: number
        dropdownItems?: {
            /** Wave: счётчик справа (например, активные события). */
            badge?: number
            href: string
            icon?: ElementType
            id: string
            name: string
        }[]
        href: string
        icon: ElementType
        id: string
        name: string
        newTab?: boolean
    }[]
}
