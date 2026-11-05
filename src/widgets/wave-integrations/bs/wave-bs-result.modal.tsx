import {
    Alert,
    Box,
    Button,
    Group,
    Loader,
    Modal,
    ScrollArea,
    Stack,
    Table,
    Text
} from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { useState } from 'react'
import { TbAlertTriangle, TbRefresh, TbReload } from 'react-icons/tb'

import { TBsRow, TBsRun } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsRunBadge } from './wave-bs-parts'
import { credits, formOf, pointsCount, probeErrorText, rowOpen, runVerdict } from './wave-bs.texts'

/**
 * Wave: окно итога проверки BS Checker — вывод про белый список сверху (видят ли ноду мобильные клиенты), затем
 * таблица точек: оператор, округ, белый список, TCP, ICMP, SNI. Итог неизвестен — «Получить результат» тем же
 * ключом (второго списания не будет); готовая — «Проверить снова» с той же целью и точками.
 */

/** Повтор «Получить результат» — только первые 20 часов: сервис помнит ответ на ключ повтора сутки. */
const REPEAT_MS = 20 * 3_600_000

/** Значения в таблице — одной строкой: «44 мс» не должно уезжать на вторую строку. */
const NOWRAP = { whiteSpace: 'nowrap' } as const

const tone = (value: boolean | null) =>
    value === true ? 'teal.4' : value === false ? 'red.4' : 'dimmed'

const tcpText = (row: TBsRow) =>
    row.tcp === true
        ? `${row.tcpIsTls ? tr('TLS open', 'TLS открыт') : tr('open', 'открыт')}${row.latency !== null ? ` · ${row.latency} ${tr('ms', 'мс')}` : ''}`
        : row.tcp === false
          ? tr('no answer', 'нет ответа')
          : '—'

const icmpText = (row: TBsRow) =>
    row.icmp === true
        ? tr('answers', 'отвечает')
        : row.icmp === false
          ? tr('no answer', 'нет ответа')
          : '—'

const sniText = (row: TBsRow) =>
    row.sni === true
        ? tr('passes', 'проходит')
        : row.sni === false
          ? tr('does not pass', 'не проходит')
          : '—'

/** Пояснение под строкой точки: домен не разрешился или ошибка точки по-русски (исходник — в подсказке). */
function RowNote({ row }: { row: TBsRow }) {
    if (!row.error && !row.dnsFail) return null
    return (
        <Text
            c="dimmed"
            fz={11.5}
            maw={200}
            title={row.dnsFail ? undefined : (row.error ?? undefined)}
        >
            {row.dnsFail
                ? tr(
                      'The point could not resolve the domain — no measurements.',
                      'Точка не смогла разрешить домен — замеров нет.'
                  )
                : probeErrorText(row.error ?? '')}
        </Text>
    )
}

/** Телефон: таблица не помещается — точка строкой «оператор · округ», под ней TCP, ICMP и SNI. */
function PhoneRows({ hasSni, rows }: { hasSni: boolean; rows: TBsRow[] }) {
    return (
        <Stack gap={0}>
            {rows.map((row) => (
                <Box
                    key={row.unit}
                    py={8}
                    style={{ borderBottom: '1px solid var(--mantine-color-dark-5)' }}
                >
                    <Group gap="xs" justify="space-between" wrap="nowrap">
                        <Text c="white" fz="sm" miw={0} truncate="end">
                            {row.operator} · {row.region}
                        </Text>
                        <Text
                            c={row.dpi === 'on' ? 'cyan.4' : 'dimmed'}
                            fz={12.5}
                            style={{ flexShrink: 0 }}
                        >
                            {row.dpi === 'on' ? tr('WL', 'БС') : tr('no WL', 'без БС')}
                        </Text>
                    </Group>
                    <Text fz={12.5}>
                        <Text c={tone(row.tcp)} component="span" inherit>
                            TCP: {tcpText(row)}
                        </Text>
                        {' · '}
                        <Text c={tone(row.icmp)} component="span" inherit>
                            ICMP: {icmpText(row)}
                        </Text>
                        {hasSni && (
                            <>
                                {' · '}
                                <Text c={tone(row.sni)} component="span" inherit>
                                    SNI: {sniText(row)}
                                </Text>
                            </>
                        )}
                    </Text>
                    <RowNote row={row} />
                </Box>
            ))}
        </Stack>
    )
}

