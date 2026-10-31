import { DateTimePicker } from '@mantine/dates'
import dayjs from 'dayjs'
import i18n from 'i18next'
import { ReactNode } from 'react'
import { PiCalendarDuotone } from 'react-icons/pi'

/** Wave: дата и время для биллинга — снаружи ISO, внутри местное время браузера. */
export function WaveDateTimeField({
    description,
    error,
    label,
    maxDate,
    onChange,
    required,
    value
}: {
    description?: ReactNode
    error?: ReactNode
    label?: ReactNode
    maxDate?: Date
    onChange: (iso: null | string) => void
    required?: boolean
    value: null | string
}) {
    return (
        <DateTimePicker
            description={description}
            dropdownType="popover"
            error={error}
            headerControlsOrder={['previous', 'next', 'level']}
            highlightToday
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            label={label}
            leftSection={<PiCalendarDuotone size="16px" />}
            locale={i18n.language}
            maxDate={maxDate}
            onChange={(next) => {
                const parsed = next ? dayjs(next) : null
                onChange(parsed && parsed.isValid() ? parsed.toISOString() : null)
            }}
            popoverProps={{ withinPortal: true }}
            required={required}
            styles={{
                calendarHeaderLevel: { justifyContent: 'flex-start', paddingInlineStart: 8 }
            }}
            timePickerProps={{ withDropdown: true }}
            value={value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : null}
            valueFormat="D MMMM YYYY, HH:mm"
        />
    )
}
