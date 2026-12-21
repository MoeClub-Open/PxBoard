import { CopyText } from '../components/CopyText'
import { useFeedback } from '../components/useFeedback'
import { useCurrency } from '../currency'
import { useRef, useState } from 'react'
import {
  Button,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Field,
  Radio,
  RadioGroup,
  Input,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components'
import { useRpc, errorText, redirectToPayment, rpc } from '../api'
import type { Row } from '../api'
import { date, usePaymentChannels, useWallet } from './portalData'
import { OrderStatus } from './PortalShared'
import { availablePeriods, periodLabel } from '../planPeriods'

type Intent = { plan?: Row; order?: Row; rechargeAmount?: number }
export default function Checkout({
  intent,
  onClose,
  onComplete,
}: {
  intent: Intent
  onClose: () => void
  onComplete: () => void
}) {
  const { notify } = useFeedback()
  const [order, setOrder] = useState<Row | undefined>(intent.order)
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null)
  const [coupon, setCoupon] = useState('')
  const periods = intent.plan ? availablePeriods(intent.plan) : []
  const [periodId, setPeriodId] = useState<string>(String(periods[0]?.id || ''))
  const period = periods.find((item) => item.id === periodId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const working = useRef(false)
  const completed = useRef(false)
  const requestId = useRef(crypto.randomUUID())
  const recharge = intent.rechargeAmount !== undefined || order?.kind === 'recharge'
  const settled = !!order && order.status !== 'pending'
  const wallet = useWallet(!recharge && !settled)
  const channels = usePaymentChannels(!settled)
  const enabledChannels = channels.enabled
  // Quote and create share the same normalized selection. Never submit a previous period's price.
  const selection = { planId: intent.plan?.id, periodId, coupon: coupon.trim() }
  const {
    data: quote,
    loading: quoting,
    error: quoteError,
    reload: retryQuote,
  } = useRpc<Row>(
    !order && !recharge && selection.planId && periodId ? 'commerce/orders.quote' : null,
    selection,
    0,
    300,
  )
  const { money } = useCurrency()
  const breakdown = order || quote
  const amount = Number(
    order?.amount ?? intent.rechargeAmount ?? quote?.amount ?? period?.price ?? 0,
  )
  const defaultMethod = recharge
    ? enabledChannels[0]
      ? String(enabledChannels[0].id)
      : ''
    : amount === 0
      ? 'wallet'
      : !wallet.loading && wallet.balance >= amount
        ? 'wallet'
        : enabledChannels[0]
          ? String(enabledChannels[0].id)
          : !channels.loading
            ? 'wallet'
            : ''
  const method = selectedMethod ?? defaultMethod
  function complete() {
    if (completed.current) return
    completed.current = true
    notify('success', recharge ? '充值已到账' : '支付成功，服务已开通')
    onComplete()
  }
  async function proceed() {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError('')
    try {
      let activeOrder = order
      if (!activeOrder) {
        const body = recharge ? { kind: 'recharge', amount: intent.rechargeAmount } : selection
        activeOrder = await rpc<Row>('commerce/orders.create', {
          ...body,
          requestId: requestId.current,
        })
        setOrder(activeOrder)
      }
      const due = Number(activeOrder.amount ?? 0)
      if (method === 'wallet' || (!recharge && due === 0)) {
        const result = await rpc<Row>('commerce/orders.pay', {
          id: activeOrder.id,
        })
        if (result.status === 'fulfilled') {
          complete()
        } else {
          setOrder(result)
          notify('info', '订单正在处理，可在我的订单查看结果')
        }
      } else {
        const result = await rpc<Row>('payments/checkout', {
          orderId: activeOrder.id,
          channelId: method,
        })
        redirectToPayment(result.redirectUrl)
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  const zeroDue =
    !recharge && (order ? Number(order.amount) === 0 : !!quote && !quoting && amount === 0)
  const insufficient = !zeroDue && method === 'wallet' && !wallet.loading && wallet.balance < amount
  const needsQuote = !order && !recharge
  const canPay =
    zeroDue ||
    (!!method &&
      (method !== 'wallet'
        ? enabledChannels.some((channel) => String(channel.id) === method)
        : !wallet.loading && !wallet.error && !insufficient))
  const disabled = busy || (needsQuote && (!period || quoting || !quote || !!quoteError)) || !canPay
  return (
    <Dialog
      open
      onOpenChange={(_, d) => {
        if (!busy && !d.open) onClose()
      }}
    >
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{recharge ? '余额充值' : '确认购买'}</DialogTitle>
          <DialogContent>
            <div className="dialog-fields">
              {error && (
                <MessageBar intent="error">
                  <MessageBarBody>{error}</MessageBarBody>
                </MessageBar>
              )}
              <dl className="detail-grid">
                <dt>商品</dt>
                <dd>{order?.planName || intent.plan?.name || '余额充值'}</dd>
                {!recharge &&
                  (Number(breakdown?.discount) > 0 || Number(breakdown?.surplusAmount) > 0) && (
                    <>
                      <dt>套餐原价</dt>
                      <dd>{money(Number(breakdown?.originalAmount ?? period?.price ?? amount))}</dd>
                    </>
                  )}
                {Number(breakdown?.discount) > 0 && (
                  <>
                    <dt>优惠减免</dt>
                    <dd>−{money(Number(breakdown?.discount))}</dd>
                  </>
                )}
                {Number(breakdown?.surplusAmount) > 0 && (
                  <>
                    <dt>原套餐剩余价值折抵</dt>
                    <dd>−{money(Number(breakdown?.surplusAmount))}</dd>
                  </>
                )}
                {Number(breakdown?.surplusCredit) > 0 && (
                  <>
                    <dt>折抵余款转入余额</dt>
                    <dd>{money(Number(breakdown?.surplusCredit))}</dd>
                  </>
                )}
                {order && (
                  <>
                    <dt>订单号</dt>
                    <dd>
                      <CopyText value={order.number} />
                    </dd>
                    <dt>状态</dt>
                    <dd>
                      <OrderStatus value={order.status} />
                    </dd>
                    {order.status === 'pending' && order.expiresAt && (
                      <>
                        <dt>支付截止</dt>
                        <dd>{date(order.expiresAt)}</dd>
                      </>
                    )}
                  </>
                )}
                <dt>应付金额</dt>
                <dd aria-live="polite">
                  <strong>{quoting ? '计算中…' : quoteError ? '—' : money(amount)}</strong>
                </dd>
              </dl>
              {breakdown?.purchaseType === 'change' && (
                <MessageBar>
                  <MessageBarBody>
                    新套餐将在支付完成后立即生效，并重新计算期限和流量周期。
                  </MessageBarBody>
                </MessageBar>
              )}
              {needsQuote && (
                <>
                  <Field label="购买选项">
                    <RadioGroup
                      disabled={busy}
                      value={periodId}
                      onChange={(_, d) => {
                        setPeriodId(d.value)
                        requestId.current = crypto.randomUUID()
                      }}
                    >
                      {periods.map((item) => (
                        <Radio
                          key={item.id}
                          value={item.id}
                          label={periodLabel(item) + ' · ' + money(Number(item.price))}
                        />
                      ))}
                    </RadioGroup>
                  </Field>
                  <Field label="优惠码（可选）">
                    <Input
                      value={coupon}
                      disabled={busy}
                      onChange={(_, d) => {
                        setCoupon(d.value)
                        requestId.current = crypto.randomUUID()
                      }}
                    />
                  </Field>
                  {quoteError && (
                    <MessageBar intent="error">
                      <MessageBarBody>
                        {quoteError}{' '}
                        <Button size="small" onClick={retryQuote}>
                          重试
                        </Button>
                      </MessageBarBody>
                    </MessageBar>
                  )}
                </>
              )}
              {!settled && !zeroDue && (
                <>
                  <Field label="支付方式">
                    <RadioGroup
                      value={method}
                      disabled={busy}
                      onChange={(_, d) => setSelectedMethod(d.value)}
                    >
                      {!recharge && (
                        <Radio
                          value="wallet"
                          label={
                            '账户余额 ' +
                            (wallet.loading
                              ? '读取中…'
                              : wallet.error
                                ? '—'
                                : money(wallet.balance))
                          }
                        />
                      )}
                      {enabledChannels.map((channel) => (
                        <Radio key={channel.id} value={String(channel.id)} label={channel.name} />
                      ))}
                    </RadioGroup>
                  </Field>
                  {(channels.error || wallet.error) && (
                    <MessageBar intent="warning">
                      <MessageBarBody>
                        {channels.error || wallet.error}{' '}
                        <Button
                          size="small"
                          onClick={channels.error ? channels.reload : wallet.reload}
                        >
                          重试
                        </Button>
                      </MessageBarBody>
                    </MessageBar>
                  )}
                  {insufficient && !wallet.error && (
                    <MessageBar intent="warning">
                      <MessageBarBody>
                        {enabledChannels.length
                          ? '账户余额不足，请选择在线支付或先充值'
                          : '账户余额不足'}
                      </MessageBarBody>
                    </MessageBar>
                  )}
                  {!enabledChannels.length && !channels.loading && !channels.error && (
                    <span className="muted">本站暂未提供在线支付渠道。</span>
                  )}
                </>
              )}
            </div>
          </DialogContent>
          <DialogActions>
            {!settled && (
              <Button appearance="primary" disabled={disabled} onClick={() => void proceed()}>
                {busy
                  ? '处理中…'
                  : zeroDue
                    ? '立即开通'
                    : method === 'wallet'
                      ? '余额支付'
                      : '立即支付'}
              </Button>
            )}
            <Button onClick={onClose} disabled={busy}>
              {settled ? '关闭' : order ? '稍后支付' : '取消'}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