function Summary({ run }: { run: TBsRun }) {
    const verdict = runVerdict(run)
    const wl = run.rows.filter((row) => row.dpi === 'on')
    const closed = [
        ...new Set(wl.filter((row) => rowOpen(row) === false).map((row) => row.operator))
    ]
    const operators = `${formOf(closed.length, ['оператора', 'операторов', 'операторов'])} ${closed.join(', ')}`
    const unknown = run.rows.filter((row) => rowOpen(row) === null).length
    const plain = run.rows.filter((row) => row.dpi !== 'on')
    const plainOpen = plain.filter((row) => rowOpen(row) === true).length
    const plainKnown = plain.filter((row) => rowOpen(row) !== null).length
    const color =
        verdict.color === 'teal'
            ? 'teal.4'
            : verdict.color === 'red'
              ? 'red.4'
              : verdict.color === 'yellow'
                ? 'yellow.4'
                : 'gray.3'
    return (
        <Stack gap={4}>
            <Text c={color} fw={600}>
                {verdict.whitelist
                    ? tr(
                          `The whitelist lets the node through at ${verdict.open} of ${verdict.known} points`,
                          `Белый список пропускает ноду в ${verdict.open} из ${verdict.known} точек`
                      )
                    : verdict.known
                      ? tr(
                            `Opens at ${verdict.open} of ${verdict.known} points`,
                            `Открывается в ${verdict.open} из ${verdict.known} точек`
                        )
                      : tr(
                            'The service returned no point results — reachability is not confirmed.',
                            'Сервис не вернул результаты точек — доступность не подтверждена.'
                        )}
            </Text>
            <Text c="gray.3" fz="sm">
                {verdict.whitelist
                    ? closed.length
                        ? tr(
                              `At ${closed.join(', ')} with the whitelist on, the address does not open — for mobile clients of these operators the node is unavailable now.`,
                              `У ${operators} с включённым белым списком адрес не открывается — для мобильных клиентов ${closed.length === 1 ? 'этого оператора' : 'этих операторов'} нода сейчас недоступна.`
                          )
                        : tr(
                              'The node passes the whitelists of all checked operators.',
                              'Нода проходит белые списки всех проверенных операторов.'
                          )
                    : verdict.known
                      ? tr(
                            'Points without a whitelist were checked — this is reachability in an ordinary mobile network.',
                            'Проверяли точки без белого списка — это доступность в обычной мобильной сети.'
                        )
                      : ''}
                {verdict.whitelist && plainKnown
                    ? tr(
                          ` Without the whitelist: ${plainOpen} of ${plainKnown}.`,
                          ` Без белого списка: ${plainOpen} из ${plainKnown}.`
                      )
                    : ''}
                {unknown
                    ? tr(
                          ` No data for ${unknown} points — that is not unreachability.`,
                          ` По ${unknown} ${formOf(unknown, ['точке', 'точкам', 'точкам'])} нет данных — это не недоступность.`
                      )
                    : ''}
            </Text>
        </Stack>
    )
}

