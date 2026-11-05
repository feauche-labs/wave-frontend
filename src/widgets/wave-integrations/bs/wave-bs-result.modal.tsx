import { Alert, Button, Group, Loader, Modal, ScrollArea, Stack, Table, Text } from '@mantine/core'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { when } from '@widgets/wave-home/wave-home-parts'
import { TbAlertTriangle, TbRefresh, TbReload } from 'react-icons/tb'

import { TBsRow, TBsRun } from '@shared/api/hooks/wave/wave-bs.hooks'
import { useIsMobile } from '@shared/hooks'

import { BsRunBadge } from './wave-bs-parts'
import { credits, pointsCount, rowOpen, runVerdict } from './wave-bs.texts'

/**
 * Wave: окно итога проверки BS Checker — вывод про белый список сверху (видят ли ноду мобильные клиенты), затем
 * таблица точек: оператор, округ, белый список, TCP, ICMP, SNI. Итог неизвестен — «Получить результат» тем же
 * ключом (второго списания не будет); готовая — «Проверить снова» с той же целью и точками.
 */

const tcpText = (row: TBsRow) =>
    row.tcp === true
        ? `${row.tcpIsTls ? tr('TLS open', 'TLS открыт') : tr('open', 'открыт')}${row.latency !== null ? ` · ${row.latency} ${tr('ms', 'мс')}` : ''}`
        : row.tcp === false
          ? tr('no answer', 'нет ответа')
          : '—'

function Summary({ run }: { run: TBsRun }) {
    const verdict = runVerdict(run)
    const wl = run.rows.filter((row) => row.dpi === 'on')
    const closed = [
        ...new Set(wl.filter((row) => rowOpen(row) === false).map((row) => row.operator))
    ]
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
                              `У ${closed.join(', ')} с включённым белым списком адрес не открывается — для мобильных клиентов этих операторов нода сейчас недоступна.`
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
                          ` По ${pointsCount(unknown)} нет данных — это не недоступность.`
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
    const pending = run.status === 'running' || run.status === 'uncertain'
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

            {run.status === 'running' && (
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
            {run.error && (
                <Alert
                    color={run.status === 'uncertain' ? 'yellow' : 'red'}
                    icon={<TbAlertTriangle size={16} />}
                    variant="light"
                >
                    {run.error}
                </Alert>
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
                    {run.skippedCount > 0 && (
                        <Text c="dimmed" fz={12.5}>
                            {tr(
                                `The service skipped ${run.skippedCount} points — they became unavailable before the start; nothing was charged for them.`,
                                `${pointsCount(run.skippedCount)} сервис пропустил — они стали недоступны перед запуском; за них не списано.`
                            )}
                        </Text>
                    )}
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
                                            {(row.error || row.dnsFail) && (
                                                <Text c="dimmed" fz={11.5}>
                                                    {row.dnsFail
                                                        ? tr(
                                                              'The point could not resolve the domain — no measurements.',
                                                              'Точка не смогла разрешить домен — замеров нет.'
                                                          )
                                                        : row.error}
                                                </Text>
                                            )}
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
                                            <Text
                                                c={
                                                    row.tcp === true
                                                        ? 'teal.4'
                                                        : row.tcp === false
                                                          ? 'red.4'
                                                          : 'dimmed'
                                                }
                                                fz="sm"
                                            >
                                                {tcpText(row)}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <Text
                                                c={
                                                    row.icmp === true
                                                        ? 'teal.4'
                                                        : row.icmp === false
                                                          ? 'red.4'
                                                          : 'dimmed'
                                                }
                                                fz="sm"
                                            >
                                                {row.icmp === true
                                                    ? tr('answers', 'отвечает')
                                                    : row.icmp === false
                                                      ? tr('no answer', 'нет ответа')
                                                      : '—'}
                                            </Text>
                                        </Table.Td>
                                        {hasSni && (
                                            <Table.Td>
                                                <Text
                                                    c={
                                                        row.sni === true
                                                            ? 'teal.4'
                                                            : row.sni === false
                                                              ? 'red.4'
                                                              : 'dimmed'
                                                    }
                                                    fz="sm"
                                                >
                                                    {row.sni === true
                                                        ? tr('passes', 'проходит')
                                                        : row.sni === false
                                                          ? tr('does not pass', 'не проходит')
                                                          : '—'}
                                                </Text>
                                            </Table.Td>
                                        )}
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </ScrollArea>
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
                {pending && onRetry ? (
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
                ) : onRepeat && !pending ? (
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
    loading,
    onClose,
    onRepeat,
    onRetry,
    opened,
    retrying,
    run
}: {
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
            ) : (
                <Group justify="center" py="xl">
                    {loading !== false && <Loader color="cyan" size="sm" />}
                </Group>
            )}
        </Modal>
    )
}
