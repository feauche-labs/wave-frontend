import { Badge, Text, UnstyledButton } from '@mantine/core'
import { TbChevronRight } from 'react-icons/tb'
import { useNavigate } from 'react-router'

import { TWaveIncident } from '@shared/api/hooks/wave/wave-incidents.hooks'
import { ROUTES } from '@shared/constants'
import { CountryFlag } from '@shared/ui/get-country-flag'

import classes from './wave-events.module.css'
import {
    groupTitle,
    incidentDuration,
    incidentSummary,
    kindTitle,
    statusLabel,
    timeLabel
} from './wave-events.texts'

/** Цвет кромки: горит — красная/жёлтая, волна — фиолетовая, завершено — серая. */
const toneOf = (incident: TWaveIncident) => {
    if (incident.status === 'resolved') return 'done'
    if (incident.kind === 'wave') return 'wave'
    return incident.severity
}

export const waveEventPath = (uuid: string) =>
    ROUTES.DASHBOARD.MANAGEMENT.NODE_EVENT_BY_UUID.replace(':uuid', uuid)

interface IProps {
    incident: TWaveIncident & { members?: TWaveIncident[] }
    member?: boolean
    withDate: boolean
}

/** Строка ленты событий: время, нода (или волна), что случилось, метка, сколько длилось. */
export function WaveEventRow({ incident, member, withDate }: IProps) {
    const navigate = useNavigate()
    const status = statusLabel(incident)
    const isWave = incident.kind === 'wave'

    return (
        <UnstyledButton
            className={classes.row}
            data-member={member || undefined}
            data-tone={toneOf(incident)}
            onClick={() => navigate(waveEventPath(incident.uuid))}
        >
            <Text c="dimmed" className={classes.time} ff="monospace" size="sm">
                {timeLabel(incident.openedAt, withDate)}
            </Text>
            <div className={classes.node}>
                {isWave ? (
                    <Text size="md">🌊</Text>
                ) : (
                    <CountryFlag countryCode={incident.details.countryCode as string | undefined} />
                )}
                <Text c="white" fw={500} size="sm" truncate="end">
                    {isWave ? groupTitle(incident) : (incident.nodeName ?? '—')}
                </Text>
            </div>
            <div className={classes.what} style={{ minWidth: 0 }}>
                <Text c="white" size="sm" truncate="end">
                    {isWave ? incidentSummary(incident) : kindTitle(incident.kind)}
                </Text>
                <Text c="dimmed" size="xs" truncate="end">
                    {isWave
                        ? (incident.members ?? []).map((item) => item.nodeName).join(', ')
                        : incidentSummary(incident)}
                </Text>
            </div>
            <Badge color={status.color} radius="sm" size="sm" variant="light">
                {status.label}
            </Badge>
            <Text c="dimmed" className={classes.duration} size="sm">
                {incidentDuration(incident)}
            </Text>
            <TbChevronRight
                className={classes.chevron}
                color="var(--mantine-color-dimmed)"
                size={16}
            />
        </UnstyledButton>
    )
}
