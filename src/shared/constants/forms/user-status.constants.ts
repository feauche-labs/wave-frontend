import { USERS_STATUS } from '@remnawave/backend-contract'
import { wt } from '@shared/i18n/wave-translate'

export const userStatusValues = [
    { value: USERS_STATUS.ACTIVE, get label() {
        return wt('Active')
    } },
    { value: USERS_STATUS.LIMITED, get label() {
        return wt('Limited')
    } },
    { value: USERS_STATUS.DISABLED, get label() {
        return wt('Disabled')
    } },
    { value: USERS_STATUS.EXPIRED, get label() {
        return wt('Expired')
    } }
]
