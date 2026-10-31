import { Group, Pagination, Select, Text } from '@mantine/core'

import { wt } from '@shared/i18n/wave-translate'

/**
 * Wave: листание по страницам — как внизу таблиц Ремны: «Строк на странице», «1–25 из 300», номера страниц.
 * Для списков, которые не таблица (лента событий).
 */
export function WavePagination({
    onPage,
    onSize,
    page,
    size,
    sizes = [10, 25, 50, 100],
    total
}: {
    onPage: (page: number) => void
    onSize: (size: number) => void
    page: number
    size: number
    sizes?: number[]
    total: number
}) {
    const pages = Math.max(1, Math.ceil(total / size))
    const from = total ? (page - 1) * size + 1 : 0
    const to = Math.min(total, page * size)
    return (
        <Group gap="md" justify="space-between" py="xs" wrap="wrap">
            <Group gap="xs" wrap="nowrap">
                <Text c="dimmed" size="sm">
                    {wt('Rows per page')}
                </Text>
                <Select
                    allowDeselect={false}
                    aria-label={wt('Rows per page')}
                    data={sizes.map((value) => ({ value: String(value), label: String(value) }))}
                    onChange={(value) => value && onSize(Number(value))}
                    size="xs"
                    value={String(size)}
                    w={80}
                />
            </Group>
            <Group gap="md" wrap="nowrap">
                <Text c="dimmed" size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {from}–{to} {wt('of')} {total}
                </Text>
                <Pagination
                    boundaries={1}
                    onChange={onPage}
                    siblings={1}
                    size="sm"
                    total={pages}
                    value={Math.min(page, pages)}
                    withEdges
                />
            </Group>
        </Group>
    )
}
