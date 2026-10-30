import {
    ActionIcon,
    Badge,
    Box,
    Button,
    CopyButton,
    Divider,
    Group,
    Paper,
    SimpleGrid,
    Stack,
    Text,
    Tooltip
} from '@mantine/core'
import { GetMetadataCommand } from '@remnawave/backend-contract'
import {
    TbBrandGithub,
    TbBrandTelegram,
    TbCalendar,
    TbCheck,
    TbCopy,
    TbGitBranch,
    TbHash,
    TbServer,
    TbWorld
} from 'react-icons/tb'
import semver from 'semver'

import { WaveAbout } from '@shared/api/hooks/wave/wave.query.hooks'
import { formatTimeUtil } from '@shared/utils/time-utils'

import { CopyableCodeBlock } from '../copyable-code-block'
import { Logo } from '../logo'
import classes from './build-info-modal.module.css'

// Wave: релизы — в закрытом репозитории организации, ссылка откроется тому, у кого есть доступ.
const WAVE_RELEASES_URL = 'https://github.com/feauche-labs/wave-backend/releases'
const REMNAWAVE_RELEASES_URL = 'https://github.com/remnawave/backend/releases'

interface BuildInfoModalProps {
    isNewVersionAvailable: boolean
    remnawaveMetadata: GetMetadataCommand.Response['response']
    waveAbout?: WaveAbout
}

