import { createContext, useContext } from 'react'
import type { Plugin, User } from './api'
import type { pluginPages } from './pluginPages'
export const SessionContext = createContext<{
  me: User
  plugins: Plugin[]
  pages: ReturnType<typeof pluginPages>
  refresh: () => Promise<User>
}>(null!)
export const useSession = () => useContext(SessionContext)
