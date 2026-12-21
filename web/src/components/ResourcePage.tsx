import { Copy20Regular, QrCode20Regular } from '@fluentui/react-icons'
import { QRCodeSVG } from 'qrcode.react'
import { CopyText } from './CopyText'
import { useFeedback } from './useFeedback'
import { PanelDialog } from './Feedback'
import { useListQuery } from './useListQuery'
import {
  ResourceList,
  ResourceBar,
  RowActions,
  type ResourceTabsProps,
  type RowCommand,
} from './ResourceList'
import {
  Button,
  type BadgeProps,
  Badge,
  Card,
  Link,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Spinner,
} from '@fluentui/react-components'
import { ResourceDrawer } from './ResourceDrawer'
import { useCurrency } from '../currency'
import { useMemo, useSyncExternalStore, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import type { Action, Field, Resource, Row, View } from '../api'
import {
  absoluteURL,
  configurationChanged,
  errorText,
  pluginResourceTarget,
  redirectToPayment,
  rpc,
  useRpc,
} from '../api'
import { ResourceForm } from './Fields'
import { formValues } from './formValues'
import { ResourceSettings } from './ResourceSettings'
import { useSession } from '../context'
import { useBrandTitle } from '../branding'
import { officialCell } from '../official/fields'
import { resourceLayout } from '../official/presentation'
import { OfficialEditor } from '../official/resourcePresentation'

const statuses: Record<string, [string, BadgeProps['color']]> = {
  active: ['正常', 'success'],
  online: ['在线', 'success'],
  offline: ['离线', 'danger'],
  never: ['未接入', 'subtle'],
  disabled: ['已停用', 'subtle'],
  suspended: ['已暂停', 'danger'],
  draft: ['草稿', 'subtle'],
  running: ['发送中', 'brand'],
  paused: ['已暂停', 'warning'],
  completed: ['已完成', 'success'],
  skipped: ['已跳过', 'subtle'],
  expired: ['已过期', 'subtle'],
  pending: ['待处理', 'warning'],
  paid: ['已支付', 'brand'],
  fulfilled: ['已完成', 'success'],
  credited: ['已折抵', 'subtle'],
  canceled: ['已取消', 'subtle'],
  refunded: ['已退回', 'subtle'],
  refunding: ['退款处理中', 'warning'],
  open: ['待回复', 'warning'],
  answered: ['已回复', 'brand'],
  closed: ['已关闭', 'subtle'],
  sent: ['已发送', 'success'],
  failed: ['发送失败', 'danger'],
  created: ['待预览', 'subtle'],
  preparing: ['预览中', 'brand'],
  ready: ['待提交', 'success'],
  blocked: ['需处理', 'danger'],
  importing: ['导入中', 'brand'],
  committed: ['已导入', 'success'],
  historical: ['历史记录', 'subtle'],
  legacy_pending: ['旧系统待核对', 'warning'],
  unused: ['未使用', 'success'],
  used: ['已兑换', 'subtle'],
  approved: ['已通过', 'success'],
  approving: ['转入中', 'brand'],
  rejected: ['已拒绝', 'danger'],
  available: ['可用', 'success'],
  reversed: ['已撤回', 'subtle'],
  log: ['记录', 'brand'],
  block: ['阻断', 'danger'],
  suspend: ['暂停账户', 'danger'],
}
const labels: Record<string, string> = {
  day: '天',
  month: '月',
  permanent: '长期',
  time: '仅延长时间',
  subscription: '订阅 / 续费',
  traffic: '流量加油包',
  reset: '重置流量',
  wallet: '余额',
  manual: '人工收款',
  online: '在线支付',
  percent: '百分比',
  fixed: '固定金额',
  domain: '域名',
  keyword: '关键词',
  regex: '正则',
  cidr: 'IP 网段',
  protocol: '协议',
}

function Cell({
  pluginId,
  field,
  value,
  row,
  groupNames,
}: {
  pluginId: string
  field: Field
  value: any
  row: Row
  groupNames: Map<string, string>
}) {
  const { money } = useCurrency()
  const { notify } = useFeedback()
  const [open, setOpen] = useState(false)
  if (value === null || value === undefined || value === '') return <span className="muted">—</span>
  const text = String(value)
  if (field.type === 'multiselect' && Array.isArray(value))
    return (
      <span>
        {value
          .map((item) => field.options?.find((option) => option.value === item)?.label || item)
          .join('、') || '—'}
      </span>
    )
  if (field.type === 'select') {
    const option = field.options?.find((item) => String(item.value) === text)
    return <span>{option?.label || text}</span>
  }
  if (field.type === 'groups')
    return (
      <span>
        {text
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean)
          .map((id) => groupNames.get(id) || id)
          .join('、')}
      </span>
    )
  const official = officialCell(pluginId, field, value, money, row)
  if (official !== undefined) return official
  if (field.type === 'money')
    return (
      <span className={Number(value) < 0 ? 'amount-negative' : 'amount'}>
        {money(Number(value))}
      </span>
    )
  if (field.type === 'gib')
    return (
      <span className="amount">
        {Number(value).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}{' '}
        <span className="muted">GB</span>
      </span>
    )
  if (field.type === 'datetime')
    return (
      <span className="date-cell">
        {new Date(value).toLocaleString('zh-CN', { hour12: false })}
      </span>
    )
  if (field.type === 'boolean')
    return (
      <Badge appearance="tint" color={value ? 'success' : 'subtle'}>
        {value ? '是' : '否'}
      </Badge>
    )
  if (field.type === 'status') {
    const status = statuses[text]
    return (
      <Badge appearance="tint" color={status?.[1]}>
        {status?.[0] || text}
      </Badge>
    )
  }
  if (field.type === 'tag') return <Badge appearance="tint">{labels[text] || text}</Badge>
  if (field.type === 'longtext')
    return (
      <>
        <Link onClick={() => setOpen(true)}>查看内容</Link>
        {open && (
          <PanelDialog title={field.label} close={() => setOpen(false)}>
            <div className="text-content">{text}</div>
          </PanelDialog>
        )}
      </>
    )
  if (field.type === 'link' || field.type === 'copy') {
    const link = field.type === 'link' ? absoluteURL(text) : text
    return (
      <div className="row-commands">
        <Button
          size="small"
          appearance="subtle"
          icon={<Copy20Regular />}
          onClick={() =>
            navigator.clipboard
              .writeText(link)
              .then(() => notify('success', '已复制'))
              .catch(() => notify('error', '无法访问剪贴板，请打开内容后手动复制'))
          }
        >
          {field.type === 'link' ? '复制链接' : text.length > 18 ? `${text.slice(0, 10)}…` : text}
        </Button>
        {field.type === 'link' && (
          <Button
            appearance="subtle"
            size="small"
            aria-label={`${field.label}二维码`}
            icon={<QrCode20Regular />}
            onClick={() => setOpen(true)}
          />
        )}
        {open && (
          <PanelDialog title={field.label} close={() => setOpen(false)}>
            <div className="qr-content">
              <QRCodeSVG marginSize={4} value={link} size={220} />
              <CopyText value={link} />
            </div>
          </PanelDialog>
        )}
      </div>
    )
  }
  return <span title={text}>{text}</span>
}

