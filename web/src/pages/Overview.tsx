import { activityLabel } from '../activity'
import { useCurrency } from '../currency'
import { ArrowClockwise20Regular } from '@fluentui/react-icons'
import {
  Button,
  Card,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
} from '@fluentui/react-components'
import { Link } from 'react-router-dom'
import { useRpc } from '../api'
import type { Plugin, Row as RecordRow } from '../api'
import { useSession } from '../context'
import { adminURL } from '../adminPath'

function formatStat(value: unknown) {
  if (typeof value === 'number') return value.toLocaleString('zh-CN')
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  }
  return String(value ?? '—')
}
function Summary({ plugin }: { plugin: Plugin }) {
  const { currencyName } = useCurrency()
  const { me, pages } = useSession()
  const { data, loading, error, reload } = useRpc<RecordRow[]>(`${plugin.id}/summary.get`)
  const firstPage = plugin.pages.find((page) => pages.has(plugin.id + '/' + page.id))
  const href = firstPage
    ? adminURL(
        firstPage.shared
          ? `/admin/shared/${encodeURIComponent(firstPage.shared.id)}`
          : `/admin/p/${plugin.id}/${firstPage.id}`,
        me,
      )
    : ''
  return (
    <div className="summary-panel">
      <div className="summary-panel-head">
        {href ? <Link to={href}>{plugin.name}</Link> : plugin.name}
      </div>
      {error ? (
        <span className="danger">
          {error}{' '}
          <Button appearance="subtle" size="small" onClick={reload}>
            重试
          </Button>
        </span>
      ) : loading && !data ? (
        <span className="muted" style={{ fontSize: 12 }}>
          加载中…
        </span>
      ) : (
        <div className="summary-panel-stats">
          {data?.map((m) => {
            const unit = m.unit === '元' ? currencyName : m.unit
            const label = m.label === plugin.name ? '总计' : m.label
            return (
              <div key={m.label}>
                <span>{label}</span>
                <strong>
                  {formatStat(m.value)}
                  {unit ? ` ${unit}` : ''}
                </strong>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
export default function Overview() {
  const { me, plugins, pages, refresh } = useSession()
  const { data, error, reload } = useRpc<RecordRow>('core/overview.get')
  const { data: activity, reload: reloadActivity } = useRpc<RecordRow[]>(
    me.role === 'admin' ? 'core/activity.list' : null,
  )
  const status = plugins.filter((p) => p.error)
  const summaries = plugins.filter(
    (p) => p.enabled && p.summary && p.pages.some((page) => pages.has(p.id + '/' + page.id)),
  )
  return (
    <>
      <div className="page-heading">
        <h1>总览</h1>
        <Button
          appearance="subtle"
          icon={<ArrowClockwise20Regular />}
          onClick={() => {
            reload()
            reloadActivity()
            void refresh().catch(() => {})
          }}
        >
          刷新
        </Button>
      </div>
      {error && (
        <MessageBar intent="error" className="page-notice">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      {status.length > 0 && (
        <MessageBar intent="error" className="page-notice">
          <MessageBarBody>{`${status.length} 个插件运行异常：${status.map((p) => p.name).join('、')}`}</MessageBarBody>
          {me.role === 'admin' && (
            <MessageBarActions>
              <Link to={adminURL('/admin/plugins?tab=installed', me)}>处理</Link>
            </MessageBarActions>
          )}
        </MessageBar>
      )}
      {me.role === 'admin' && (
        <div className="metric-strip">
          <div>
            <span>用户总数</span>
            <strong>
              {typeof data?.users === 'number' ? data.users.toLocaleString('zh-CN') : '—'}
            </strong>
          </div>
          <div>
            <span>运行插件</span>
            <strong>
              <Link to={adminURL('/admin/plugins?tab=installed', me)}>{data?.enabled ?? '—'}</Link>
              <small>/ {data?.plugins ?? 0}</small>
            </strong>
          </div>
          <div>
            <span>待处理任务</span>
            <strong>
              {Number(data?.jobs) > 0 ? (
                <Link to={adminURL('/admin/jobs', me)}>{data?.jobs}</Link>
              ) : (
                (data?.jobs ?? '—')
              )}
            </strong>
          </div>
          <div>
            <span>服务状态</span>
            <strong className={status.length ? 'danger' : undefined}>
              {status.length ? '需处理' : '运行正常'}
              {data?.version ? <small>v{data.version}</small> : null}
            </strong>
          </div>
        </div>
      )}
      {!!summaries.length && (
        <div className="summary-grid">
          {summaries.map((p) => (
            <Summary key={p.id} plugin={p} />
          ))}
        </div>
      )}
      {me.role === 'admin' && (
        <Card>
          <div className="summary-panel-head">
            <h2>最近活动</h2>
            <Link to={adminURL('/admin/activity', me)}>全部</Link>
          </div>
          {activity?.length ? (
            <div className="data-list">
              {activity.slice(0, 8).map((item) => (
                <div className="data-row" key={item.id}>
                  <div className="data-row-copy">
                    <strong>{activityLabel(item.action)}</strong>
                    <small>{item.actor}</small>
                  </div>
                  <span className="muted date-cell">
                    {new Date(item.createdAt).toLocaleTimeString('zh-CN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div role="status" className="surface-empty">
              暂无活动
            </div>
          )}
        </Card>
      )}
    </>
  )
}
