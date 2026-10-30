import { create } from 'zustand'

/**
 * Wave: окно первой настройки — открыто или нет. Само открывается после входа, пока первую настройку
 * не прошли (отметка на сервере, см. wave-setup-data), и вручную — кнопкой в настройках.
 */
interface IWaveSetupStore {
    close: () => void
    open: () => void
    opened: boolean
}

export const useWaveSetupStore = create<IWaveSetupStore>()((set) => ({
    opened: false,
    open: () => set({ opened: true }),
    close: () => set({ opened: false })
}))
