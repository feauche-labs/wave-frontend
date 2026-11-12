import {
    ActionIcon,
    Alert,
    Box,
    Button,
    Card,
    Group,
    rem,
    Skeleton,
    Stack,
    Switch,
    Textarea,
    TextInput,
    Tooltip
} from '@mantine/core'
import { useForm, schemaResolver } from '@mantine/form'
import { UpdateSubscriptionSettingsCommand } from '@remnawave/backend-contract'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PiChatsCircle, PiInfo, PiPlus, PiTrash } from 'react-icons/pi'

import { HelpActionIconShared } from '@shared/_modals/universal/help-drawer/help-action-icon.shared'
import { queryClient } from '@shared/api'
import { QueryKeys, useUpdateSubscriptionSettings } from '@shared/api/hooks'
import {
    useGetWaveDisabledResponseHeaders,
    waveDisabledResponseHeaders
} from '@shared/api/hooks/wave/wave-response-headers.hooks'
import { TemplateInfoPopoverShared } from '@shared/ui/popovers/template-info-popover/template-info-popover.shared'
import { SettingsCardShared } from '@shared/ui/settings-card'
import { handleFormErrors, sortResponseHeadersByPriority } from '@shared/utils/misc'

interface HeaderItem {
    /** Wave: выключенный заголовок остаётся в списке, но с подпиской не отдаётся. */
    enabled: boolean
    key: string
    value: string
}

interface IProps {
    subscriptionSettings: UpdateSubscriptionSettingsCommand.Response['response']
}