function Body({
    onClose,
    onRepeat,
    onRetry,
    retrying,
    run
}: {
    onClose: () => void
    onRepeat?: (run: TBsRun) => void
    onRetry?: (run: TBsRun) => void
    retrying?: boolean
    run: TBsRun
}) {
    const hasSni = !!run.sniHost || run.rows.some((row) => row.sni !== null)
    const sniMissing = !!run.sniHost && run.rows.every((row) => row.sni === null)
    const isMobile = useIsMobile()
    const pending = run.status === 'running' || run.status === 'uncertain'
    // Сервис помнит ответ сутки: позже «Получить результат» стал бы новой платной проверкой — не предлагаем.
    const [now] = useState(() => Date.now())
    const tooOld = pending && now - Date.parse(run.createdAt) > REPEAT_MS
    const skipped = run.skippedCount
    return (
        <Stack gap="md">
            <Group gap="xs" wrap="wrap">
                <BsRunBadge run={run} />
                <Text c="dimmed" fz={12.5}>
                    {[
                        when(Date.parse(run.createdAt)),
                        pointsCount(run.operators.length),
                        run.sniHost ? `SNI ${run.sniHost}` : null,
                        run.costCredits !== null
                            ? `${tr('charged', 'списано')} ${credits(run.costCredits)}`
                            : run.status === 'failed'
                              ? tr('not charged', 'не списано')
                              : `${tr('estimate', 'оценка')} ${credits(run.estimatedCredits)}`,
                        run.refundedCredits
                            ? `${tr('refund', 'возврат')} ${credits(run.refundedCredits)}`
                            : null
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </Text>
            </Group>

            {run.status === 'running' && !tooOld && (
                <Group gap="sm">
                    <Loader color="cyan" size="sm" />
                    <Text c="dimmed" fz="sm">
                        {tr(
                            'The check is running — usually a few seconds, up to a couple of minutes.',
                            'Проверка идёт — обычно несколько секунд, бывает до пары минут.'
                        )}
                    </Text>
                </Group>
            )}
            {tooOld ? (
                <Alert color="yellow" icon={<TbAlertTriangle size={16} />} variant="light">
                    {tr(
                        'BS Checker keeps the answer to a request for 24 hours — this result can no longer be received. Look at the balance and the history in the BS Checker cabinet; to check again, use «Check again».',
                        'BS Checker хранит ответ на запрос сутки — этот результат получить уже нельзя. Посмотрите баланс и историю в кабинете BS Checker; чтобы проверить снова — «Проверить снова».'
                    )}
                </Alert>
            ) : (
                run.error && (
                    <Alert
                        color={run.status === 'uncertain' ? 'yellow' : 'red'}
                        icon={<TbAlertTriangle size={16} />}
                        variant="light"
                    >
                        {run.error}
                    </Alert>
                )
            )}

            {run.status === 'done' && (
                <>
                    <Summary run={run} />
                    {sniMissing && (
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                'SNI was ordered, but the service did not send its result in a clear form — it is not shown. TCP and ICMP are checked.',
                                'Проверку SNI заказывали, но сервис не прислал её итог в понятном виде — в таблице он не показан. TCP и ICMP при этом проверены.'
                            )}
                        </Text>
                    )}
                    {skipped > 0 && (
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                `The service skipped ${skipped} points — they became unavailable before the start; nothing was charged for them.`,
                                `${skipped} ${formOf(skipped, ['точку', 'точки', 'точек'])} сервис пропустил — ${formOf(skipped, ['она стала недоступна', 'они стали недоступны', 'они стали недоступны'])} перед запуском; за ${formOf(skipped, ['неё', 'них', 'них'])} не списано.`
                            )}
                        </Text>
                    )}
                    {isMobile ? (
                        <PhoneRows hasSni={hasSni} rows={run.rows} />
                    ) : (
                        <ScrollArea type="auto">
                            <Table miw={560} verticalSpacing={6}>
                                <Table.Thead>
                                    <Table.Tr>
                                        <Table.Th>{tr('Operator', 'Оператор')}</Table.Th>
                                        <Table.Th>{tr('District', 'Округ')}</Table.Th>
                                        <Table.Th>{tr('Whitelist', 'Белый список')}</Table.Th>
                                        <Table.Th>TCP</Table.Th>
                                        <Table.Th>ICMP</Table.Th>
                                        {hasSni && <Table.Th>SNI</Table.Th>}
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {run.rows.map((row) => (
                                        <Table.Tr key={row.unit}>
                                            <Table.Td>
                                                <Text c="white" fz="sm">
                                                    {row.operator}
                                                </Text>
                                                <RowNote row={row} />
                                            </Table.Td>
                                            <Table.Td>
                                                <Text fz="sm">{row.region}</Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text
                                                    c={row.dpi === 'on' ? 'cyan.4' : 'dimmed'}
                                                    fz="sm"
                                                >
                                                    {row.dpi === 'on' ? tr('WL', 'БС') : '—'}
                                                </Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text c={tone(row.tcp)} fz="sm" style={NOWRAP}>
                                                    {tcpText(row)}
                                                </Text>
                                            </Table.Td>
                                            <Table.Td>
                                                <Text c={tone(row.icmp)} fz="sm" style={NOWRAP}>
                                                    {icmpText(row)}
                                                </Text>
                                            </Table.Td>
                                            {hasSni && (
                                                <Table.Td>
                                                    <Text c={tone(row.sni)} fz="sm" style={NOWRAP}>
                                                        {sniText(row)}
                                                    </Text>
                                                </Table.Td>
                                            )}
                                        </Table.Tr>
                                    ))}
                                </Table.Tbody>
                            </Table>
                        </ScrollArea>
                    )}
                    <Text c="dimmed" fz={12}>
                        {tr(
                            '«TLS open» — at these points TCP is checked with a TLS handshake: the DPI breaks the link after it.',
                            '«TLS открыт» — у этих точек TCP проверяется с рукопожатием TLS: ТСПУ рвёт связь после него.'
                        )}
                        {hasSni
                            ? tr(
                                  ' SNI — the same handshake with the chosen name.',
                                  ' SNI — то же рукопожатие с выбранным именем.'
                              )
                            : ''}
                    </Text>
                </>
            )}

            <Group gap="sm" justify="flex-end">
                <Button color="gray" onClick={onClose} variant="subtle">
                    {tr('Close', 'Закрыть')}
                </Button>
                {pending && onRetry && !tooOld ? (
                    <Button
                        color="cyan"
                        leftSection={<TbReload size={16} />}
                        loading={retrying}
                        onClick={() => onRetry(run)}
                        variant="soft"
                    >
                        {tr(
                            'Get the result of the same check',
                            'Получить результат той же проверки'
                        )}
                    </Button>
                ) : onRepeat && (!pending || tooOld) ? (
                    <Button
                        color="gray"
                        leftSection={<TbRefresh size={16} />}
                        onClick={() => onRepeat(run)}
                        variant="light"
                    >
                        {tr('Check again', 'Проверить снова')}
                    </Button>
                ) : null}
            </Group>
        </Stack>
    )
}

