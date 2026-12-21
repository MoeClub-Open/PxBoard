import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { rpc } from './api'
import { usePublicSite } from './publicSite'

type Currency = { currencyName: string; currencySymbol: string }
const defaults: Currency = { currencyName: '单位', currencySymbol: '' }
const CurrencyContext = createContext<Currency>(defaults)

export function CurrencyProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const { data } = usePublicSite()
  const [currency, setCurrency] = useState<Currency>()
  useEffect(() => {
    if (!enabled || !data) return
    const controller = new AbortController()
    rpc<Currency>('commerce/public.currency', undefined, { signal: controller.signal })
      .then(setCurrency)
      .catch(() => {})
    return () => controller.abort()
  }, [enabled, data])
  return (
    <CurrencyContext.Provider
      value={enabled ? currency || data?.site.data?.currency || defaults : defaults}
    >
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  const currency = useContext(CurrencyContext)
  const money = (amount: number) =>
    `${currency.currencySymbol} ${(Number(amount || 0) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return { ...currency, money }
}
