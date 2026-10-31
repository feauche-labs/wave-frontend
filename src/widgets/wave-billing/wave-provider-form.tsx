import { Box, Button, Card, Collapse, Group, Loader, Stack, Text, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import { TbLink, TbWorld } from 'react-icons/tb'

import { queryClient } from '@shared/api'
import { QueryKeys } from '@shared/api/hooks'
import {
    normalizeSiteUrl,
    TWaveProviderIconPreview,
    useGetWaveProviderIcons,
    WAVE_BILLING_KEY,
    waveBilling
} from '@shared/api/hooks/wave/wave-billing.hooks'

import { tr } from './wave-billing.texts'
import { WaveProviderAvatar } from './wave-provider-avatar'

const PREVIEW_DELAY_MS = 500

const isGoogleCache = (url: null | string | undefined) =>
    Boolean(url && url.startsWith('https://www.google.com/s2/favicons'))

const hostOf = (url: null | string | undefined) => {
    try {
        return url ? new URL(url).host : ''
    } catch {
        return ''
    }
}

interface IProvider {
    faviconLink: null | string
    loginUrl: null | string
    name: string
    uuid: string
}

/**
 * Wave: окно провайдера, как в nodeservice — название и сайт. Иконку панель находит на сайте сама и показывает
 * ещё до сохранения (не нашла на сайте — берёт из кэша Google). Свою ссылку на картинку можно задать по кнопке.
 */
export function WaveProviderForm({
    onDone,
    provider
}: {
    onDone: (uuid: string) => void
    provider: IProvider | null
}) {
    const { data: icons } = useGetWaveProviderIcons()
    const stored = provider ? icons?.items[provider.uuid] : undefined
    const initialSite = provider?.loginUrl ?? provider?.faviconLink ?? ''
    const initialManual = stored?.manual ? (stored.sourceUrl ?? '') : ''

    const [name, setName] = useState(provider?.name ?? '')
    const [site, setSite] = useState(initialSite)
    const [manual, setManual] = useState(initialManual)
    const [iconOpen, setIconOpen] = useState(Boolean(initialManual))
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [busy, setBusy] = useState(false)
    const [preview, setPreview] = useState<({ key: string } & TWaveProviderIconPreview) | null>(
        null
    )

    const siteUrl = normalizeSiteUrl(site)
    const manualUrl = manual.trim()
    const changed =
        (siteUrl ?? '') !== (normalizeSiteUrl(initialSite) ?? '') || manualUrl !== initialManual
    const previewKey = `${siteUrl ?? ''}|${manualUrl}`
    const canPreview = changed && Boolean(siteUrl || manualUrl)

    // Перестали печатать — спрашиваем у панели иконку (она сама сходит на сайт или по ссылке).
    useEffect(() => {
        if (!canPreview) return undefined
        const timer = setTimeout(async () => {
            try {
                const result = await waveBilling.previewProviderIcon(
                    siteUrl ?? '',
                    manualUrl || null
                )
                setPreview({ key: previewKey, ...result })
            } catch {
                setPreview({
                    key: previewKey,
                    iconDataUrl: null,
                    sourceUrl: null,
                    reason: tr('the panel could not check', 'панель не смогла проверить')
                })
            }
        }, PREVIEW_DELAY_MS)
        return () => clearTimeout(timer)
    }, [previewKey, canPreview])

    const shown = canPreview && preview?.key === previewKey ? preview : null
    const previewing = canPreview && !shown

    const state = previewing
        ? manualUrl
            ? tr('Checking the link…', 'Проверяем ссылку…')
            : tr('Looking on the site…', 'Ищем на сайте…')
        : shown
          ? shown.iconDataUrl
              ? manualUrl
                  ? tr('Found by the link', 'По ссылке — нашли')
                  : isGoogleCache(shown.sourceUrl)
                    ? tr(
                          'Not on the site, found in the Google cache',
                          'На сайте нет, нашли в кэше Google'
                      )
                    : `${tr('Found on the site', 'Нашли на сайте')} ${hostOf(shown.sourceUrl)}`
              : manualUrl
                ? tr(
                      'The link did not work — a letter will be shown',
                      'По ссылке не вышло — будет буква'
                  )
                : tr(
                      'No icon on the site — a letter will be shown',
                      'На сайте иконки нет — будет буква'
                  )
          : stored?.pending
            ? tr('Still looking on the site…', 'Ещё ищем на сайте…')
            : stored?.dataUrl
              ? stored.manual
                  ? tr('By your link', 'По своей ссылке')
                  : isGoogleCache(stored.sourceUrl)
                    ? tr('From the Google cache', 'Из кэша Google')
                    : `${tr('Found on the site', 'Найдена на сайте')} ${hostOf(stored.sourceUrl)}`
              : siteUrl
                ? tr('Not found — a letter will be shown', 'Не нашли — будет буква')
                : tr('Appears after you enter the site', 'Появится после ввода сайта')

    const submit = async () => {
        const next: Record<string, string> = {}
        const title = name.trim()
        if (title.length < 2 || title.length > 30) {
            next.name = tr('From 2 to 30 characters', 'От 2 до 30 символов')
        }
        if (!siteUrl) {
            next.site = site.trim()
                ? tr('Enter a correct site address', 'Укажите корректный адрес сайта')
                : tr('Enter the provider site', 'Укажите сайт провайдера')
        }
        if (manualUrl && !/^https?:\/\/\S+$/i.test(manualUrl)) {
            next.manual = tr(
                'A link to an image (http or https)',
                'Нужна ссылка на картинку (http или https)'
            )
        }
        setErrors(next)
        if (Object.keys(next).length > 0 || !siteUrl) return

        setBusy(true)
        try {
            let uuid = provider?.uuid
            if (!uuid) {
                uuid = await waveBilling.createProvider(title, siteUrl)
                await waveBilling.refreshProviderIcon(uuid, manualUrl || null)
            } else {
                if (title !== provider?.name || siteUrl !== normalizeSiteUrl(initialSite)) {
                    await waveBilling.updateProvider(uuid, title, siteUrl)
                }
                if (changed) await waveBilling.refreshProviderIcon(uuid, manualUrl || null)
            }
            void queryClient.refetchQueries({
                queryKey: QueryKeys.infraBilling.getInfraProviders.queryKey
            })
            void queryClient.invalidateQueries({ queryKey: WAVE_BILLING_KEY })
            onDone(uuid)
        } catch {
            // Сообщение об ошибке показал общий обработчик запросов.
        } finally {
            setBusy(false)
        }
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault()
                // Окно открывается и поверх других форм (запись биллинга) — наружу отправку не пускаем.
                event.stopPropagation()
                void submit()
            }}
        >
            <Stack>
                <TextInput
                    data-autofocus
                    description={tr(
                        'How the provider is shown in the panel. From 2 to 30 characters.',
                        'Как провайдер будет называться в панели. От 2 до 30 символов.'
                    )}
                    disabled={busy}
                    error={errors.name}
                    label={tr('Name', 'Название')}
                    maxLength={30}
                    onChange={(event) => {
                        setName(event.currentTarget.value)
                        setErrors((prev) => ({ ...prev, name: '' }))
                    }}
                    placeholder="Hetzner"
                    required
                    value={name}
                />

                <TextInput
                    autoCapitalize="none"
                    description={tr(
                        'The site or account page. The panel takes the icon from it by itself.',
                        'Сайт или кабинет провайдера. Иконку панель возьмёт с него сама.'
                    )}
                    disabled={busy}
                    error={errors.site}
                    label={tr('Site', 'Сайт')}
                    leftSection={<TbWorld size={16} />}
                    onChange={(event) => {
                        setSite(event.currentTarget.value)
                        setErrors((prev) => ({ ...prev, site: '' }))
                    }}
                    placeholder="hetzner.com"
                    required
                    spellCheck={false}
                    value={site}
                />

                <Card p="sm" withBorder>
                    <Group gap="sm" wrap="nowrap">
                        <WaveProviderAvatar
                            provider={{
                                name: name || hostOf(siteUrl) || '?',
                                uuid: provider?.uuid ?? null,
                                faviconLink: provider ? (siteUrl ?? provider.faviconLink) : null
                            }}
                            size={44}
                            src={shown ? shown.iconDataUrl : provider ? undefined : null}
                        />
                        <Box miw={0} style={{ flex: 1 }}>
                            <Text fw={500} size="sm">
                                {tr('Icon', 'Иконка')}
                            </Text>
                            <Group gap={6} wrap="nowrap">
                                {previewing && <Loader size={12} type="oval" />}
                                <Text c="dimmed" lineClamp={2} size="xs">
                                    {state}
                                </Text>
                            </Group>
                            {shown && !shown.iconDataUrl && shown.reason && (
                                <Text c="yellow.5" size="xs">
                                    {shown.reason}
                                </Text>
                            )}
                        </Box>
                        <Button
                            color="gray"
                            leftSection={<TbLink size={14} />}
                            onClick={() => setIconOpen((open) => !open)}
                            size="xs"
                            style={{ flexShrink: 0 }}
                            variant="light"
                        >
                            {iconOpen
                                ? tr('Hide the link', 'Скрыть ссылку')
                                : manualUrl
                                  ? tr('Change the link', 'Изменить ссылку')
                                  : tr('Set a link', 'Указать ссылку')}
                        </Button>
                    </Group>
                    <Collapse expanded={iconOpen}>
                        <TextInput
                            autoCapitalize="none"
                            description={
                                manualUrl
                                    ? tr(
                                          'Only this image is used. Clear the field — the panel looks on the site again.',
                                          'Берём только эту картинку. Очистите поле — панель снова будет искать на сайте.'
                                      )
                                    : tr(
                                          'Empty — the panel finds the icon on the site by itself.',
                                          'Пусто — панель найдёт иконку на сайте сама.'
                                      )
                            }
                            disabled={busy}
                            error={errors.manual}
                            inputWrapperOrder={['label', 'input', 'description', 'error']}
                            label={tr('Icon link', 'Ссылка на иконку')}
                            mt="sm"
                            onChange={(event) => {
                                setManual(event.currentTarget.value)
                                setErrors((prev) => ({ ...prev, manual: '' }))
                            }}
                            placeholder="https://site.com/favicon.svg"
                            spellCheck={false}
                            value={manual}
                        />
                    </Collapse>
                </Card>

                <Button fullWidth loading={busy} type="submit" variant="soft">
                    {provider ? tr('Save', 'Сохранить') : tr('Create', 'Создать')}
                </Button>
            </Stack>
        </form>
    )
}
