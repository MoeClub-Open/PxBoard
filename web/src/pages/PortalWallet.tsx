import { useCurrency } from '../currency'
import { useState } from 'react'
import { Button, MessageBar, MessageBarBody, Input } from '@fluentui/react-components'
import { ResourceBar, ResourceList } from '../components/ResourceList'
import Checkout from './Checkout'
import { date, useWallet, usePaymentChannels } from './portalData'

export function PortalWallet() {
  const { money, currencyName, currencySymbol } = useCurrency()
  const wallet = useWallet()
  const channels = usePaymentChannels()
  const [amount, setAmount] = useState<number | null>(50)
  const [recharge, setRecharge] = useState<number>()
  const canRecharge = channels.enabled.length > 0
  return (
    <>
      <ResourceBar
        title="账户余额"
        error={wallet.error || channels.error}
        refresh={() => {
          wallet.reload()
          channels.reload()
        }}
      />
      <div className="metric-strip">
        <div>
          <span>可用余额</span>
          <strong>{wallet.loading || wallet.error ? '—' : money(wallet.balance)}</strong>
        </div>
        {canRecharge && (
          <div>
            <div className="row-commands">
              <Input
                type="number"
                aria-label={`充值金额（${currencyName}）`}
                contentBefore={currencySymbol}
                min={1}
                step="0.01"
                value={String(amount ?? '')}
                onChange={(_, d) => setAmount(d.value ? Number(d.value) : null)}
              />
              <Button
                appearance="primary"
                disabled={
                  amount === null ||
                  amount < 1 ||
                  !Number.isSafeInteger(Math.round(amount * 100)) ||
                  Math.round(amount * 100) / 100 !== amount
                }
                onClick={() => setRecharge(Math.round(Number(amount) * 100))}
              >
                充值
              </Button>
            </div>
          </div>
        )}
      </div>
      {!canRecharge && !channels.loading && !channels.error && (
        <MessageBar className="portal-notice">
          <MessageBarBody>本站暂未提供在线充值</MessageBarBody>
        </MessageBar>
      )}
      <ResourceList
        title="余额明细"
        rows={wallet.rows}
        loading={wallet.loading}
        pageSize={10}
        empty="暂无余额变动记录"
        columns={[
          {
            key: 'amount',
            label: '变动金额',
            render: (row) => (
              <span className={row.amount < 0 ? 'amount-negative' : 'amount'}>
                {row.amount > 0 ? '+' : ''}
                {money(row.amount)}
              </span>
            ),
          },
          { key: 'reason', label: '说明' },
          { key: 'createdAt', label: '时间', render: (row) => date(row.createdAt) },
        ]}
      />
      {recharge !== undefined && (
        <Checkout
          key={recharge}
          intent={{ rechargeAmount: recharge }}
          onClose={() => setRecharge(undefined)}
          onComplete={() => {
            setRecharge(undefined)
            wallet.reload()
          }}
        />
      )}
    </>
  )
}
