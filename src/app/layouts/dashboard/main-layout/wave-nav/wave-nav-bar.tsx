import { Menu, Menubar } from '@mantine/core'
import { ElementType, Fragment } from 'react'
import { PiCaretDownBold } from 'react-icons/pi'
import { Link, matchPath, useLocation, useNavigate } from 'react-router'

import { useDesktopMenuSections } from '../menu-sections/desktop-menu-sections'
import { MenuItem } from '../menu-sections/interfaces'
import classes from './wave-nav.module.css'

const NavIcon = ({ icon: Icon }: { icon?: ElementType }) =>
    Icon ? (
        <span className={classes.icon}>
            <Icon />
        </span>
    ) : null

const isPathActive = (pathname: string, href: string): boolean =>
    matchPath({ path: href, end: false }, pathname) !== null

const isSectionActive = (section: MenuItem, pathname: string) =>
    section.section.some((item) => {
        if (item.newTab) return false
        const hrefs = [item.href, ...(item.dropdownItems?.map((child) => child.href) ?? [])]
        return hrefs.some((href) => isPathActive(pathname, href))
    })

const externalLinkProps = (newTab?: boolean) =>
    newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

/**
 * Wave: верхнее меню — компактные пункты, выбранный слегка подсвечен (выбран из витрины 10 видов, «как в Linear»).
 * iconsOnly — на узком экране только значки, подпись во всплывающей подсказке.
 */
export function WaveNavBar({ iconsOnly = false }: { iconsOnly?: boolean }) {
    const { pathname } = useLocation()
    const navigate = useNavigate()
    const menu = useDesktopMenuSections()

    return (
        <Menubar className={classes.bar} data-icons={iconsOnly || undefined} trigger="hover">
            {menu.map((section) => {
                const active = isSectionActive(section, pathname)
                const single =
                    section.section.length === 1 &&
                    !section.section[0].dropdownItems &&
                    !section.section[0].newTab
                        ? section.section[0]
                        : null

                if (single) {
                    return (
                        <Menubar.Menu key={section.id}>
                            <Menubar.Target
                                className={classes.item}
                                data-active={active || undefined}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        navigate(single.href)
                                    }
                                }}
                                title={iconsOnly ? section.header : undefined}
                                {...{ component: Link, to: single.href }}
                            >
                                <NavIcon icon={section.icon ?? single.icon} />
                                <span className={classes.label}>{section.header}</span>
                            </Menubar.Target>
                        </Menubar.Menu>
                    )
                }

                const first = section.section.find((item) => !item.newTab)
                const firstHref = first?.dropdownItems?.[0]?.href ?? first?.href

                return (
                    <Menubar.Menu key={section.id} width={250} withinPortal>
                        <Menubar.Target
                            className={classes.item}
                            data-active={active || undefined}
                            title={iconsOnly ? section.header : undefined}
                            {...(firstHref ? { component: Link, to: firstHref } : {})}
                        >
                            <NavIcon icon={section.icon} />
                            <span className={classes.label}>{section.header}</span>
                            <PiCaretDownBold className={classes.caret} size={11} />
                        </Menubar.Target>
                        <Menubar.Dropdown>
                            {section.section.map((item, index) =>
                                item.dropdownItems ? (
                                    <Fragment key={item.id}>
                                        {index > 0 && <Menu.Divider />}
                                        <Menu.Label>{item.name}</Menu.Label>
                                        {item.dropdownItems.map((child) => (
                                            <Menu.Item
                                                className={
                                                    isPathActive(pathname, child.href)
                                                        ? classes.menuItemActive
                                                        : undefined
                                                }
                                                component={Link}
                                                key={child.id}
                                                leftSection={<NavIcon icon={child.icon} />}
                                                to={child.href}
                                            >
                                                {child.name}
                                            </Menu.Item>
                                        ))}
                                        {index < section.section.length - 1 && <Menu.Divider />}
                                    </Fragment>
                                ) : (
                                    <Menu.Item
                                        className={
                                            !item.newTab && isPathActive(pathname, item.href)
                                                ? classes.menuItemActive
                                                : undefined
                                        }
                                        component={Link}
                                        key={item.id}
                                        leftSection={<NavIcon icon={item.icon} />}
                                        to={item.href}
                                        {...externalLinkProps(item.newTab)}
                                    >
                                        {item.name}
                                    </Menu.Item>
                                )
                            )}
                        </Menubar.Dropdown>
                    </Menubar.Menu>
                )
            })}
        </Menubar>
    )
}
