import { Badge, Box, Divider, Group, NavLink, Stack, Title } from '@mantine/core'
import { PiArrowRight } from 'react-icons/pi'
import { NavLink as RouterLink, useLocation } from 'react-router'

import { useMobileMenuSections } from '../menu-sections/mobile-menu-sections'
import classes from './mobile-navigation.module.css'

interface IProps {
    onClose?: () => void
}

export const MobileNavigation = (props: IProps) => {
    const { onClose } = props
    const { pathname } = useLocation()

    const menu = useMobileMenuSections()

    return (
        <Stack gap="md" pb="md" pt="md">
            {menu.map((item, index) => (
                <Box key={item.id}>
                    {index > 0 && <Divider color="cyan.4" mb="lg" opacity={0.3} variant="dashed" />}
                    <Title className={classes.sectionTitle} order={6}>
                        {item.header}
                    </Title>

                    <Stack gap={1}>
                        {item.section.map((subItem) =>
                            subItem.dropdownItems ? (
                                <NavLink
                                    active={false}
                                    childrenOffset={0}
                                    className={classes.sectionLink}
                                    key={subItem.id}
                                    label={
                                        subItem.alert ? (
                                            <Group gap={8} wrap="nowrap">
                                                {subItem.name}
                                                <Box
                                                    bg="red.6"
                                                    h={7}
                                                    style={{ borderRadius: 99, flexShrink: 0 }}
                                                    w={7}
                                                />
                                            </Group>
                                        ) : (
                                            subItem.name
                                        )
                                    }
                                    leftSection={subItem.icon && <subItem.icon />}
                                    variant="light"
                                >
                                    {subItem.dropdownItems?.map((dropdownItem) => (
                                        <NavLink
                                            active={pathname.includes(dropdownItem.href)}
                                            className={classes.sectionDropdownItemLink}
                                            component={RouterLink}
                                            key={dropdownItem.id}
                                            label={dropdownItem.name}
                                            leftSection={
                                                dropdownItem.icon ? (
                                                    <dropdownItem.icon />
                                                ) : (
                                                    <PiArrowRight />
                                                )
                                            }
                                            onClick={onClose}
                                            rightSection={
                                                dropdownItem.badge ? (
                                                    // Справа у выбранного пункта — точка Ремны; счётчик стоит левее неё.
                                                    <Badge
                                                        color="red"
                                                        mr={14}
                                                        size="sm"
                                                        variant="filled"
                                                    >
                                                        {dropdownItem.badge}
                                                    </Badge>
                                                ) : undefined
                                            }
                                            to={dropdownItem.href}
                                            variant="subtle"
                                        />
                                    ))}
                                </NavLink>
                            ) : (
                                <NavLink
                                    active={pathname === subItem.href}
                                    className={classes.sectionLink}
                                    component={RouterLink}
                                    key={subItem.id}
                                    label={subItem.name}
                                    leftSection={subItem.icon && <subItem.icon />}
                                    onClick={onClose}
                                    to={subItem.href}
                                    variant="subtle"
                                    {...(subItem.newTab
                                        ? { target: '_blank', rel: 'noopener noreferrer' }
                                        : {})}
                                />
                            )
                        )}
                    </Stack>
                </Box>
            ))}
        </Stack>
    )
}