// Resolve option labels once per schema, then reuse the index while typing.
function searchIndex(
  columns: Field[],
  rows: Row[],
  groups: Map<string, string>,
  extra?: (row: Row) => string,
) {
  const readers = columns.map(({ key, type, options }) => {
    const labels = new Map(options?.map((o) => [String(o.value), o.label]))
    return (row: Row) => {
      const raw = String(row[key] ?? '')
      if (type === 'select') return raw + ' ' + (labels.get(raw) ?? '')
      if (type === 'status') return raw + ' ' + (statuses[raw]?.[0] ?? '')
      if (type === 'groups')
        return (
          raw +
          ' ' +
          raw
            .split(',')
            .map((id) => groups.get(id.trim()))
            .join(' ')
        )
      return raw
    }
  })
  return rows.map((row) => {
    const values = readers.map((read) => read(row))
    if (extra) values.push(extra(row))
    return values.join('\n').toLowerCase()
  })
}

function exportCSV(title: string, columns: Field[], rows: Row[], groupNames: Map<string, string>) {
  const escape = (value: any) => {
    let v = String(value ?? '')
    if (/^[=+\-@]/.test(v)) v = `'${v}`
    return `"${v.replaceAll('"', '""')}"`
  }
  const csv =
    '\ufeff' +
    [
      columns.map((c) => escape(c.label)).join(','),
      ...rows.map((row) =>
        columns
          .map((c) =>
            escape(
              c.type === 'groups'
                ? String(row[c.key] || '')
                    .split(',')
                    .map((id) => groupNames.get(id.trim()) || id.trim())
                    .join(', ')
                : c.type === 'select'
                  ? (c.options?.find((item) => String(item.value) === String(row[c.key] ?? ''))
                      ?.label ?? row[c.key])
                  : row[c.key],
            ),
          )
          .join(','),
      ),
    ].join('\r\n')
  const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `${title}.csv`
  a.click()
  URL.revokeObjectURL(href)
}

