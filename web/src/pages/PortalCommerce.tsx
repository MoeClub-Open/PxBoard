import { useCurrency } from '../currency'
import { useState } from 'react'
import { ResourceList, ResourceBar } from '../components/ResourceList'
import { Button } from '@fluentui/react-components'

import { useNavigate, useSearchParams } from 'react-router-dom'
import { useRpc } from '../api'
import type { Row } from '../api'
import Checkout from './Checkout'
import { availablePeriods, periodLabel } from '../planPeriods'

export function PortalPlans() {
  const { money } = useCurrency()
  const navigate = useNavigate()

  const [query, setQuery] = useSearchParams()
  const plans = useRpc<Row[]>('commerce/plans.list', { scope: 'mine' })
  const [chosen, setChosen] = useState<Row>()
  const requestedPlan = query.get('plan')
  const rows = (plans.data ?? []).filter((row) => availablePeriods(row).length)
  const selected = chosen ?? rows.find((row) => row.id === requestedPlan)
  const missing = requestedPlan && !selected && !plans.loading && !plans.error
  function closeCheckout() {
    setChosen(undefined)
    if (requestedPlan)
      setQuery(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete('plan')
          return next
        },
        { replace: true },
      )
  }
  return (
    <>
      <ResourceBar title="选购套餐" error={plans.error} refresh={plans.reload} />
      {missing && (
        <div role="status" className="page-notice">
          该套餐已下架或不存在{' '}
          <Button size="small" appearance="subtle" onClick={closeCheckout}>
            关闭
          </Button>
        </div>
      )}
      <ResourceList
        title="选购套餐"
        rows={rows}
        loading={plans.loading}
        pageSize={false}
        empty="暂无在售套餐"
        columns={[
          {
            key: 'name',
            label: '套餐',
            render: (row) => (
              <>
                <strong>{row.name}</strong>
                {row.description && <div className="portal-secondary">{row.description}</div>}
              </>
            ),
          },
          {
            key: 'periods',
            label: '购买选项',
            render: (row) =>
              availablePeriods(row).map((p) => (
                <div key={p.id}>
                  {periodLabel(p)} · {money(Number(p.price))}
                </div>
              )),
          },
          {
            key: 'quotaGiB',
            label: '流量',
            render: (row) =>
              row.unlimited ? '不限量' : Number(row.quotaGiB || 0).toLocaleString() + ' GB',
          },
        ]}
        commands={(row) => (
          <Button appearance="primary" size="small" onClick={() => setChosen(row)}>
            选购
          </Button>
        )}
      />
      {selected && (
        <Checkout
          key={selected.id}
          intent={{ plan: selected }}
          onClose={closeCheckout}
          onComplete={() => {
            closeCheckout()
            navigate('/user/subscriptions')
          }}
        />
      )}
    </>
  )
}
