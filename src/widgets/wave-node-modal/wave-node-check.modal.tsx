import {
    Anchor,
    Button,
    Card,
    Divider,
    Group,
    Loader,
    Modal,
    SimpleGrid,
    Stack,
    Text,
    UnstyledButton
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TbExternalLink, TbRadar, TbRefresh } from 'react-icons/tb'

import {
    TWaveNodeCheck,
    useGetWaveNodeChecks,
    waveNodeReserve
} from '@shared/api/hooks/wave/wave-node-reserve.hooks'
import { useIsMobile } from '@shared/hooks'

import {
    PointRow,
    sourceLabel,
    VerdictBadge,
    VerdictBanner,
    whenText
} from './wave-node-check.parts'

/**
 * Wave: окно проверки адреса ноды (вариант В1 «Итог и точки»): итог крупно и что делать, точки России и других
 * стран двумя столбцами, «Проверить снова», ниже — история проверок (выбранная показывается сверху).
 * Открывается из паспорта ноды («Проверить › Check-Host» — сразу с новой проверкой; «Последние проверки» — итог)
 * и со страницы события («История»).
 */

const HISTORY_STEP = 10

const counts = (check: TWaveNodeCheck) => {
    const main = check.ports[0]
    return main && main.ruTotal + main.foreignTotal > 0
        ? `${tr('Russia', 'Россия')} ${main.ruOk}/${main.ruTotal} · ${tr('abroad', 'другие')} ${main.foreignOk}/${main.foreignTotal}`
        : ''
}

export function SshLine({ check }: { check: TWaveNodeCheck }) {
    const ssh = check.ports[1]
    if (!ssh) return null
    const alive = ssh.verdict !== 'port_unreachable' && ssh.verdict !== 'unknown'
    return (
        <Text c={alive ? 'teal.4' : 'red.4'} fz={13}>
            SSH (22):{' '}
            {alive
                ? tr(
                      'responds — the server is alive, the connection port is closed',
                      'отвечает — сервер жив, закрыт порт подключения'
                  )
                : tr('does not respond either', 'тоже не отвечает')}
        </Text>
    )
}

/** Итог проверки таблицами: плашка итога, точки России и других стран столбцами, SSH. */
export function CheckDetails({ check }: { check: TWaveNodeCheck }) {
    const main = check.ports[0]
    const ru = main?.points.filter((point) => point.country === 'ru') ?? []
    const abroad = main?.points.filter((point) => point.country !== 'ru') ?? []
    return (
        <Stack gap="md">
            <VerdictBanner check={check} />
            {ru.length + abroad.length > 0 && (
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                    <Card p="sm">
                        <Group justify="space-between" mb={4}>
                            <Text c="white" fw={600} fz={14}>
                                {tr('Russia', 'Россия')}
                            </Text>
                            <Text c="dimmed" fz={12.5}>
                                {main?.ruOk ?? 0} {tr('of', 'из')} {main?.ruTotal ?? 0}
                            </Text>
                        </Group>
                        {ru.map((point, index) => (
                            <PointRow key={index} point={point} />
                        ))}
                    </Card>
                    <Card p="sm">
                        <Group justify="space-between" mb={4}>
                            <Text c="white" fw={600} fz={14}>
                                {tr('Other countries', 'Другие страны')}
                            </Text>
                            <Text c="dimmed" fz={12.5}>
                                {main?.foreignOk ?? 0} {tr('of', 'из')} {main?.foreignTotal ?? 0}
                            </Text>
                        </Group>
                        {abroad.map((point, index) => (
                            <PointRow key={index} point={point} />
                        ))}
                    </Card>
                </SimpleGrid>
            )}
            <SshLine check={check} />
        </Stack>
    )
}

