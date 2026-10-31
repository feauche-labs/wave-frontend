import { createContext } from 'react'

export interface AuthContextValues {
    isAuthenticated: boolean
    isInitialized: boolean
    setIsAuthenticated: (isAuthenticated: boolean) => void
}

/**
 * Wave: контекст входа — в отдельном файле без зависимостей. Раньше он создавался рядом с AuthProvider, и при горячей
 * перезагрузке на стенде появлялся второй контекст: страница падала с «useAuth must be used within an AuthProvider».
 */
export const AuthContext = createContext<AuthContextValues | null>(null)
