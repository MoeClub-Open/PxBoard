import { useMemo } from 'react'
import { useRpc, type Row } from '../api'
import { useSession } from '../context'
export const date = (value?: string) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '长期有效'

// The recharge and checkout views use the same availability rules.
export function usePaymentChannels(enabled = true) {
  const { plugins } = useSession()
  const result = useRpc<Row[]>(
    enabled && plugins.some((p) => p.id === 'payments' && p.enabled)
      ? 'payments/channels.list'
      : null,
  )
  return { ...result, enabled: (result.data ?? []).filter((row) => row.enabled !== false) }
}
export function useWallet(enabled = true) {
  const { me } = useSession()
  const data = useRpc<Row[]>(enabled ? 'commerce/ledger.list' : null, { mine: true })
  const summary = useMemo(() => {
    const rows = (data.data ?? []).filter((row) => row.userId === me.id)
    const balance = rows.reduce(
      (sum, row) => (row.affectsBalance === false ? sum : sum + Number(row.amount || 0)),
      0,
    )
    return { rows, balance }
  }, [data.data, me.id])
  return { ...data, ...summary }
}
