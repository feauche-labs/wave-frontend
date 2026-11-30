import { Badge, Group, Stack, Text, Tooltip } from '@mantine/core'
import { GetTorrentBlockerReportsCommand } from '@remnawave/backend-contract'

import { wt } from '@shared/i18n/wave-translate'
import { CopyableFieldShared } from '@shared/ui/copyable-field/copyable-field'

/**
 * Wave: «Устройство» в отчётах Torrent Blocker (как в RemnaDrop). Сервер сравнивает IP отчёта с IP
 * HWID-устройств и запросов подписки за ±24 часа и называет устройство, только если совпало ровно одно.
 */

type TReport = GetTorrentBlockerReportsCommand.Response['response']['records'][number]['report']
type TWaveDevice = NonNullable<TReport['waveDevice']>
type TDevice = TWaveDevice['knownDevices'][number]

const deviceName = (device: TDevice) =>
    [device.platform, device.model].filter(Boolean).join(' · ') || wt('Model not reported')

const hwidShort = (hwid: string) => (hwid.length > 18 ? `${hwid.slice(0, 8)}…${hwid.slice(-6)}` : hwid)

const probableHint = (device: TWaveDevice) =>
    wt(
        'Only this device took the subscription from the same IP within {hours} hours of the event. It is likely, not certain: several devices can share one IP'
    ).replace('{hours}', String(device.windowHours))

/** Ячейка таблицы отчётов. */
export function WaveTorrentDeviceCell({ report }: { report: TReport }) {
    const info = report.waveDevice
    if (!info) return <Text c="dimmed">–</Text>

    if (info.device) {
        return (
            <Tooltip label={probableHint(info)} maw={320} multiline withArrow>
                <Stack align="center" gap={0}>
                    <Text fw={500} size="sm">
                        {deviceName(info.device)}
                    </Text>
                    <Text c="dimmed" ff="monospace" size="xs">
                        HWID {hwidShort(info.device.hwid)}
                    </Text>
                    <Text c="yellow" size="xs">
                        {wt('Probable, by IP')}
                    </Text>
                </Stack>
            </Tooltip>
        )
    }

    if (info.subscriptionClient) {
        return (
            <Stack align="center" gap={0} maw={300}>
                <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
                    {info.subscriptionClient}
                </Text>
                <Text c="yellow" size="xs">
                    {wt('App from the same IP, device not identified')}
                </Text>
            </Stack>
        )
    }

    return (
        <Text c="dimmed" size="sm">
            {info.candidates > 1
                ? wt('Several devices with this IP')
                : info.knownDeviceCount
                  ? wt('Not identified')
                  : wt('No HWID devices')}
        </Text>
    )
}

/** Блок в карточке отчёта (окно «Отчёты Torrent Blocker» пользователя). */
export function WaveTorrentDeviceDetails({ report }: { report: TReport }) {
    const info = report.waveDevice
    if (!info) return null

    if (info.device) {
        return (
            <Stack gap="xs">
                <Group gap="xs">
                    <Text fw={500} size="sm">
                        {wt('Device')}
                    </Text>
                    <Tooltip label={probableHint(info)} maw={320} multiline withArrow>
                        <Badge color="yellow" size="sm" variant="light">
                            {wt('Probable, by IP')}
                        </Badge>
                    </Tooltip>
                </Group>
                <CopyableFieldShared label="HWID" size="sm" value={info.device.hwid} />
                <CopyableFieldShared
                    label={wt('Platform and model')}
                    size="sm"
                    value={deviceName(info.device)}
                />
                <CopyableFieldShared
                    label="User-Agent"
                    size="sm"
                    value={info.device.userAgent ?? '–'}
                />
            </Stack>
        )
    }

    return (
        <Stack gap={4}>
            <Text fw={500} size="sm">
                {wt('Device')}: <Text component="span">{wt('not identified')}</Text>
            </Text>
            {info.candidates > 1 && (
                <Text c="dimmed" size="xs">
                    {wt(
                        'Several devices of this user took the subscription from this IP — it is not clear which one'
                    )}
                </Text>
            )}
            {info.subscriptionClient && (
                <Text size="xs">
                    {wt('App that took the subscription from the same IP')}:{' '}
                    {info.subscriptionClient}
                </Text>
            )}
            {info.knownDeviceCount > 0 ? (
                <>
                    <Text c="dimmed" size="xs">
                        {wt('Devices of the user')}: {info.knownDeviceCount}.{' '}
                        {wt('The link to this connection is not confirmed')}
                    </Text>
                    {info.knownDevices.map((device) => (
                        <Text c="dimmed" ff="monospace" key={device.hwid} size="xs">
                            {deviceName(device)} · HWID {hwidShort(device.hwid)}
                        </Text>
                    ))}
                </>
            ) : (
                <Text c="dimmed" size="xs">
                    {wt(
                        'The user has no HWID devices. Matching needs the HWID device limit turned on and an app that sends HWID'
                    )}
                </Text>
            )}
        </Stack>
    )
}
