import { Button, Stack } from '@mantine/core'
import { TOAuth2ProvidersKeys } from '@remnawave/backend-contract'
import { useState } from 'react'
import { BiLogoTelegram } from 'react-icons/bi'

import { useOAuth2Authorize } from '@shared/api/hooks'

import { IProps } from './interfaces/props.interface'

// Wave: из OAuth2 — только Telegram.
export const OAuth2LoginButtonsFeature = (props: IProps) => {
    const { authentication } = props
    const [loadingProvider, setLoadingProvider] = useState<null | TOAuth2ProvidersKeys>(null)

    const { mutate: oauth2Authorize } = useOAuth2Authorize({
        mutationFns: {
            onSuccess: (data) => {
                if (data.authorizationUrl) {
                    window.location.assign(data.authorizationUrl)
                }

                setTimeout(() => {
                    setLoadingProvider(null)
                }, 1000)
            },
            onError: () => {
                setLoadingProvider(null)
            }
        }
    })

    const handleOAuth2Login = (provider: TOAuth2ProvidersKeys) => {
        setLoadingProvider(provider)
        oauth2Authorize({
            variables: {
                provider
            }
        })
    }

    return (
        <Stack>
            {authentication.oauth2.providers.telegram && (
                <Button
                    color="#0088cc"
                    leftSection={<BiLogoTelegram color="white" size={20} />}
                    loaderProps={{ type: 'dots' }}
                    loading={loadingProvider === 'telegram'}
                    onClick={() => handleOAuth2Login('telegram')}
                    variant="filled"
                >
                    Telegram
                </Button>
            )}
        </Stack>
    )
}
