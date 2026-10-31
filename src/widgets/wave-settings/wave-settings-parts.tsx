import { Alert, Box, Button, Collapse, Group, NumberInput, Stack, Text } from '@mantine/core'
import {
    createContext,
    CSSProperties,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react'
import { TbInfoCircle } from 'react-icons/tb'

import { wt } from '@shared/i18n/wave-translate'

import { useApplyWaveEnv } from './wave-apply'
import classes from './wave-settings.module.css'

/**
 * Строка настройки: слева — что это и зачем, справа — переключатель или поле.
 * children — то, что раскрывается под строкой (например, поля при включённом переключателе).
 */
export function WaveRow({
    children,
    control,
    description,
    expanded = true,
    title
}: {
    children?: ReactNode
    control?: ReactNode
    description?: ReactNode
    expanded?: boolean
    title: ReactNode
}) {
    return (
        <Box className={classes.row}>
            <Group gap="lg" justify="space-between" wrap="nowrap">
                <Stack gap={2} miw={0}>
                    <Text fw={500} size="sm">
                        {title}
                    </Text>
                    {description && (
                        <Text c="dimmed" size="xs">
                            {description}
                        </Text>
                    )}
                </Stack>
                {control && <Box className={classes.rowControl}>{control}</Box>}
            </Group>
            {children && (
                <Collapse expanded={expanded}>
                    <Box className={classes.rowBody}>{children}</Box>
                </Collapse>
            )}
        </Box>
    )
}

/** Небольшой заголовок группы строк внутри карточки. */
export function WaveGroupTitle({ children }: { children: ReactNode }) {
    return (
        <Text c="dimmed" className={classes.groupTitle} fw={600} size="xs" tt="uppercase">
            {children}
        </Text>
    )
}

/** Колонки внутри широкой карточки: на узком экране встают друг под другом. */
export function WaveColumns({ children, cols }: { children: ReactNode; cols: 2 | 3 }) {
    return (
        <div className={classes.columns} style={{ '--wave-cols': cols } as CSSProperties}>
            {children}
        </div>
    )
}

export function WaveColumn({ children, title }: { children: ReactNode; title?: ReactNode }) {
    return (
        <div className={classes.column}>
            {title && <WaveGroupTitle>{title}</WaveGroupTitle>}
            {children}
        </div>
    )
}

/** Одна спокойная подсказка на вкладку вместо значков «из .env» у каждого поля. */
export function WaveEnvNote() {
    return (
        <Alert color="gray" icon={<TbInfoCircle size={18} />} radius="md" variant="light">
            {wt(
                'Values are taken from the .env file for now. After you save here, the panel uses the values from this page.'
            )}
        </Alert>
    )
}

/**
 * Строка проверки: слева название и пояснение, справа — значение (число с диапазоном и единицей)
 * и переключатель. Колонки одинаковой ширины во всех строках, поэтому правые края совпадают.
 */
export function WaveCheckRow({
    description,
    title,
    toggle,
    value
}: {
    description?: ReactNode
    title: ReactNode
    toggle?: ReactNode
    value?: ReactNode
}) {
    return (
        <div className={classes.checkRow}>
            <Stack gap={2} miw={0}>
                <Text fw={500} size="sm" truncate="end">
                    {title}
                </Text>
                {description && (
                    // Пояснение — в одну строку, чтобы все строки были одной высоты; целиком — при наведении.
                    <Text
                        c="dimmed"
                        size="xs"
                        title={typeof description === 'string' ? description : undefined}
                        truncate="end"
                    >
                        {description}
                    </Text>
                )}
            </Stack>
            <div className={classes.checkValue}>{value}</div>
            <div className={classes.checkToggle}>{toggle}</div>
        </div>
    )
}

/** Число в строке проверки: слева допустимый диапазон, в поле — единица измерения. */
export function WaveNumberField({
    decimal,
    disabled,
    label,
    max,
    min,
    onChange,
    step,
    unit,
    value
}: {
    decimal?: boolean
    disabled?: boolean
    label: string
    max: number
    min: number
    onChange: (value: number) => void
    step?: number
    unit: string
    value: number
}) {
    const range = (n: number) => n.toLocaleString('ru-RU')
    return (
        <>
            <Text c="dimmed" className={classes.checkRange} size="xs">
                {range(min)}–{range(max)}
            </Text>
            <NumberInput
                allowDecimal={!!decimal}
                aria-label={label}
                clampBehavior="blur"
                decimalScale={decimal ? 1 : 0}
                decimalSeparator=","
                disabled={disabled}
                hideControls
                max={max}
                min={min}
                onChange={(next) => onChange(Number(next) || 0)}
                rightSection={
                    <Text c="dimmed" pl={6} size="xs" ta="left" w="100%">
                        {unit}
                    </Text>
                }
                // Единица — в своей постоянной части поля, число не наезжает на неё и не слипается с ней.
                rightSectionWidth={70}
                step={step ?? 1}
                styles={{ input: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } }}
                value={value}
                w={140}
            />
        </>
    )
}

