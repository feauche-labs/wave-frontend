import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Alert, Button, Checkbox, Group, List, Modal, Stack, Text, TextInput } from '@mantine/core'
import { UpdateUserCommand } from '@remnawave/backend-contract'
import { tr } from '@widgets/wave-billing/wave-billing.texts'
import { useState } from 'react'
import { TbAlertTriangle, TbPencil, TbUser } from 'react-icons/tb'

import { useNiceMantineModal } from '@shared/_modals/use-nice-modal'
import { queryClient } from '@shared/api'
import { usersQueryKeys, useUpdateUser } from '@shared/api/hooks'
import { wt } from '@shared/i18n/wave-translate'
import { BaseOverlayHeader } from '@shared/ui/overlays/base-overlay-header'

interface IProps {
    userId: number
    username: string
}

const nameSchema = UpdateUserCommand.RequestBodySchema.shape.newUsername

/** Wave: смена имени пользователя. Предупреждение и галочка — при каждой смене, выбор не запоминается. */
export const RenameUserModal = NiceModal.create(({ userId, username }: IProps) => {
    const modal = useModal()
    const { modalProps, hide } = useNiceMantineModal({ modal })

    const [name, setName] = useState(username)
    const [confirmed, setConfirmed] = useState(false)
    const [serverError, setServerError] = useState<null | string>(null)

    const { mutate: updateUser, isPending } = useUpdateUser({
        mutationFns: {
            onSuccess: (data) => {
                queryClient.setQueryData(usersQueryKeys.getUserById({ userId }).queryKey, data)
                void queryClient.invalidateQueries({ queryKey: usersQueryKeys.getAllUsers._def })
                hide()
            },
            onError: (error) => setServerError(wt(error.message))
        }
    })

    const newName = name.trim()
    const valid = nameSchema.safeParse(newName).success
    const changed = newName !== username

    const submit = () => {
        if (!valid || !changed || !confirmed || isPending) return
        updateUser({ variables: { id: userId, newUsername: newName } })
    }

    return (
        <Modal
            {...modalProps}
            centered
            size={520}
            title={
                <BaseOverlayHeader
                    iconColor="cyan"
                    IconComponent={TbPencil}
                    iconVariant="soft"
                    subtitle={username}
                    title={tr('Change username', 'Изменить имя пользователя')}
                />
            }
        >
            <form
                onSubmit={(event) => {
                    event.preventDefault()
                    submit()
                }}
            >
                <Stack gap="md">
                    <TextInput
                        data-autofocus
                        description={tr(
                            '3 to 36 characters: letters, digits, “_” and “-”',
                            'От 3 до 36 символов: латинские буквы, цифры, «_» и «-»'
                        )}
                        error={
                            serverError ??
                            (!valid &&
                                tr(
                                    'This name does not fit the rules',
                                    'Имя не подходит под правила'
                                ))
                        }
                        label={tr('New username', 'Новое имя')}
                        leftSection={<TbUser size={16} />}
                        onChange={(event) => {
                            setName(event.currentTarget.value)
                            setServerError(null)
                        }}
                        value={name}
                    />

                    <Alert
                        color="orange"
                        icon={<TbAlertTriangle size={18} />}
                        title={tr(
                            'Make sure this name is not used anywhere else',
                            'Убедитесь, что это имя нигде больше не используется'
                        )}
                        variant="light"
                    >
                        <Stack gap="xs">
                            <Text size="sm">
                                {tr(
                                    'If a bot, a shop, a script or a spreadsheet looks the user up by name:',
                                    'Если бот, магазин, скрипт или таблица ищут пользователя по имени:'
                                )}
                            </Text>
                            <List size="sm" spacing={4}>
                                <List.Item>
                                    {tr(
                                        'they will not find the user by the old name — renewal, blocking and checks will stop working;',
                                        'по старому имени они его не найдут — продление, отключение и проверка подписки перестанут работать;'
                                    )}
                                </List.Item>
                                <List.Item>
                                    {tr(
                                        'a bot may create a second user with the old name;',
                                        'бот может создать второго пользователя со старым именем;'
                                    )}
                                </List.Item>
                                <List.Item>
                                    {tr(
                                        'if the name contains a Telegram ID, it will no longer show whose subscription it is.',
                                        'если в имени записан Telegram ID, по нему больше не понять, чья это подписка.'
                                    )}
                                </List.Item>
                            </List>
                            <Text c="dimmed" size="sm">
                                {tr(
                                    'The subscription link, keys, traffic and devices stay the same.',
                                    'Ссылка подписки, ключи, трафик и устройства не изменятся.'
                                )}
                            </Text>
                        </Stack>
                    </Alert>

                    <Checkbox
                        checked={confirmed}
                        label={tr(
                            'I checked: changing the name will not break anything',
                            'Проверено: смена имени ничего не сломает'
                        )}
                        onChange={(event) => setConfirmed(event.currentTarget.checked)}
                    />

                    <Group gap="sm" justify="flex-end">
                        <Button disabled={isPending} onClick={hide} variant="subtle">
                            {tr('Cancel', 'Отмена')}
                        </Button>
                        <Button
                            color="orange"
                            disabled={!valid || !changed || !confirmed}
                            leftSection={<TbPencil size={16} />}
                            loading={isPending}
                            type="submit"
                            variant="soft"
                        >
                            {tr('Change username', 'Изменить имя')}
                        </Button>
                    </Group>
                </Stack>
            </form>
        </Modal>
    )
})
