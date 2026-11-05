import { useLocalStorage } from '@mantine/hooks'

/**
 * Wave: состояние, которое переживает перезагрузку страницы, — свёрнутые списки, открытые пояснения, выбранная
 * вкладка (как ns-* в nodeservice). Хранится в памяти браузера; чужое или битое значение заменяется исходным.
 * Ключи — с приставкой «wave-».
 */
export function useRemembered<T>(key: string, initial: T, valid: (value: unknown) => value is T) {
    return useLocalStorage<T>({
        key,
        defaultValue: initial,
        // Сразу из памяти, без мигания: свёрнутое не должно на миг раскрываться.
        getInitialValueInEffect: false,
        deserialize: (raw) => {
            if (raw === undefined) return initial
            try {
                const value: unknown = JSON.parse(raw)
                return valid(value) ? value : initial
            } catch {
                return initial
            }
        }
    })
}

export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'

export const isStringList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string')
