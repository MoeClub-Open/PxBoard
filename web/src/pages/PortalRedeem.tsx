import { useFeedback } from '../components/useFeedback'
import { useCurrency } from '../currency'
import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Input, MessageBar, MessageBarBody } from '@fluentui/react-components'
import { ResourceBar, ResourceList } from '../components/ResourceList'
import { errorText, rpc, useRpc } from '../api'
import { date } from './portalData'

type Claim = {
  id: string
  name: string
  kind: string
  summary: string
  status: 'pending' | 'redeemed'
  lastError?: string
  createdAt: string
  redeemedAt?: string
}
type Result = { id: string; status: 'pending' | 'redeemed'; message: string }

export default function PortalRedeem() {
  const { currencyName } = useCurrency()
  const { notify } = useFeedback()
  const [polling, setPolling] = useState(false)
  const claims = useRpc<Claim[]>('redeem/claims.list', { mine: true }, polling ? 5 : 0)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Result>()
  const request = useRef({ code: '', id: crypto.randomUUID() })
  const sending = useRef(false)

  useEffect(() => {
    if (claims.data) {
      setPolling(claims.data.some((claim) => claim.status === 'pending'))
      if (
        pending &&
        claims.data.some((claim) => claim.id === pending.id && claim.status === 'redeemed')
      ) {
        notify('success', '兑换成功')
        setCode('')
        request.current = { code: '', id: crypto.randomUUID() }
        setError('')
        setPending(undefined)
      }
    }
  }, [claims.data, pending, notify])

  function changeCode(code: string) {
    const value = code.trim()
    if (value !== request.current.code) {
      request.current = { code: value, id: crypto.randomUUID() }
      setError('')
      setPending(undefined)
    }
  }

  async function redeem(values: { code: string }) {
    if (sending.current) return
    const code = values.code.trim()
    if (code !== request.current.code) request.current = { code, id: crypto.randomUUID() }
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const result = await rpc<Result>('redeem/redeem.create', {
        code,
        requestId: request.current.id,
      })
      if (result.status === 'redeemed') {
        notify('success', result.message || '兑换成功')
        setCode('')
        request.current = { code: '', id: crypto.randomUUID() }
        setPending(undefined)
      } else {
        setPending(result)
        setPolling(true)
      }
      claims.reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <ResourceBar title="兑换码" refresh={claims.reload} error={claims.error} />
      {error && (
        <MessageBar intent="error" className="portal-notice">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      {pending && (
        <MessageBar intent="info" className="portal-notice">
          <MessageBarBody>{pending.message || '兑换已登记，正在处理'}</MessageBarBody>
        </MessageBar>
      )}
      <div className="section-card">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim()) void redeem({ code })
          }}
        >
          <div className="row-commands">
            <Input
              required
              pattern={'.*\\S.*'}
              value={code}
              onChange={(_, d) => {
                setCode(d.value)
                changeCode(d.value)
              }}
              disabled={busy}
              style={{ width: '100%' }}
              aria-label="兑换码"
              placeholder="输入兑换码"
              autoComplete="off"
              spellCheck={false}
            />

            <Button type="submit" appearance="primary" disabled={busy}>
              兑换
            </Button>
          </div>
        </form>
      </div>
      <ResourceList
        title="兑换记录"
        rows={claims.data ?? []}
        loading={claims.loading}
        pageSize={10}
        empty="还没有兑换记录"
        columns={[
          { key: 'name', label: '名称' },
          {
            key: 'summary',
            label: '兑换内容',
            render: (row) =>
              row.kind === 'balance' ? row.summary + ' ' + currencyName : row.summary,
          },
          {
            key: 'status',
            label: '状态',
            render: (claim) => (
              <>
                <Badge
                  appearance="tint"
                  color={
                    claim.status === 'redeemed' ? 'success' : claim.lastError ? 'warning' : 'brand'
                  }
                >
                  {claim.status === 'redeemed' ? '已兑换' : claim.lastError ? '等待重试' : '处理中'}
                </Badge>
                {claim.lastError && <div className="muted">{claim.lastError}</div>}
              </>
            ),
          },
          {
            key: 'createdAt',
            label: '时间',
            render: (claim) => date(claim.redeemedAt || claim.createdAt),
          },
        ]}
      />
    </>
  )
}