export function WaveNodeCheckModal({
    autoRun,
    nodeName,
    nodeUuid,
    onClose,
    opened
}: {
    /** Сразу запустить новую проверку («Проверить › Check-Host»). */
    autoRun?: boolean
    nodeName: string
    nodeUuid: string
    onClose: () => void
    opened: boolean
}) {
    const isMobile = useIsMobile()
    const { data: history, isLoading } = useGetWaveNodeChecks(nodeUuid, opened)
    const [running, setRunning] = useState(false)
    const [selected, setSelected] = useState<null | string>(null)
    const [shown, setShown] = useState(HISTORY_STEP)
    const started = useRef(false)

    const run = useCallback(async () => {
        setRunning(true)
        try {
            const check = await waveNodeReserve.checkNow(nodeUuid)
            setSelected(check?.uuid ?? null)
        } catch {
            notifications.show({
                color: 'red',
                title: nodeName,
                message: tr('Check-Host did not answer', 'Check-Host не ответил')
            })
        } finally {
            setRunning(false)
        }
    }, [nodeName, nodeUuid])

    // «Проверить › Check-Host» — новая проверка сразу при открытии, один раз на открытие.
    useEffect(() => {
        if (!opened || !autoRun || started.current) return
        started.current = true
        void run()
    }, [autoRun, opened, run])

    const close = () => {
        started.current = false
        setSelected(null)
        setShown(HISTORY_STEP)
        onClose()
    }

    const check = history?.find((item) => item.uuid === selected) ?? history?.[0] ?? null
    const link = check?.ports[0]?.link

    return (
        <Modal
            fullScreen={isMobile}
            onClose={close}
            opened={opened}
            size={760}
            title={
                <Text c="white" fw={700}>
                    {nodeName} · Check-Host
                </Text>
            }
        >
            <Stack gap="md">
                {running && (
                    <Card p="sm">
                        <Group gap="sm" wrap="nowrap">
                            <Loader color="cyan" size="sm" />
                            <Text c="gray.3" fz={13.5}>
                                {tr(
                                    'Checking the address via Check-Host from Russia and other countries — up to half a minute…',
                                    'Проверяю адрес через Check-Host из России и других стран — до полуминуты…'
                                )}
                            </Text>
                        </Group>
                    </Card>
                )}

                {!check && !running && !isLoading && (
                    <Stack align="flex-start" gap="sm">
                        <Text c="dimmed" fz={13.5}>
                            {tr(
                                'There were no checks yet. Check-Host opens the connection port of the node from Russia and other countries.',
                                'Проверок ещё не было. Check-Host откроет порт подключения ноды из России и других стран.'
                            )}
                        </Text>
                        <Button
                            color="cyan"
                            leftSection={<TbRadar size={16} />}
                            onClick={() => void run()}
                            variant="soft"
                        >
                            {tr('Check now', 'Проверить сейчас')}
                        </Button>
                    </Stack>
                )}

                {check && <CheckDetails check={check} />}

                {check && (
                    <Group gap="sm" justify="space-between">
                        {link ? (
                            <Anchor fz={13} href={link} rel="noreferrer" target="_blank">
                                <Group gap={4} wrap="nowrap">
                                    {tr('Check-Host report', 'Отчёт Check-Host')}
                                    <TbExternalLink size={14} />
                                </Group>
                            </Anchor>
                        ) : (
                            <span />
                        )}
                        <Button
                            color="cyan"
                            leftSection={<TbRefresh size={16} />}
                            loading={running}
                            onClick={() => void run()}
                            variant="soft"
                        >
                            {tr('Check again', 'Проверить снова')}
                        </Button>
                    </Group>
                )}

                {history && history.length > 1 && (
                    <>
                        <Divider label={tr('History', 'История')} labelPosition="left" />
                        <Stack gap={2}>
                            {history.slice(0, shown).map((item) => {
                                const detail = `${item.address !== history[0]?.address ? `${item.address} · ` : ''}${counts(item)}`
                                const when = (
                                    <Text c="dimmed" fz={12.5} miw={isMobile ? undefined : 112}>
                                        {whenText(item.at)}
                                    </Text>
                                )
                                const source = (
                                    <Text c="dimmed" fz={12} style={{ flexShrink: 0 }}>
                                        {sourceLabel(item.source)}
                                    </Text>
                                )
                                const verdict = (
                                    <Group gap="sm" miw={0} wrap="nowrap">
                                        <VerdictBadge check={item} />
                                        <Text c="gray.4" fz={12.5} truncate="end">
                                            {detail}
                                        </Text>
                                    </Group>
                                )
                                return (
                                    <UnstyledButton
                                        key={item.uuid}
                                        onClick={() => setSelected(item.uuid)}
                                        px={8}
                                        py={6}
                                        style={{
                                            borderRadius: 'var(--mantine-radius-sm)',
                                            background:
                                                item.uuid === check?.uuid
                                                    ? 'rgb(255 255 255 / 5%)'
                                                    : undefined
                                        }}
                                    >
                                        {/* На телефоне — в две строки: когда и откуда, ниже итог */}
                                        {isMobile ? (
                                            <Stack gap={4}>
                                                <Group justify="space-between" wrap="nowrap">
                                                    {when}
                                                    {source}
                                                </Group>
                                                {verdict}
                                            </Stack>
                                        ) : (
                                            <Group gap="sm" justify="space-between" wrap="nowrap">
                                                <Group gap="sm" miw={0} wrap="nowrap">
                                                    {when}
                                                    {verdict}
                                                </Group>
                                                {source}
                                            </Group>
                                        )}
                                    </UnstyledButton>
                                )
                            })}
                        </Stack>
                        {history.length > shown && (
                            <Button
                                color="gray"
                                onClick={() => setShown((value) => value + HISTORY_STEP)}
                                size="xs"
                                variant="subtle"
                            >
                                {tr('Show more', 'Показать ещё')}
                            </Button>
                        )}
                    </>
                )}
            </Stack>
        </Modal>
    )
}
