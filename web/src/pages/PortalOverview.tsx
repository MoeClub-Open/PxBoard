import { useNavigate } from 'react-router-dom'
import {
  Badge,
  Button,
  Spinner,
  Card,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  ProgressBar,
} from '@fluentui/react-components'
import { ArrowClockwise20Regular } from '@fluentui/react-icons'
import { useCurrency } from '../currency'
import { useRpc, type Row } from '../api'
import { useSession } from '../context'
import { date, useWallet } from './portalData'
import { PortalAnnouncements } from './PortalHelp'

export default function PortalOverview() {
  const { money } = useCurrency()
  const { me, pages } = useSession()
  const navigate = useNavigate()
  const business = me.mode === 'business' && pages.has('commerce/plans')
  const hasWallet = me.mode === 'business' && pages.has('commerce/wallet')
  const redeem = pages.has('redeem/redeem')
  const action = business ? (
    <Button appearance="primary" onClick={() => navigate('/user/plans')}>
      选购套餐
    </Button>
  ) : redeem ? (
    <Button appearance="primary" onClick={() => navigate('/user/redeem')}>
      兑换码
    </Button>
  ) : null
  const accounts = useRpc<Row[]>(
    pages.has('access/accounts') ? 'access/accounts.list' : null,
    { mine: true },
    5,
  )
  const wallet = useWallet(hasWallet)
  const account = accounts.data?.find((row) => row.userId === me.id)
  const expired = account?.expiresAt && new Date(account.expiresAt).getTime() < Date.now()
  const exhausted =
    account && !account.unlimited && Number(account.usedGiB) >= Number(account.quotaGiB)
  const state = !account
    ? '未开通'
    : account.status === 'suspended'
      ? '已暂停'
      : expired
        ? '已到期'
        : exhausted
          ? '流量已用完'
          : account.effective
            ? '可用'
            : '暂不可用'
  const quota = Number(account?.quotaGiB || 0),
    used = Number(account?.usedGiB || 0)
  return (
    <>
      <div className="page-heading">
        <h1>我的服务</h1>
        <div className="row-commands">
          {account && (
            <Badge appearance="tint" color={account.effective ? 'success' : 'warning'}>
              {state}
            </Badge>
          )}
          <Button appearance="subtle" icon={<ArrowClockwise20Regular />} onClick={accounts.reload}>
            刷新
          </Button>
        </div>
      </div>
      {accounts.error && (
        <MessageBar intent="error" className="portal-notice">
          <MessageBarBody>{accounts.error}</MessageBarBody>
          <MessageBarActions>
            <Button onClick={accounts.reload}>重试</Button>
          </MessageBarActions>
        </MessageBar>
      )}
      {accounts.loading ? (
        <div className="page-loading">
          <Spinner size="small" />
        </div>
      ) : accounts.error ? null : account ? (
        <>
          <div className="metric-strip">
            <div>
              <span>到期时间</span>
              <strong>{date(account.expiresAt)}</strong>
            </div>
            <div>
              <span>剩余流量</span>
              <strong>
                {account.unlimited
                  ? '不限量'
                  : `${Math.max(0, quota - used).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} GB`}
              </strong>
            </div>
            {hasWallet && (
              <div>
                <span>账户余额</span>
                <strong>
                  {wallet.loading ? '—' : wallet.error ? '读取失败' : money(wallet.balance)}
                </strong>
              </div>
            )}
          </div>
          <Card className="section-card">
            <div className="summary-panel-head">
              <h2>本周期流量</h2>
              <span className="muted" style={{ fontSize: 12 }}>
                已使用 {used.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} GB
                {!account.unlimited && ` / ${quota.toLocaleString()} GB`}
              </span>
            </div>
            {account.unlimited ? (
              <span className="muted">当前套餐不限制流量额度</span>
            ) : (
              <ProgressBar
                aria-label="流量使用比例"
                max={100}
                value={quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 100}
                color={exhausted ? 'error' : 'brand'}
              />
            )}
          </Card>
          {!account.effective && (
            <MessageBar className="portal-notice" intent="warning">
              <MessageBarBody>
                <MessageBarTitle>{state}</MessageBarTitle>
                {account.status === 'suspended'
                  ? '请联系工作人员处理账户状态。'
                  : business
                    ? '购买或续费后，可在“我的订阅”获取连接。'
                    : redeem
                      ? '可使用兑换码获取访问权限，或联系管理员。'
                      : '请联系管理员检查访问权限。'}
              </MessageBarBody>
              {account.status !== 'suspended' && action && (
                <MessageBarActions>{action}</MessageBarActions>
              )}
            </MessageBar>
          )}
        </>
      ) : (
        <div className="surface-empty">
          <p>
            {business
              ? '还没有开通服务'
              : redeem
                ? '输入兑换码后即可获取访问权限'
                : '尚未分配访问权限'}
          </p>
          {action}
        </div>
      )}
      {pages.has('support/content') && <PortalAnnouncements />}
    </>
  )
}
