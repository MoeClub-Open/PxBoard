import { createContext, useContext, type ReactNode } from 'react'

export type Prompt = {
  title: ReactNode
  content?: ReactNode
  accept?: string
  cancel?: string
  danger?: boolean
  run?: (values: Record<string, string>) => void | Promise<unknown>
}
export type Intent = 'success' | 'info' | 'warning' | 'error'
export const Feedback = createContext<{
  notify: (intent: Intent, text: string) => void
  prompt: (options: Prompt) => void
} | null>(null)
export function useFeedback() {
  const ctx = useContext(Feedback)
  if (!ctx) throw new Error('Missing feedback provider')
  return ctx
}
