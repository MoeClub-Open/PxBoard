import { CopyText } from '../components/CopyText'
import { useFeedback } from '../components/useFeedback'
import { useCurrency } from '../currency'
import { useState } from 'react'
import { Button } from '@fluentui/react-components'
import { useListQuery } from '../components/useListQuery'
import { ResourceBar, ResourceList } from '../components/ResourceList'
import { useNavigate } from 'react-router-dom'
import { errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import Checkout from './Checkout'
import { date } from './portalData'
import { OrderStatus } from './PortalShared'

export function PortalOrders() {
  const { money } = useCurrency()
  const { me, pages } = useSession()
  const navigate = useNavigate()
  const { notify, prompt } = useFeedback()
  const { paging, params, search, onSearch } = useListQuery(true, 10)
  const orders = useRpc<{ items: Row[]; total: number }>(
    'commerce/orders.list',
    { ...params, mine: true },
    10,
  )
  const rows = (orders.data?.items ?? []).filter((row) => row.userId === me.id)
  const actionable = rows.some((row) => ['pending', 'paid'].includes(row.status))
  const [selected, setSelected] = useState<Row>()
  async function cancel(row: Row) {
    try {
      await rpc('commerce/orders.cancel', { id: row.id })
      orders.reload()
      notify('success', '订单已取消')
    } catch (e) {
      notify('error', errorText(e))
    }
  }
  return (
    <>
      <ResourceBar
        title="我的订单"
        placeholder="搜索订单号或套餐"
        search={search}
        onSearch={onSearch}
        refresh={orders.reload}
        error={orders.error}
      />
      <ResourceList
        title="我的订单"
        rows={rows}
        loading={orders.loading}
        paging={{ ...paging, remoteTotal: orders.data?.total ?? 0 }}
        empty={
          search ? (
            '没有匹配的订单'
          ) : (
            <>
              <p>还没有订单</p>
              {pages.has('commerce/plans') && (
                <Button appearance="primary" onClick={() => navigate('/user/plans')}>
                  选购套餐
                </Button>
              )}
            </>
          )
        }
        columns={[
          {
            key: 'number',
            label: '订单',
            render: (row) => (
              <>
                <CopyText value={row.number} />
                <div className="portal-secondary">{row.planName}</div>
              </>
            ),
          },
          { key: 'amount', label: '金额', render: (row) => money(row.amount) },
          { key: 'status', label: '状态', render: (row) => <OrderStatus value={row.status} /> },
          { key: 'createdAt', label: '创建时间', render: (row) => date(row.createdAt) },
          ...(actionable
            ? [
                {
                  key: 'actions',
                  label: '操作',
                  render: (row: Row) =>
                    ['pending', 'paid'].includes(row.status) ? (
                      <div className="row-commands">
                        <Button size="small" appearance="primary" onClick={() => setSelected(row)}>
                          {row.status === 'paid' ? '查看' : '继续支付'}
                        </Button>
                        {row.status === 'pending' && (
                          <Button
                            size="small"
                            onClick={() =>
                              prompt({
                                title: '取消这笔订单？',
                                accept: '取消订单',
                                cancel: '返回',
                                run: () => cancel(row),
                              })
                            }
                          >
                            取消
                          </Button>
                        )}
                      </div>
                    ) : null,
                },
              ]
            : []),
        ]}
      />
      {selected && (
        <Checkout
          key={selected.id}
          intent={{ order: selected }}
          onClose={() => setSelected(undefined)}
          onComplete={() => {
            setSelected(undefined)
            orders.reload()
          }}
        />
      )}
    </>
  )
}