const HEADER_NAME_REGEX = /^[!#$%&'*+\-.0-9A-Z^_`a-z|~]+$/
const HEADER_VALUE_REGEX = /^$|^[\x21-\x7E]([\x20-\x7E]*[\x21-\x7E])?$/

/** Включённые — из настроек Ремны, выключенные — из настроек Wave; одно имя в обоих местах считаем включённым. */
function mergeHeaders(
    enabled: null | Record<string, string> | undefined,
    disabled: Record<string, string> | undefined
): HeaderItem[] {
    const active = enabled && typeof enabled === 'object' ? enabled : {}
    const items: HeaderItem[] = Object.entries(active).map(([key, value]) => ({
        key,
        value,
        enabled: true
    }))
    for (const [key, value] of Object.entries(disabled ?? {})) {
        if (!(key in active)) items.push({ key, value, enabled: false })
    }
    return sortResponseHeadersByPriority(items)
}

export const SubscriptionResponseHeadersCardWidget = (props: IProps) => {
    const { subscriptionSettings } = props
    const { t } = useTranslation()

    const disabledQuery = useGetWaveDisabledResponseHeaders()
    // Сервер Wave не ответил — показываем хотя бы включённые, сохранение тогда скажет, в чём дело.
    const disabledReady = disabledQuery.isSuccess || disabledQuery.isError

    const [localHeaders, setLocalHeaders] = useState<HeaderItem[]>([])
    const [savingDisabled, setSavingDisabled] = useState(false)
    const [initialized, setInitialized] = useState(false)

    const form = useForm<UpdateSubscriptionSettingsCommand.RequestBody>({
        name: 'subscription-user-remarks-card-form',
        mode: 'uncontrolled',
        validate: schemaResolver(UpdateSubscriptionSettingsCommand.RequestBodySchema),
        initialValues: {
            uuid: subscriptionSettings.uuid
        }
    })

    const { mutate, isPending } = useUpdateSubscriptionSettings({
        mutationFns: {
            onSuccess(data) {
                queryClient.setQueryData(
                    QueryKeys.subscriptionSettings.getSubscriptionSettings.queryKey,
                    data
                )
            },

            onError(error) {
                handleFormErrors(form, error)
            }
        }
    })

    // Список собираем один раз, когда пришли выключенные; дальше правки владельца не перетираем.
    if (!initialized && disabledReady) {
        setInitialized(true)
        setLocalHeaders(
            mergeHeaders(subscriptionSettings.customResponseHeaders, disabledQuery.data)
        )
    }

    const handleSubmit = form.onSubmit(async (values) => {
        const headersFiltered = localHeaders
            .map((header) => ({
                key: header.key.trim(),
                value: header.value.trim(),
                enabled: header.enabled
            }))
            .filter((header) => header.key !== '')

        // Имена сервер хранит строчными — повтор ищем без учёта регистра, остаётся последний.
        const seen = new Set<string>()
        const uniqueHeaders: HeaderItem[] = []
        for (let i = headersFiltered.length - 1; i >= 0; i--) {
            const header = headersFiltered[i]
            const name = header.key.toLowerCase()
            if (!seen.has(name)) {
                uniqueHeaders.unshift(header)
                seen.add(name)
            }
        }

        for (const header of uniqueHeaders) {
            if (!HEADER_NAME_REGEX.test(header.key)) {
                form.setFieldError('customResponseHeaders', `Invalid header name: ${header.key}`)
                return
            }
            if (header.value.includes('\n') && !header.value.startsWith('rwEncodeBase64:')) {
                form.setFieldError(
                    'customResponseHeaders',
                    `Multiline value of "${header.key}" requires the rwEncodeBase64: prefix`
                )
                return
            }
            if (
                !header.value.startsWith('rwEncodeBase64:') &&
                !HEADER_VALUE_REGEX.test(header.value)
            ) {
                form.setFieldError('customResponseHeaders', `Invalid header value: ${header.value}`)
                return
            }
        }

        const responseHeaders: Record<string, string> = {}
        const disabledHeaders: Record<string, string> = {}
        uniqueHeaders.forEach((header) => {
            if (header.enabled) responseHeaders[header.key] = header.value
            else disabledHeaders[header.key.toLowerCase()] = header.value
        })

        // Сначала выключенные: если потом не сохранятся включённые, заголовок не пропадёт — останется включённым.
        setSavingDisabled(true)
        try {
            await waveDisabledResponseHeaders.save(disabledHeaders)
        } catch (error) {
            form.setFieldError(
                'customResponseHeaders',
                error instanceof Error && error.message
                    ? error.message
                    : tr(
                          'Could not save disabled headers.',
                          'Не удалось сохранить выключенные заголовки.'
                      )
            )
            return
        } finally {
            setSavingDisabled(false)
        }

        mutate({
            variables: {
                uuid: values.uuid,
                customResponseHeaders: responseHeaders
            }
        })
    })

    const addLocalHeader = useCallback(() => {
        setLocalHeaders((prev) => [...prev, { key: '', value: '', enabled: true }])
    }, [])

    const removeLocalHeader = useCallback((index: number) => {
        setLocalHeaders((prev) => {
            const newHeaders = [...prev]
            newHeaders.splice(index, 1)
            return newHeaders
        })
    }, [])

    const updateLocalHeader = useCallback((index: number, patch: Partial<HeaderItem>) => {
        setLocalHeaders((prev) => {
            const newHeaders = [...prev]
            newHeaders[index] = { ...newHeaders[index], ...patch }
            return newHeaders
        })
    }, [])

    return (
        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
            <SettingsCardShared.Container maw="1500px">
                <SettingsCardShared.Header
                    description={t(
                        'subscription-tabs.widget.headers-that-will-be-sent-with-subscription-content'
                    )}
                    icon={<PiChatsCircle size={24} />}
                    iconColor="cyan"
                    iconVariant="soft"
                    title={t('subscription-tabs.widget.additional-response-headers')}
                />

                <SettingsCardShared.Content>
                    <Stack gap="md">
                        <Card.Section p="lg">
                            {!initialized && (
                                <Stack gap="xs">
                                    {[0, 1, 2].map((row) => (
                                        <Skeleton h={36} key={row} radius="md" />
                                    ))}
                                </Stack>
                            )}
                            {localHeaders.map((header, index) => (
                                <Group align="flex-start" gap="sm" key={index} mb="xs">
                                    <Tooltip
                                        label={
                                            header.enabled
                                                ? tr(
                                                      'On: the header is sent with the subscription',
                                                      'Включён: заголовок отдаётся с подпиской'
                                                  )
                                                : tr(
                                                      'Off: the header is kept but not sent with the subscription',
                                                      'Выключен: заголовок сохранён, но с подпиской не отдаётся'
                                                  )
                                        }
                                        withArrow
                                    >
                                        <Box
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                height: rem(36)
                                            }}
                                        >
                                            <Switch
                                                aria-label={tr(
                                                    'Send with the subscription',
                                                    'Отдавать с подпиской'
                                                )}
                                                checked={header.enabled}
                                                color="teal"
                                                onChange={(e) =>
                                                    updateLocalHeader(index, {
                                                        enabled: e.currentTarget.checked
                                                    })
                                                }
                                                size="md"
                                            />
                                        </Box>
                                    </Tooltip>
                                    <TextInput
                                        onChange={(e) =>
                                            updateLocalHeader(index, { key: e.target.value })
                                        }
                                        placeholder={t('headers-manager.widget.key')}
                                        style={{
                                            flex: '0 0 35%',
                                            opacity: header.enabled ? 1 : 0.45
                                        }}
                                        value={header.key}
                                    />
                                    <Textarea
                                        autosize
                                        leftSection={<TemplateInfoPopoverShared />}
                                        maxRows={6}
                                        minRows={1}
                                        onChange={(e) =>
                                            updateLocalHeader(index, { value: e.target.value })
                                        }
                                        placeholder={t('headers-manager.widget.value')}
                                        style={{ flex: '1', opacity: header.enabled ? 1 : 0.45 }}
                                        value={header.value}
                                    />
                                    <ActionIcon
                                        color="red"
                                        onClick={() => removeLocalHeader(index)}
                                        size="input-sm"
                                        variant="soft"
                                    >
                                        <PiTrash size="16px" />
                                    </ActionIcon>
                                </Group>
                            ))}
                        </Card.Section>

                        {form.errors.customResponseHeaders && (
                            <Card.Section p="lg">
                                <Alert
                                    color="red"
                                    icon={<PiInfo />}
                                    title={t('common.message.error')}
                                >
                                    {form.errors.customResponseHeaders}
                                </Alert>
                            </Card.Section>
                        )}
                    </Stack>
                </SettingsCardShared.Content>

                <SettingsCardShared.Bottom>
                    <Group justify="flex-end">
                        <HelpActionIconShared screen="PAGE_RESPONSE_HEADERS" />

                        <Button
                            leftSection={<PiPlus size="16px" />}
                            onClick={addLocalHeader}
                            size="md"
                            variant="soft"
                        >
                            {t('headers-manager.widget.add-header')}
                        </Button>
                        <Button
                            color="teal"
                            disabled={!initialized}
                            loading={isPending || savingDisabled}
                            size="md"
                            type="submit"
                            variant="soft"
                        >
                            {t('common.action.save')}
                        </Button>
                    </Group>
                </SettingsCardShared.Bottom>
            </SettingsCardShared.Container>
        </form>
    )
}
