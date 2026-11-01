import {
    Alert,
    Button,
    Card,
    Group,
    List,
    Select,
    SimpleGrid,
    Stack,
    Text,
    ThemeIcon
} from '@mantine/core'
import {
    NodeWindowA,
    NodeWindowB,
    NodeWindowC,
    NodeWindowD
} from '@widgets/wave-node-window/node-window-variants'
import { useState } from 'react'
import {
    TbLayoutBottombar,
    TbLayoutNavbar,
    TbLayoutSidebar,
    TbLayoutSidebarRight,
    TbPalette
} from 'react-icons/tb'

import { useGetNodes } from '@shared/api/hooks'
import { Page, PageHeaderShared } from '@shared/ui'
import { CountryFlag } from '@shared/ui/get-country-flag'

type TVariant = 'A' | 'B' | 'C' | 'D'

const VARIANTS: { Icon: typeof TbLayoutSidebar; key: TVariant; points: string[]; title: string }[] =
    [
        {
            key: 'A',
            title: 'А · Паспорт слева',
            Icon: TbLayoutSidebar,
            points: [
                'Слева всегда видно: состояние, имя, адрес, провайдер, сведения и кнопки действий',
                'Справа вкладки: Обзор, События, Настройки, Мониторинг, Оплата',
                'Окно одного размера, листается только содержимое вкладки'
            ]
        },
        {
            key: 'B',
            title: 'Б · Сводка сверху',
            Icon: TbLayoutNavbar,
            points: [
                'Сверху одной полосой: имя, состояние, оплата, действия значками и 4 показателя',
                'Ниже вкладки во всю ширину — больше места графикам и настройкам',
                'Окно одного размера'
            ]
        },
        {
            key: 'C',
            title: 'В · Разделы слева',
            Icon: TbLayoutBottombar,
            points: [
                'Как настройки Wave: слева разделы, справа название и пояснение раздела',
                'Действия с нодой — в меню внизу, не отвлекают',
                'Окно одного размера'
            ]
        },
        {
            key: 'D',
            title: 'Г · Панель сбоку',
            Icon: TbLayoutSidebarRight,
            points: [
                'Выезжает справа на всю высоту, список нод слева остаётся виден',
                'Ноды листаются стрелками в шапке — удобно обходить все подряд',
                'Действия кнопками, разделы переключателем'
            ]
        }
    ]

/** Wave: временная витрина окна ноды — 4 варианта на настоящих данных стенда. Убирается после выбора. */
export function NodeWindowPreviewPage() {
    const { data: nodes } = useGetNodes()
    const [uuid, setUuid] = useState<null | string>(null)
    const [open, setOpen] = useState<null | TVariant>(null)
    const list = nodes ?? []
    const node = list.find((item) => item.uuid === uuid) ?? list[0]

    return (
        <Page title="Витрина — окно ноды">
            <PageHeaderShared
                description="Выберите вариант — делаю только его. Данные настоящие, кнопки действий в витрине ничего не делают."
                icon={<TbPalette size={24} />}
                title="Витрина — окно ноды"
            />
            <Stack gap="md">
                <Group gap="sm">
                    <Select
                        data={list.map((item) => ({ value: item.uuid, label: item.name }))}
                        label="Нода для примера"
                        leftSection={
                            node ? <CountryFlag countryCode={node.countryCode} /> : undefined
                        }
                        onChange={setUuid}
                        value={node?.uuid ?? null}
                        w={280}
                    />
                </Group>
                <Alert color="gray" variant="light">
                    Во всех вариантах одни и те же вкладки: «Обзор» (показатели и графики),
                    «События», «Настройки» (форма Ремны по разделам), «Мониторинг» (свои пороги и
                    обслуживание), «Оплата» (оплаты ноды, продление работает по-настоящему).
                </Alert>
                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                    {VARIANTS.map((variant) => (
                        <Card key={variant.key} p="lg" withBorder>
                            <Group gap="sm" mb="sm" wrap="nowrap">
                                <ThemeIcon color="cyan" size="lg" variant="soft">
                                    <variant.Icon size={20} />
                                </ThemeIcon>
                                <Text c="white" fw={600} size="lg">
                                    {variant.title}
                                </Text>
                            </Group>
                            <List c="dimmed" size="sm" spacing={4}>
                                {variant.points.map((point) => (
                                    <List.Item key={point}>{point}</List.Item>
                                ))}
                            </List>
                            <Button
                                color="cyan"
                                disabled={!node}
                                mt="md"
                                onClick={() => setOpen(variant.key)}
                                variant="light"
                            >
                                Открыть вариант {variant.title.split(' ')[0]}
                            </Button>
                        </Card>
                    ))}
                </SimpleGrid>
            </Stack>
            {node && (
                <>
                    <NodeWindowA node={node} onClose={() => setOpen(null)} opened={open === 'A'} />
                    <NodeWindowB node={node} onClose={() => setOpen(null)} opened={open === 'B'} />
                    <NodeWindowC node={node} onClose={() => setOpen(null)} opened={open === 'C'} />
                    <NodeWindowD
                        node={node}
                        nodes={list}
                        onClose={() => setOpen(null)}
                        onNode={setUuid}
                        opened={open === 'D'}
                    />
                </>
            )}
        </Page>
    )
}
