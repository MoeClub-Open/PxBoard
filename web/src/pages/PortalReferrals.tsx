import { CopyText } from '../components/CopyText'
import { useFeedback } from '../components/useFeedback'
import { useCurrency } from '../currency'
import { useState } from 'react'
import { Badge, Button, Field, Input, type BadgeProps } from '@fluentui/react-components'
import { Copy20Regular } from '@fluentui/react-icons'
import {
  ResourceBar,
  ResourceList,
  ResourceTabs,
  type ListColumn,
} from '../components/ResourceList'
import { absoluteURL, errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import { date } from './portalData'
import AffiliateWithdrawal from './AffiliateWithdrawal'
import type { Method } from './AffiliateWithdrawal'

type Summary = {
  availableAmount: number
  pendingAmount: number
  totalAmount: number
  invitedCount: number
  commissionPercent: number
  commissionHoldDays: number
  commissionMode: 'firstPurchase' | 'recurring'
  referralPath: string
}
const commissionStates: Record<string, [string, BadgeProps['color']]> = {
  pending: ['冻结中', 'warning'],
  available: ['可结算', 'success'],
  reversed: ['已撤回', 'subtle'],
  historical: ['历史记录', 'subtle'],
}
function CommissionStatus({ value }: { value: string }) {
  const status = commissionStates[value]
  return (
    <Badge appearance="tint" color={status?.[1]}>
      {status?.[0] || value}
    </Badge>
  )
}
function WithdrawalStatus({ row }: { row: Row }) {
  const states: Record<string, [string, BadgeProps['color']]> = {
    pending: row.method === 'wallet' ? ['待转入', 'warning'] : ['待审核', 'warning'],
    approving: ['转入中', 'brand'],
    approved: row.method === 'wallet' ? ['已入余额', 'success'] : ['待打款', 'brand'],
    paid: ['已打款', 'success'],
    rejected: ['已拒绝', 'subtle'],
    canceled: ['已撤回', 'subtle'],
  }
  const state = states[row.status]
  return (
    <Badge appearance="tint" color={state?.[1]}>
      {state?.[0] || row.status}
    </Badge>
  )
}
export default function PortalReferrals() {
  const { money } = useCurrency()
  const { me } = useSession()
  const { notify, prompt } = useFeedback()
  const [tab, setTab] = useState('commissions')
  const summary = useRpc<Summary>('affiliate/summary.get', undefined, 15)
  // Only poll the visible ledger. The request key isolates the two record types.
  const commissions = tab === 'commissions'
  const records = useRpc<Row[]>(
    commissions ? 'affiliate/commissions.list' : 'affiliate/withdrawals.list',
    { mine: true },
    15,
  )
  const rows = (records.data ?? []).filter((row) => row.userId === me.id)
  const [method, setMethod] = useState<Method>()
  const [processing, setProcessing] = useState(false)
  const available = Number(summary.data?.availableAmount || 0)
  const referralURL = absoluteURL(
    summary.data?.referralPath || `/register?ref=${encodeURIComponent(me.id)}`,
  )
  function refresh() {
    summary.reload()
    records.reload()
  }
  async function cancel(row: Row) {
    setProcessing(true)
    try {
      await rpc('affiliate/withdrawals.cancel', { id: row.id })
      refresh()
      notify('success', '申请已撤回')
    } catch (e) {
      notify('error', errorText(e))
      throw e
    } finally {
      setProcessing(false)
    }
  }
  async function transfer(row: Row) {
    setProcessing(true)
    try {
      const result = await rpc<Row>('affiliate/withdrawals.transfer', { id: row.id })
      refresh()
      if (result.status === 'approved') notify('success', '已转入余额')
      else notify('info', '正在转入余额，请稍后查看')
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setProcessing(false)
    }
  }
  const columns: ListColumn[] = commissions
    ? [
        {
          key: 'orderId',
          label: '订单',
          render: (row) => (row.orderId ? <CopyText value={row.orderId} /> : '—'),
        },
        { key: 'amount', label: '佣金', render: (row) => money(row.amount) },
        { key: 'status', label: '状态', render: (row) => <CommissionStatus value={row.status} /> },
        {
          key: 'availableAt',
          label: '可用时间',
          render: (row) => (row.availableAt ? date(row.availableAt) : '—'),
        },
        {
          key: 'createdAt',
          label: '产生时间',
          render: (row) => (row.createdAt ? date(row.createdAt) : '—'),
        },
      ]
    : [
        { key: 'amount', label: '金额', render: (row) => money(row.amount) },
        {
          key: 'method',
          label: '方式',
          render: (row) => (row.method === 'cash' ? '现金提现' : '转入余额'),
        },
        { key: 'status', label: '状态', render: (row) => <WithdrawalStatus row={row} /> },
        { key: 'payoutAccount', label: '收款账户', render: (row) => row.payoutAccount || '—' },
        { key: 'createdAt', label: '提交时间', render: (row) => date(row.createdAt) },
        {
          key: 'reference',
          label: '流水号',
          render: (row) => (row.reference ? <CopyText value={row.reference} /> : '—'),
        },
      ]
  if (!commissions && rows.some((row) => row.status === 'pending')) {
    columns.push({
      key: 'actions',
      label: '操作',
      render: (row) => {
        if (row.status !== 'pending') return null
        if (row.method === 'wallet')
          return (
            <Button size="small" disabled={processing} onClick={() => transfer(row)}>
              转入余额
            </Button>
          )
        if (row.method === 'cash')
          return (
            <Button
              size="small"
              disabled={processing}
              onClick={() =>
                prompt({
                  title: '撤回这笔提现申请？',
                  accept: '撤回申请',
                  cancel: '返回',
                  run: () => cancel(row),
                })
              }
            >
              撤回
            </Button>
          )
        return null
      },
    })
  }
  return (
    <>
      <ResourceBar
        title="推广返佣"
        refresh={refresh}
        error={summary.error || records.error}
        actions={
          <>
            <Button disabled={available < 1 || summary.loading} onClick={() => setMethod('wallet')}>
              转入余额
            </Button>
            <Button
              appearance="primary"
              disabled={available < 100 || summary.loading}
              onClick={() => setMethod('cash')}
            >
              申请提现
            </Button>
          </>
        }
      />
      <Field
        className="page-notice"
        label="推广链接"
        hint={
          summary.data && (
            <>
              {summary.data.commissionMode === 'firstPurchase' ? '首单返佣' : '持续返佣'}{' '}
              {summary.data.commissionPercent}% · 冻结 {summary.data.commissionHoldDays} 天
            </>
          )
        }
      >
        <Input
          id="affiliate-link"
          value={referralURL}
          readOnly
          contentAfter={
            <Button
              appearance="transparent"
              size="small"
              icon={<Copy20Regular />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(referralURL)
                  notify('success', '链接已复制')
                } catch {
                  notify('error', '复制失败，请手动复制链接')
                }
              }}
            >
              复制链接
            </Button>
          }
        />
      </Field>
      <div className="metric-strip">
        <div>
          <span>可用佣金</span>
          <strong>{summary.data ? money(summary.data.availableAmount) : '—'}</strong>
        </div>
        <div>
          <span>冻结佣金</span>
          <strong>{summary.data ? money(summary.data.pendingAmount) : '—'}</strong>
        </div>
        <div>
          <span>累计佣金</span>
          <strong>{summary.data ? money(summary.data.totalAmount) : '—'}</strong>
        </div>
        <div>
          <span>邀请人数</span>
          <strong>
            {summary.data ? Number(summary.data.invitedCount).toLocaleString('zh-CN') : '—'}
          </strong>
        </div>
      </div>
      <div className="resource-bar">
        <ResourceTabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'commissions', label: '佣金记录' },
            { key: 'withdrawals', label: '结算记录' },
          ]}
        />
      </div>
      <ResourceList
        key={tab}
        rows={rows}
        columns={columns}
        title={commissions ? '佣金记录' : '结算记录'}
        loading={records.loading}
        pageSize={10}
        empty={commissions ? '暂时没有返佣记录' : '还没有结算记录'}
      />
      {method && (
        <AffiliateWithdrawal
          method={method}
          available={available}
          onClose={() => setMethod(undefined)}
          onSubmitted={refresh}
        />
      )}
    </>
  )
}
