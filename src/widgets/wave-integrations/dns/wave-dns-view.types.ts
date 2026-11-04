import {
    TWaveDnsOverview,
    TWaveDnsRecord,
    TWaveIntegrationStatus
} from '@shared/api/hooks/wave/wave-integrations.hooks'

/** Wave: что получает вид страницы DNS — данные и действия приходят со страницы. */
export interface IDnsViewProps {
    /** Аккаунты Cloudflare и REG.RU. */
    accounts: TWaveIntegrationStatus[]
    busy: null | string
    data: TWaveDnsOverview
    onAuto: (record: TWaveDnsRecord, enabled: boolean) => void
    onOpenConnections: () => void
    onOpenRecord: (record: TWaveDnsRecord) => void
}

export const isAutomatic = (data: TWaveDnsOverview, record: TWaveDnsRecord) =>
    data.settings.automaticRecords.includes(record.id)