function SingletonResource({
  resource,
  pluginId,
  pageTitle,
  metrics,
  tabs,
  onChange,
}: {
  resource: Resource
  pluginId: string
  pageTitle?: string
  metrics?: ReactNode
  tabs?: ResourceTabsProps
  onChange?: () => void
}) {
  const { notify } = useFeedback()
  const listCall = pluginResourceTarget(pluginId, resource.endpoint, 'list')
  const { data, loading, error, reload } = useRpc<Row[]>(listCall.target, listCall.input)
  const [busy, setBusy] = useState(false)
  const fields = resource.fields || []
  const row = data?.[0]

  return (
    <section className="resource-section">
      <ResourceBar
        title={pageTitle}
        metrics={metrics}
        tabs={tabs}
        refresh={() => {
          reload()
          onChange?.()
        }}
      />
      {error && (
        <MessageBar intent="error" className="page-notice">
          <MessageBarBody>{error}</MessageBarBody>
          <MessageBarActions>
            <Button onClick={reload}>重试</Button>
          </MessageBarActions>
        </MessageBar>
      )}
      {loading ? (
        <Spinner />
      ) : (
        row && (
          <Card className="settings-card">
            <ResourceForm
              fields={fields}
              row={row}
              pluginId={pluginId}
              busy={busy}
              initial={formValues(fields, row, pluginId)}
              onSave={async (values) => {
                setBusy(true)
                try {
                  const saveCall = pluginResourceTarget(
                    pluginId,
                    resource.endpoint,
                    'update',
                    values,
                  )
                  await rpc(saveCall.target, saveCall.input)
                  configurationChanged()
                  notify('success', '已保存')
                  reload()
                  onChange?.()
                } catch (e) {
                  notify('error', errorText(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Button appearance="primary" type="submit" disabled={busy}>
                {busy ? '正在保存…' : '保存'}
              </Button>
            </ResourceForm>
          </Card>
        )
      )}
    </section>
  )
}

const compactQuery = window.matchMedia('(max-width:767px)')
function watchCompact(listener: () => void) {
  compactQuery.addEventListener('change', listener)
  return () => compactQuery.removeEventListener('change', listener)
}
function ResourceTable({
  resource,
  pluginId,
  pageTitle,
  metrics,
  tabs,
  onChange,
}: {
  resource: Resource
  pluginId: string
  pageTitle?: string
  metrics?: ReactNode
  tabs?: ResourceTabsProps
  onChange: () => void
}) {
  const { notify, prompt } = useFeedback()
  const compact = useSyncExternalStore(watchCompact, () => compactQuery.matches)
  const { page, setPage, search, onSearch, query, params, paging } = useListQuery(
    !!resource.paginated,
  )
  const [filterValues, setFilterValues] = useState<Row>({})
  const listExtra: Row = { ...params }
  for (const field of resource.filters || []) {
    const value = filterValues[field.key]
    if (field.type === 'daterange') {
      if (value?.[0]) listExtra[`${field.key}From`] = value[0]
      if (value?.[1]) listExtra[`${field.key}To`] = value[1]
    } else if (value !== undefined && value !== null && value !== '') {
      listExtra[field.key] = String(value)
    }
  }
  const listCall = pluginResourceTarget(pluginId, resource.endpoint, 'list', listExtra)
  const { data, loading, error, reload } = useRpc<Row[] | { items: Row[]; total: number }>(
    resource.columns.length ? listCall.target : null,
    listCall.input,
    resource.pollIntervalSeconds,
  )
  const groupEndpoint = resource.columns.find((field) => field.type === 'groups')?.optionsEndpoint
  const groupCall = groupEndpoint ? pluginResourceTarget(pluginId, groupEndpoint) : null
  const { data: groups } = useRpc<Row[]>(groupCall?.target || null, groupCall?.input)
  const groupNames = useMemo(
    () => new Map((groups || []).map((group) => [String(group.id), String(group.name)])),
    [groups],
  )
  const [editor, setEditor] = useState<{ row?: Row; action?: Action } | null>(null)
  const [busy, setBusy] = useState(false)
  const fields = editor?.action?.fields || resource.fields || []
  const allRows = useMemo(() => (Array.isArray(data) ? data : data?.items || []), [data])
  const presentation = resourceLayout(pluginId, resource, compact)
  const customEditor = editor && !editor.action ? presentation.editor : undefined
  const needle = resource.paginated ? '' : search.trim().toLowerCase()
  const searching = !!needle
  const index = useMemo(
    () =>
      searching ? searchIndex(resource.columns, allRows, groupNames, presentation.extraSearch) : [],
    [searching, resource.columns, allRows, groupNames, presentation.extraSearch],
  )
  const rows = useMemo(
    () => (needle ? allRows.filter((_, i) => index[i].includes(needle)) : allRows),
    [needle, index, allRows],
  )
  const remoteTotal = resource.paginated && !Array.isArray(data) ? (data?.total ?? 0) : undefined
  function openEditor(row?: Row, action?: Action) {
    setEditor({ row, action })
  }
  function complete(result?: Row, changed = false) {
    if (result?.redirectUrl) {
      redirectToPayment(result.redirectUrl)
      return
    }
    reload()
    onChange()
    setEditor(null)
    if (changed && presentation.refreshWorkspace) configurationChanged()
    if (result?.details)
      prompt({
        title: result.title || '详情',
        content: (
          <div
            className="text-content"
            style={{ maxHeight: '65vh', overflow: 'auto', whiteSpace: 'pre-wrap' }}
          >
            {result.details}
          </div>
        ),
        accept: '关闭',
      })
    else if (result?.token)
      prompt({
        title: '接入凭据',
        content: (
          <>
            <p>{result.identifierLabel || '节点 ID'}</p>
            <CopyText value={String(result.identifier ?? result.nodeId)} />
            <p>接入令牌</p>
            <CopyText value={result.token} />
          </>
        ),
        accept: '已保存',
      })
    else notify('success', result?.message || '操作完成')
  }
  async function runAction(row: Row, action: Action, values: Row = {}) {
    const bind = Object.fromEntries(
      Object.entries(action.bind || {}).map(([key, source]) => [key, row[source]]),
    )
    const call = action.endpoint
      ? pluginResourceTarget(pluginId, action.endpoint, 'create', { ...bind, ...values })
      : pluginResourceTarget(pluginId, resource.endpoint, action.key, {
          id: row.id,
          ...bind,
          ...values,
        })
    setBusy(true)
    try {
      complete(await rpc(call.target, call.input))
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function action(row: Row, a: Action) {
    if (a.fields?.length) openEditor(row, a)
    else if (a.confirm)
      prompt({
        title: a.label,
        content: a.confirm,
        accept: '确定',
        cancel: '取消',
        danger: a.danger,
        run: () => runAction(row, a),
      })
    else void runAction(row, a)
  }
  async function submit(values: Row) {
    if (editor?.action && editor.row) {
      await runAction(editor.row, editor.action, values)
      return
    }
    setBusy(true)
    try {
      const call = pluginResourceTarget(
        pluginId,
        resource.endpoint,
        editor?.row ? 'update' : 'create',
        editor?.row && !resource.singleton ? { ...values, id: editor.row.id } : values,
      )
      complete(await rpc(call.target, call.input), true)
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const hasActions = resource.editable || resource.deletable || resource.actions?.length
  function commands(row: Row) {
    const items: RowCommand[] = (resource.actions || [])
      .filter(
        (a) =>
          !a.when ||
          Object.entries(a.when).every(([key, values]) => values.includes(String(row[key]))),
      )
      .map((a) => ({
        key: 'action/' + a.key,
        label: a.label,
        danger: a.danger,
        run: () => action(row, a),
      }))
    if (resource.deletable)
      items.push({
        key: 'delete',
        label: '删除',
        danger: true,
        run: () =>
          prompt({
            title: '删除' + resource.title + '记录？',
            content: presentation.deleteMessage(row),
            accept: '删除',
            cancel: '取消',
            danger: true,
            run: async () => {
              try {
                const del = pluginResourceTarget(
                  pluginId,
                  resource.endpoint,
                  'delete',
                  resource.singleton ? undefined : { id: row.id },
                )
                await rpc(del.target, del.input)
                if (rows.length === 1 && page > 1) setPage(page - 1)
                complete(undefined, true)
              } catch (e) {
                notify('error', errorText(e))
              }
            },
          }),
      })
    return <RowActions edit={resource.editable ? () => openEditor(row) : undefined} items={items} />
  }
  const editorTitle =
    editor?.action?.label || (editor?.row ? '编辑' + resource.title : resource.createLabel)
  const editorLayout = editor?.action ? '' : presentation.editorClass
  return (
    <section className="resource-section">
      <ResourceBar
        title={pageTitle}
        metrics={metrics}
        tabs={tabs}
        refresh={() => {
          reload()
          onChange()
        }}
        actions={
          resource.settings && (
            <ResourceSettings settings={resource.settings} pluginId={pluginId} onSaved={reload} />
          )
        }
        search={search}
        remote={resource.paginated}
        error={error}
        placeholder={presentation.searchPlaceholder}
        compact={compact}
        onSearch={resource.columns.length ? onSearch : undefined}
        onExport={
          rows.length ? () => exportCSV(resource.title, resource.columns, rows, groupNames) : null
        }
        createLabel={resource.createLabel}
        onCreate={() => openEditor()}
      />
      {!!resource.filters?.length && (
        <ResourceForm
          className="resource-filters"
          fields={resource.filters}
          pluginId={pluginId}
          onFilter={(values) => {
            setFilterValues(values)
            setPage(1)
          }}
        >
          <Button type="reset">清空筛选</Button>
        </ResourceForm>
      )}
      {!!resource.columns.length && (
        <ResourceList
          title={resource.title}
          columns={presentation.columns.map((field) => ({
            key: field.key,
            label: field.label,
            render: (row: Row) => (
              <Cell
                pluginId={pluginId}
                field={field}
                value={row[field.key]}
                row={row}
                groupNames={groupNames}
              />
            ),
          }))}
          rows={rows}
          loading={loading}
          responsive={false}
          sortable={!resource.paginated}
          fit={presentation.fit}
          paging={{ ...paging, remoteTotal }}
          empty={needle || query ? '没有匹配的记录' : resource.empty || '暂无记录'}
          commands={hasActions ? commands : undefined}
        />
      )}
      {customEditor && (
        <OfficialEditor
          kind={customEditor}
          row={editor?.row}
          pluginId={pluginId}
          endpoint={resource.endpoint}
          onClose={() => setEditor(null)}
          onSaved={reload}
        />
      )}
      <ResourceDrawer
        open={!!editor && !customEditor}
        busy={busy}
        title={editorTitle}
        confirm={editor?.action?.label || (editor?.row ? '保存' : resource.createLabel || '确定')}
        layout={editorLayout}
        fields={fields}
        pluginId={pluginId}
        row={editor?.row}
        action={!!editor?.action}
        onClose={() => setEditor(null)}
        onSubmit={submit}
      />
    </section>
  )
}

export default function ResourcePage({
  pluginId: pluginOverride,
  pageId: pageOverride,
  hideHeading = false,
  tabs: externalTabs,
}: {
  pluginId?: string
  pageId?: string
  hideHeading?: boolean
  tabs?: ResourceTabsProps
} = {}) {
  const { currencyName } = useCurrency()
  const params = useParams()
  const pluginId = pluginOverride || params.pluginId
  const pageId = pageOverride || params.pageId
  const { pages } = useSession()
  const [tabState, setTabState] = useState({ scope: '', key: '' })
  const scope = `${pluginId}/${pageId}`
  const activeTab = tabState.scope === scope ? tabState.key : ''
  const setActiveTab = (key: string) => setTabState({ scope, key })
  const page = pages.get(scope)
  const { data, loading, error, reload } = useRpc<View>(
    page && pluginId && pageId ? `${pluginId}/ui.get` : null,
    pageId ? { pageId } : undefined,
  )
  useBrandTitle(data?.title || page?.title || '功能未开放', !hideHeading)
  if (!page || !pluginId)
    return (
      <div role="status" className="surface-empty">
        此功能暂未开放
      </div>
    )
  if (loading && !data)
    return (
      <div className="page-loading">
        <Spinner />
      </div>
    )
  if (error || !data)
    return (
      <MessageBar intent="error">
        <MessageBarBody>{error || '页面不可用'}</MessageBarBody>
        <MessageBarActions>
          <Button onClick={reload}>重试</Button>
        </MessageBarActions>
      </MessageBar>
    )
  const metricsNode = data.metrics?.length ? (
    <div className="metric-pills">
      {data.metrics.map((m) => (
        <span className="metric-pill" key={m.label}>
          <span>{m.label}</span>
          <strong>
            {typeof m.value === 'number' ? m.value.toLocaleString('zh-CN') : m.value}
            {m.unit ? ` ${m.unit === '元' ? currencyName : m.unit}` : ''}
          </strong>
        </span>
      ))}
    </div>
  ) : null
  const renderResource = (
    resource: Resource,
    pageTitle?: string,
    metrics?: ReactNode,
    tabs?: ResourceTabsProps,
  ) =>
    resource.singleton && resource.editable ? (
      <SingletonResource
        key={resource.key}
        resource={resource}
        pluginId={pluginId}
        pageTitle={pageTitle}
        metrics={metrics}
        tabs={tabs}
        onChange={reload}
      />
    ) : (
      <ResourceTable
        key={resource.key}
        resource={resource}
        pluginId={pluginId}
        pageTitle={pageTitle}
        metrics={metrics}
        tabs={tabs}
        onChange={reload}
      />
    )
  if (data.resources.length === 1) {
    return (
      <>
        {externalTabs && !hideHeading && (
          <div className="page-heading">
            <h1>{data.title}</h1>
            {metricsNode}
          </div>
        )}
        {data.notice && (
          <MessageBar intent="info" className="page-notice">
            <MessageBarBody>{data.notice}</MessageBarBody>
          </MessageBar>
        )}
        {renderResource(
          data.resources[0],
          hideHeading || externalTabs ? undefined : data.title,
          externalTabs && !hideHeading ? undefined : metricsNode,
          externalTabs,
        )}
      </>
    )
  }
  const currentResource =
    data.resources.find((resource) => resource.key === activeTab) || data.resources[0]
  const tabs: ResourceTabsProps = {
    activeKey: currentResource.key,
    onChange: setActiveTab,
    items: data.resources.map((resource) => ({
      key: resource.key,
      label: resource.title,
    })),
  }
  return (
    <>
      {!hideHeading && (
        <div className="page-heading">
          <h1>{data.title}</h1>
          {metricsNode}
        </div>
      )}
      {data.notice && (
        <MessageBar intent="info" className="page-notice">
          <MessageBarBody>{data.notice}</MessageBarBody>
        </MessageBar>
      )}
      {renderResource(currentResource, undefined, hideHeading ? metricsNode : undefined, tabs)}
    </>
  )
}
