import {
    Anchor,
    Box,
    Button,
    Group,
    Modal,
    ScrollArea,
    SegmentedControl,
    Stack,
    Table,
    Text,
    Tooltip,
    UnstyledButton
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'

import { TBsUnit } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { DISTRICTS, districtOf, pointsCount } from './wave-bs.texts'

/**
 * Wave: точки проверки BS Checker — таблица «оператор × округ». Точка — оператор в округе с режимом белого списка
 * («БС» — включён, «·» — без него). Нажимайте клетки, строки и столбцы; «Готово» — выбор уходит в форму.
 */

type TMode = 'any' | 'off' | 'on'

const fits = (unit: TBsUnit, mode: TMode) =>
    unit.probeable && (mode === 'any' ? true : unit.dpi === mode)

function Body({
    onClose,
    onDone,
    units,
    value
}: {
    onClose: () => void
    onDone: (keys: string[]) => void
    units: TBsUnit[]
    value: string[]
}) {
    const isMobile = useIsMobile()
    const [selected, setSelected] = useState<Set<string>>(new Set(value))
    const chosen = units.filter((unit) => selected.has(unit.op_key))
    const [mode, setMode] = useState<TMode>(
        chosen.length && chosen.every((unit) => unit.dpi === 'off') ? 'off' : 'on'
    )
    const operators = [
        ...new Map(
            units.filter((unit) => fits(unit, mode)).map((unit) => [unit.operator, unit.name])
        )
    ]
    const cell = (operator: string, district: string) =>
        units.filter(
            (unit) =>
                unit.operator === operator && districtOf(unit) === district && fits(unit, mode)
        )
    const toggle = (list: TBsUnit[]) => {
        if (!list.length) return
        const all = list.every((unit) => selected.has(unit.op_key))
        const next = new Set(selected)
        for (const unit of list) {
            if (all) next.delete(unit.op_key)
            else next.add(unit.op_key)
        }
        setSelected(next)
    }
    const allInMode = units.filter((unit) => fits(unit, mode))

    return (
        <Stack gap="sm">
            <Text c="dimmed" fz={12.5}>
                {tr(
                    'A point is an operator in a federal district. Click cells, rows and columns.',
                    'Точка — оператор в федеральном округе. Нажимайте клетки, строки и столбцы.'
                )}
            </Text>
            <SegmentedControl
                data={[
                    { value: 'on', label: tr('With the whitelist', 'С белым списком') },
                    { value: 'off', label: tr('Without the whitelist', 'Без белого списка') },
                    { value: 'any', label: tr('Any', 'Любые') }
                ]}
                fullWidth
                onChange={(next) => setMode(next as TMode)}
                orientation={isMobile ? 'vertical' : 'horizontal'}
                value={mode}
            />
            <Group gap="md">
                <Anchor
                    component="button"
                    fz="sm"
                    onClick={() =>
                        setSelected(new Set([...selected, ...allInMode.map((unit) => unit.op_key)]))
                    }
                    type="button"
                >
                    {mode === 'on'
                        ? tr('Select all with the whitelist', 'Выбрать все с белым списком')
                        : mode === 'off'
                          ? tr('Select all without the whitelist', 'Выбрать все без белого списка')
                          : tr('Select all', 'Выбрать все')}
                </Anchor>
                <Anchor
                    component="button"
                    fz="sm"
                    onClick={() => setSelected(new Set())}
                    type="button"
                >
                    {tr('Clear', 'Очистить')}
                </Anchor>
            </Group>
            <ScrollArea type="auto">
                <Table miw={760} withColumnBorders={false}>
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th />
                            {DISTRICTS.map((district) => (
                                <Table.Th key={district.code} p={4} ta="center">
                                    <UnstyledButton
                                        onClick={() =>
                                            toggle(
                                                operators.flatMap(([operator]) =>
                                                    cell(operator, district.code)
                                                )
                                            )
                                        }
                                    >
                                        <Text c="dimmed" fw={600} fz={11.5}>
                                            {district.label()}
                                        </Text>
                                    </UnstyledButton>
                                </Table.Th>
                            ))}
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {operators.map(([operator, name]) => (
                            <Table.Tr key={operator}>
                                <Table.Td p={4}>
                                    <UnstyledButton
                                        onClick={() =>
                                            toggle(
                                                DISTRICTS.flatMap((district) =>
                                                    cell(operator, district.code)
                                                )
                                            )
                                        }
                                    >
                                        <Text c="white" fw={600} fz="sm">
                                            {name}
                                        </Text>
                                    </UnstyledButton>
                                </Table.Td>
                                {DISTRICTS.map((district) => {
                                    const list = cell(operator, district.code)
                                    const on = list.some((unit) => unit.dpi === 'on')
                                    const off = list.some((unit) => unit.dpi !== 'on')
                                    const picked =
                                        list.length > 0 &&
                                        list.every((unit) => selected.has(unit.op_key))
                                    const mark = !list.length
                                        ? '—'
                                        : on && off
                                          ? tr('WL·', 'БС·')
                                          : on
                                            ? tr('WL', 'БС')
                                            : '·'
                                    return (
                                        <Table.Td key={district.code} p={3}>
                                            <Tooltip
                                                label={
                                                    list.length
                                                        ? `${name} · ${district.label()} · ${
                                                              on && off
                                                                  ? tr(
                                                                        'with and without the whitelist',
                                                                        'с белым списком и без'
                                                                    )
                                                                  : on
                                                                    ? tr(
                                                                          'whitelist on',
                                                                          'белый список включён'
                                                                      )
                                                                    : tr(
                                                                          'no whitelist',
                                                                          'без белого списка'
                                                                      )
                                                          }`
                                                        : tr('Unavailable now', 'Сейчас недоступна')
                                                }
                                                withArrow
                                            >
                                                <UnstyledButton
                                                    aria-label={`${name} · ${district.label()}${
                                                        list.length
                                                            ? ''
                                                            : ` · ${tr('unavailable now', 'сейчас недоступна')}`
                                                    }`}
                                                    aria-pressed={picked}
                                                    disabled={!list.length}
                                                    onClick={() => toggle(list)}
                                                    w="100%"
                                                >
                                                    <Box
                                                        py={6}
                                                        style={{
                                                            borderRadius: 6,
                                                            textAlign: 'center',
                                                            background: picked
                                                                ? 'var(--mantine-color-cyan-9)'
                                                                : list.length
                                                                  ? 'rgb(255 255 255 / 5%)'
                                                                  : 'transparent',
                                                            border: picked
                                                                ? '1px solid var(--mantine-color-cyan-6)'
                                                                : '1px solid transparent'
                                                        }}
                                                    >
                                                        <Text
                                                            c={
                                                                picked
                                                                    ? 'white'
                                                                    : list.length
                                                                      ? 'gray.4'
                                                                      : 'dark.3'
                                                            }
                                                            fw={600}
                                                            fz={12}
                                                        >
                                                            {mark}
                                                        </Text>
                                                    </Box>
                                                </UnstyledButton>
                                            </Tooltip>
                                        </Table.Td>
                                    )
                                })}
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            </ScrollArea>
            <Text c="dimmed" fz={12}>
                {tr(
                    '«WL» — whitelist on · «·» — without the whitelist · «—» — the point is unavailable now',
                    '«БС» — белый список включён · «·» — без белого списка · «—» — точка сейчас недоступна'
                )}
            </Text>
            <Group gap="sm" justify="space-between">
                <Text c="white" fz="sm">
                    {selected.size
                        ? pointsCount(selected.size)
                        : tr('No points chosen', 'Точки не выбраны')}
                </Text>
                <Group gap="sm">
                    <Button color="gray" onClick={onClose} variant="subtle">
                        {tr('Cancel', 'Отмена')}
                    </Button>
                    <Button
                        color="cyan"
                        disabled={!selected.size}
                        onClick={() => onDone([...selected])}
                        variant="soft"
                    >
                        {tr('Done', 'Готово')}
                    </Button>
                </Group>
            </Group>
        </Stack>
    )
}

export function BsUnitsModal({
    onClose,
    onDone,
    opened,
    units,
    value
}: {
    onClose: () => void
    onDone: (keys: string[]) => void
    opened: boolean
    units: TBsUnit[]
    value: string[]
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={900}
            title={
                <Text c="white" fw={700}>
                    {tr('Check points', 'Точки проверки')}
                </Text>
            }
        >
            {opened && (
                <Body
                    onClose={onClose}
                    onDone={(keys) => {
                        onDone(keys)
                        onClose()
                    }}
                    units={units}
                    value={value}
                />
            )}
        </Modal>
    )
}