export function BuildInfoModal({
    remnawaveMetadata,
    isNewVersionAvailable,
    waveAbout
}: BuildInfoModalProps) {
    const remnawave = waveAbout?.remnawave
    const isRemnawaveNewer =
        !!remnawave?.latest &&
        !!semver.valid(remnawave.latest) &&
        !!semver.valid(remnawave.base) &&
        semver.gt(remnawave.latest, remnawave.base)

    return (
        <Stack gap="md">
            {isNewVersionAvailable && waveAbout?.latest && (
                <Paper className={classes.updateCard} p="md" radius="md">
                    <Group align="center" gap="md" wrap="wrap">
                        <Group gap="sm" wrap="nowrap">
                            <Box className={classes.updateIconBox}>
                                <Logo color="var(--mantine-color-teal-4)" size={24} />
                            </Box>
                            <Stack className={classes.updateTextWrapper} gap={4}>
                                <Text c="teal.4" fw={600} size="sm">
                                    Вышла Wave {waveAbout.latest}
                                </Text>
                                <Text c="dimmed" size="xs">
                                    Сейчас работает {remnawaveMetadata.version}
                                </Text>
                            </Stack>
                        </Group>

                        <Button
                            color="teal"
                            component="a"
                            href={`${WAVE_RELEASES_URL}/tag/v${waveAbout.latest}`}
                            leftSection={<TbBrandGithub size={14} />}
                            ml="auto"
                            radius="md"
                            size="xs"
                            target="_blank"
                            variant="light"
                        >
                            Что нового
                        </Button>
                    </Group>
                </Paper>
            )}

            <Paper className={classes.mainCard} p="md">
                <Stack gap="md">
                    <Group justify="space-between">
                        <Group gap="sm">
                            <Badge
                                color="cyan"
                                leftSection={<Logo size={16} />}
                                size="lg"
                                variant="light"
                            >
                                {remnawaveMetadata.version}
                            </Badge>

                            <Badge
                                color={
                                    remnawaveMetadata.git.backend.branch === 'dev' ? 'red' : 'teal'
                                }
                                leftSection={<TbGitBranch size={16} />}
                                size="lg"
                                variant="light"
                            >
                                {remnawaveMetadata.git.backend.branch}
                            </Badge>
                        </Group>
                        <CopyButton
                            timeout={2000}
                            value={JSON.stringify(remnawaveMetadata, null, 2)}
                        >
                            {({ copied, copy }) => (
                                <Tooltip label="Скопировать данные сборки">
                                    <ActionIcon
                                        color={copied ? 'teal' : 'gray'}
                                        onClick={copy}
                                        size="md"
                                        variant="subtle"
                                    >
                                        {copied ? <TbCheck size={14} /> : <TbCopy size={14} />}
                                    </ActionIcon>
                                </Tooltip>
                            )}
                        </CopyButton>
                    </Group>

                    <Divider className={classes.divider} />

                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                        <Paper className={classes.buildTimeCard} p="sm" radius="md">
                            <Group gap="xs" mb={6}>
                                <TbCalendar color="var(--mantine-color-indigo-5)" size={14} />
                                <Text c="indigo.5" fw={600} size="xs" tt="uppercase">
                                    Время сборки
                                </Text>
                            </Group>
                            <Text c="gray.3" ff="monospace" size="xs">
                                {formatTimeUtil({
                                    time: remnawaveMetadata.build.time,
                                    template: 'NUMERIC_DATETIME'
                                })}
                            </Text>
                        </Paper>

                        <Paper className={classes.buildNumberCard} p="sm" radius="md">
                            <Group gap="xs" mb={6}>
                                <TbHash color="var(--mantine-color-violet-5)" size={14} />
                                <Text c="violet.5" fw={600} size="xs" tt="uppercase">
                                    Сборка
                                </Text>
                            </Group>
                            <Text c="gray.3" ff="monospace" size="xs">
                                {remnawaveMetadata.build.number}
                            </Text>
                        </Paper>
                    </SimpleGrid>

                    {waveAbout && !waveAbout.updatesEnabled && (
                        <Text c="dimmed" size="xs">
                            Проверка новых версий Wave выключена: впишите WAVE_GITHUB_TOKEN в .env
                            панели.
                        </Text>
                    )}
                </Stack>
            </Paper>

            {remnawave && (
                <Paper className={classes.remnawaveCard} p="md" radius="md">
                    <Group gap="xs" justify="space-between" mb="sm">
                        <Group gap="xs">
                            <Logo size={16} />
                            <Text c="gray.3" fw={600} size="sm">
                                Remnawave
                            </Text>
                        </Group>
                        {isRemnawaveNewer && (
                            <Button
                                color="gray"
                                component="a"
                                href={`${REMNAWAVE_RELEASES_URL}/tag/${remnawave.latest}`}
                                leftSection={<TbBrandGithub size={14} />}
                                radius="md"
                                size="compact-xs"
                                target="_blank"
                                variant="light"
                            >
                                Что у них нового
                            </Button>
                        )}
                    </Group>

                    <SimpleGrid cols={2} spacing="sm">
                        <Stack gap={2}>
                            <Text c="dimmed" size="xs">
                                Основа этой сборки
                            </Text>
                            <Text c="gray.3" ff="monospace" size="sm">
                                {remnawave.base}
                            </Text>
                        </Stack>
                        <Stack gap={2}>
                            <Text c="dimmed" size="xs">
                                Последняя у Remnawave
                            </Text>
                            <Text
                                c={isRemnawaveNewer ? 'teal.4' : 'gray.3'}
                                ff="monospace"
                                size="sm"
                            >
                                {remnawave.latest ?? '—'}
                            </Text>
                        </Stack>
                    </SimpleGrid>
                </Paper>
            )}

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <Paper className={classes.backendCard} p="md" radius="md">
                    <Stack gap="sm">
                        <Group gap="xs" justify="space-between">
                            <Group gap="xs">
                                <TbServer color="var(--mantine-color-teal-5)" size={16} />
                                <Text c="teal.5" fw={600} size="sm">
                                    Бэкенд
                                </Text>
                            </Group>
                            <Tooltip label="Открыть на GitHub">
                                <ActionIcon
                                    color="teal"
                                    component="a"
                                    href={remnawaveMetadata.git.backend.commitUrl}
                                    size="sm"
                                    target="_blank"
                                    variant="subtle"
                                >
                                    <TbBrandGithub size={14} />
                                </ActionIcon>
                            </Tooltip>
                        </Group>

                        <CopyableCodeBlock
                            size="small"
                            value={remnawaveMetadata.git.backend.commitSha}
                        />
                    </Stack>
                </Paper>

                <Paper className={classes.frontendCard} p="md" radius="md">
                    <Stack gap="sm">
                        <Group gap="xs" justify="space-between">
                            <Group gap="xs">
                                <TbWorld color="var(--mantine-color-cyan-5)" size={16} />
                                <Text c="cyan.5" fw={600} size="sm">
                                    Фронтенд
                                </Text>
                            </Group>
                            <Tooltip label="Открыть на GitHub">
                                <ActionIcon
                                    color="cyan"
                                    component="a"
                                    href={remnawaveMetadata.git.frontend.commitUrl}
                                    size="sm"
                                    target="_blank"
                                    variant="subtle"
                                >
                                    <TbBrandGithub size={14} />
                                </ActionIcon>
                            </Tooltip>
                        </Group>

                        <CopyableCodeBlock
                            size="small"
                            value={remnawaveMetadata.git.frontend.commitSha}
                        />
                    </Stack>
                </Paper>
            </SimpleGrid>

            <Group gap="sm" grow>
                <Button
                    color="cyan"
                    component="a"
                    href="https://t.me/remnawave"
                    leftSection={<TbBrandTelegram size={16} />}
                    radius="md"
                    size="sm"
                    target="_blank"
                    variant="light"
                >
                    Community
                </Button>
                <Button
                    component="a"
                    href="https://github.com/remnawave"
                    leftSection={<TbBrandGithub size={16} />}
                    radius="md"
                    size="sm"
                    target="_blank"
                    variant="default"
                >
                    GitHub
                </Button>
            </Group>
        </Stack>
    )
}