/** Одна полоса «Сохранить» на раздел: видна, пока есть несохранённые изменения. */
export function WaveSaveBar({
    dirty,
    note,
    onReset,
    onSave,
    pending
}: {
    dirty: boolean
    note?: ReactNode
    onReset: () => void
    onSave: () => void
    pending: boolean
}) {
    if (!dirty) return null
    return (
        <div className={classes.saveBar}>
            <Group gap={8} style={{ flex: 1, minWidth: 0 }} wrap="nowrap">
                <TbInfoCircle color="var(--mantine-color-yellow-5)" size={16} />
                <Text c="dimmed" size="sm">
                    {wt('There are unsaved changes')}
                    {note && <> · {note}</>}
                </Text>
            </Group>
            <Button
                className={classes.saveBarButton}
                color="gray"
                disabled={pending}
                onClick={onReset}
                size="md"
                variant="light"
            >
                {wt('Cancel')}
            </Button>
            <Button
                className={classes.saveBarButton}
                color="teal"
                loading={pending}
                onClick={onSave}
                size="md"
                variant="soft"
            >
                {wt('Save')}
            </Button>
        </div>
    )
}

/** Строки карточки с общей шириной столбца значений (у полей с адресами и токенами он шире). */
export function WaveRows({
    children,
    valueWidth = 220
}: {
    children: ReactNode
    valueWidth?: number
}) {
    return <div style={{ '--wave-value-w': `${valueWidth}px` } as CSSProperties}>{children}</div>
}

/** Поле, растянутое на весь столбец значений. */
export function WaveFill({ children }: { children: ReactNode }) {
    return <div className={classes.fill}>{children}</div>
}

/**
 * Раздел настроек из .env: карточки сообщают, что в них изменено, а сохраняет раздел — одной полосой
 * и одним перезапуском панели. collect() вернёт null, если в карточке ошибка (она сама её покажет).
 */
interface IWaveEnvPart {
    collect: () => null | Record<string, string>
    dirty: boolean
    reset: () => void
}

const WaveEnvSectionContext = createContext<null | {
    remove: (id: string) => void
    report: (id: string, part: IWaveEnvPart) => void
}>(null)

export function WaveEnvSection({ children }: { children: ReactNode }) {
    const parts = useRef(new Map<string, IWaveEnvPart>())
    const [dirtyIds, setDirtyIds] = useState<string[]>([])
    const { apply, busy } = useApplyWaveEnv()

    const report = useCallback((id: string, part: IWaveEnvPart) => {
        parts.current.set(id, part)
        setDirtyIds((prev) => {
            const has = prev.includes(id)
            if (part.dirty === has) return prev
            return part.dirty ? [...prev, id] : prev.filter((item) => item !== id)
        })
    }, [])
    const remove = useCallback((id: string) => {
        parts.current.delete(id)
        setDirtyIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : prev))
    }, [])
    const value = useMemo(() => ({ report, remove }), [report, remove])

    const save = () => {
        const values: Record<string, string> = {}
        for (const id of dirtyIds) {
            const collected = parts.current.get(id)?.collect()
            if (!collected) return
            Object.assign(values, collected)
        }
        void apply(values)
    }

    return (
        <WaveEnvSectionContext.Provider value={value}>
            <Stack gap="md">
                {children}
                <WaveSaveBar
                    dirty={dirtyIds.length > 0}
                    note={wt('the panel restarts for a few seconds')}
                    onReset={() => {
                        for (const id of dirtyIds) parts.current.get(id)?.reset()
                    }}
                    onSave={save}
                    pending={busy}
                />
            </Stack>
        </WaveEnvSectionContext.Provider>
    )
}

/** Карточка внутри WaveEnvSection: сообщает разделу о своих изменениях на каждом показе. */
export function useWaveEnvPart(id: string, part: IWaveEnvPart) {
    const section = useContext(WaveEnvSectionContext)
    useEffect(() => {
        section?.report(id, part)
    })
    useEffect(() => () => section?.remove(id), [section, id])
}

/**
 * Сетка карточек раздела настроек: на широком экране две колонки, на узком — одна. split — сколько карточек
 * в левой колонке (по умолчанию половина): раскладка задаётся явно, чтобы колонки были примерно одной длины.
 * Одна карточка — во всю ширину.
 */
export function WaveSettingsGrid({ children, split }: { children: ReactNode[]; split?: number }) {
    const cards = children.flat().filter(Boolean)
    if (cards.length < 2) return <>{cards}</>
    const at = split ?? Math.ceil(cards.length / 2)
    return (
        <div className={classes.settingsGrid}>
            <div className={classes.settingsColumn}>{cards.slice(0, at)}</div>
            <div className={classes.settingsColumn}>{cards.slice(at)}</div>
        </div>
    )
}
