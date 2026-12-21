import { Field, Input, MessageBar, MessageBarBody, Textarea } from '@fluentui/react-components'
import { useFeedback } from '../components/useFeedback'
import { PanelDialog } from '../components/Feedback'
import { useCurrency } from '../currency'
import { useRef, useState } from 'react'
import { errorText, rpc } from '../api'

export type Method = 'wallet' | 'cash'
function cents(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('金额最多保留两位小数')
  const [whole, fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export default function AffiliateWithdrawal({
  method,
  available,
  onClose,
  onSubmitted,
}: {
  method: Method
  available: number
  onClose: () => void
  onSubmitted: () => void
}) {
  const { money, currencyName, currencySymbol } = useCurrency()
  const { notify } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const wallet = method === 'wallet'
  const minimum = wallet ? 1 : 100
  const requestId = useRef(crypto.randomUUID())
  const sending = useRef(false)
  async function submit(values: { amount: string; payoutAccount?: string }) {
    if (sending.current) return
    let amount: number
    try {
      amount = cents(values.amount)
    } catch (e) {
      setError(errorText(e))
      return
    }
    if (amount < minimum || amount > available) {
      setError(
        wallet
          ? `转入金额需在 0.01 ${currencyName}至可用佣金之间`
          : `申请金额需在 1 ${currencyName}至可用佣金之间`,
      )
      return
    }
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const result = await rpc<{ status: string }>('affiliate/withdrawals.create', {
        amount,
        method,
        requestId: requestId.current,
        ...(method === 'cash' ? { payoutAccount: values.payoutAccount?.trim() } : {}),
      })
      onClose()
      onSubmitted()
      if (wallet && result.status !== 'approved') notify('info', '正在转入余额，请稍后查看')
      else notify('success', wallet ? '已转入余额' : '提现申请已提交，等待审核')
    } catch (e) {
      setError(errorText(e))
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  function changed() {
    requestId.current = crypto.randomUUID()
    setError('')
  }
  return (
    <PanelDialog
      title={wallet ? '转入余额' : '申请提现'}
      close={onClose}
      busy={busy}
      accept={wallet ? '确认转入' : '提交申请'}
      cancel="取消"
      submit={(values) => {
        if (!wallet && !values.payoutAccount?.trim()) {
          setError('请填写收款方式、账户和收款人')
          return
        }
        return submit({ amount: values.amount, payoutAccount: values.payoutAccount })
      }}
    >
      {error && (
        <MessageBar intent="error">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      <dl className="detail-grid">
        <dt>可用佣金</dt>
        <dd>{money(available)}</dd>
        <dt>处理方式</dt>
        <dd>{wallet ? '直接计入账户余额' : '审核通过后安排打款'}</dd>
      </dl>
      <Field required label={(wallet ? '转入金额' : '申请金额') + '（' + currencyName + '）'}>
        <Input
          name="amount"
          type="number"
          disabled={busy}
          required
          onChange={changed}
          defaultValue={(Math.max(0, available) / 100).toFixed(2)}
          contentBefore={currencySymbol}
          min={minimum / 100}
          max={available / 100}
          step={0.01}
        />
      </Field>
      {!wallet && (
        <Field label="收款方式与账户" required>
          <Textarea
            name="payoutAccount"
            required
            disabled={busy}
            onChange={changed}
            rows={3}
            placeholder="支付宝 / 银行卡及收款人"
            maxLength={500}
          />
        </Field>
      )}
    </PanelDialog>
  )
}