export function BsResultModal({
    error,
    loading,
    onClose,
    onRepeat,
    onRetry,
    opened,
    retrying,
    run
}: {
    /** Проверку по ссылке не удалось открыть — почему. */
    error?: null | string
    loading?: boolean
    onClose: () => void
    onRepeat?: (run: TBsRun) => void
    onRetry?: (run: TBsRun) => void
    opened: boolean
    retrying?: boolean
    run: null | TBsRun
}) {
    const isMobile = useIsMobile()
    return (
        <Modal
            fullScreen={isMobile}
            onClose={onClose}
            opened={opened}
            size={760}
            title={
                <Text c="white" fw={700}>
                    {run ? `${run.target}${run.node ? ` · ${run.node.name}` : ''}` : 'BS Checker'}
                </Text>
            }
        >
            {run ? (
                <Body
                    onClose={onClose}
                    onRepeat={onRepeat}
                    onRetry={onRetry}
                    retrying={retrying}
                    run={run}
                />
            ) : error ? (
                <Stack gap="md">
                    <Alert color="red" icon={<TbAlertTriangle size={16} />} variant="light">
                        {error}
                    </Alert>
                    <Group justify="flex-end">
                        <Button color="gray" onClick={onClose} variant="subtle">
                            {tr('Close', 'Закрыть')}
                        </Button>
                    </Group>
                </Stack>
            ) : (
                <Group justify="center" py="xl">
                    {loading !== false && <Loader color="cyan" size="sm" />}
                </Group>
            )}
        </Modal>
    )
}
