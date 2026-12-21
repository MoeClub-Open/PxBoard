import { useFeedback } from '../components/useFeedback'
import {
  Badge,
  Button,
  Select,
  Switch,
  Checkbox,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Field,
  Input,
  Textarea,
  Drawer,
  DrawerHeader,
  DrawerHeaderTitle,
  DrawerBody,
  DrawerFooter,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components'
import {
  CheckmarkCircle16Regular,
  Delete20Regular,
  Dismiss20Regular,
  ShieldCheckmark16Regular,
} from '@fluentui/react-icons'
import { ResourceBar, ResourceList, type ResourceTabsProps } from '../components/ResourceList'
import { useState } from 'react'
import type { Plugin, Row as RecordRow } from '../api'
import { configurationChanged, errorText, rpc, useRpc } from '../api'
import { useSession } from '../context'

interface Catalog {
  plugins: Plugin[]
  sources: RecordRow[]
  platform: string
}
function installedRelease(installed: Plugin | undefined, candidate: Plugin | undefined) {
  if (
    !installed ||
    !candidate ||
    installed.version !== candidate.version ||
    (installed.versionEpoch || 0) !== (candidate.versionEpoch || 0)
  )
    return false
  const installedBuild = installed.buildRevision || 0
  const candidateBuild = candidate.buildRevision || 0
  return installed.sourceId === candidate.sourceId
    ? installedBuild >= candidateBuild
    : installedBuild === candidateBuild
}
const permissionLabel = (p: string) =>
  ({
    'storage:own': '读写插件自己的数据',
    'users:read': '读取用户基本信息',
    'users:create': '创建普通用户',
  })[p] ||
  (p.startsWith('import:')
    ? `迁移${p.slice(7) === 'users' ? '用户账户和密码' : `${p.slice(7)} 插件的数据`}`
    : p.startsWith('call:')
      ? `调用 ${p.slice(5)} 插件`
      : p.startsWith('emit:')
        ? `发布 ${p.slice(5)} 事件`
        : p)

function PluginName(p: Plugin) {
  return (
    <div className="plugin-name">
      <strong>{p.name}</strong>
      <span>{p.description}</span>
      {p.error && <span className="danger">{p.error}</span>}
    </div>
  )
}
const pluginColumn = { key: 'name', label: '插件', render: PluginName }
const versionColumn = {
  key: 'version',
  label: '版本',
  render: (p: Plugin) => <code>v{p.version}</code>,
}

export function Sources({ tabs }: { tabs?: ResourceTabsProps } = {}) {
  const { notify, prompt } = useFeedback()
  const { data, error, loading, reload } = useRpc<RecordRow[]>('core/sources.list')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  async function save(form: HTMLFormElement) {
    if (busy) return
    const values = Object.fromEntries(new FormData(form))
    setBusy(true)
    try {
      await rpc('core/sources.create', values)
      notify('success', '已添加插件源')
      setOpen(false)
      reload()
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <ResourceBar
        tabs={tabs}
        refresh={reload}
        error={error}
        createLabel="添加插件源"
        onCreate={() => setOpen(true)}
      />
      <ResourceList
        title="插件源"
        rows={data ?? []}
        loading={loading}
        pageSize={false}
        empty="暂无插件源"
        columns={[
          { key: 'name', label: '名称', render: (row) => <strong>{row.name}</strong> },
          { key: 'url', label: '地址' },
          {
            key: 'publicKey',
            label: '发布签名',
            render: (row) => (
              <Badge appearance="tint" color={row.publicKey ? 'success' : 'subtle'}>
                {row.publicKey ? '已固定公钥' : '未设置'}
              </Badge>
            ),
          },
          {
            key: 'enabled',
            label: '启用',
            render: (row) => (
              <Switch
                aria-label={row.name + '插件源'}
                checked={row.enabled}
                onChange={async (_, { checked: enabled }) => {
                  try {
                    await rpc('core/sources.update', { id: row.id, enabled })
                    reload()
                  } catch (e) {
                    notify('error', errorText(e))
                  }
                }}
              />
            ),
          },
          {
            key: 'delete',
            label: '操作',
            render: (row) => (
              <Button
                appearance="subtle"
                aria-label="移除插件源"
                icon={<Delete20Regular />}
                onClick={() =>
                  prompt({
                    title: `移除 ${row.name}？`,
                    content: '已安装的插件和数据会保留。',
                    accept: '移除',
                    cancel: '取消',
                    run: async () => {
                      try {
                        await rpc('core/sources.remove', { id: row.id })
                        reload()
                      } catch (e) {
                        notify('error', errorText(e))
                      }
                    },
                  })
                }
              />
            ),
          },
        ]}
      />
      <Dialog
        open={open}
        onOpenChange={(_, d) => {
          if (!busy) setOpen(d.open)
        }}
      >
        <DialogSurface>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save(e.currentTarget)
            }}
          >
            <DialogBody>
              <DialogTitle>添加插件源</DialogTitle>
              <DialogContent>
                <div className="dialog-fields">
                  <Field label="名称">
                    <Input name="name" placeholder="留空使用插件源名称" />
                  </Field>
                  <Field label="索引地址" required>
                    <Input
                      type="url"
                      name="url"
                      required
                      placeholder="https://plugins.example.com/index.json"
                    />
                  </Field>
                  <Field
                    label="发布公钥"
                    hint="填写插件源提供的 Ed25519 公钥后，安装时会验证发布签名。"
                  >
                    <Textarea name="publicKey" rows={2} resize="vertical" />
                  </Field>
                </div>
              </DialogContent>
              <DialogActions>
                <Button type="submit" appearance="primary" disabled={busy}>
                  {busy ? '正在添加…' : '添加'}
                </Button>
                <Button type="button" disabled={busy} onClick={() => setOpen(false)}>
                  取消
                </Button>
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
    </>
  )
}

function Installed({ tabs }: { tabs: ResourceTabsProps }) {
  const { plugins, refresh } = useSession()
  const { notify, prompt } = useFeedback()
  const { data: catalog, reload: reloadCatalog } = useRpc<Catalog>('core/plugins.catalog')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  async function perform(
    p: Plugin,
    operation: 'enable' | 'disable' | 'restart' | 'remove' | 'update',
  ) {
    setBusy(true)
    try {
      if (operation === 'update')
        await rpc('core/plugins.install', { id: p.id, sourceId: p.sourceId })
      else await rpc('core/plugins.action', { id: p.id, action: operation })
      await refresh()
      configurationChanged()
      notify('success', operation === 'update' ? p.name + ' 已更新' : '操作完成')
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  // Keep the first catalog match, prioritizing the installed source when it is available.
  const candidates = new Map<string, Plugin>()
  const sources = new Map<string, string>(plugins.map((p) => [p.id, p.sourceId]))
  for (const item of catalog?.plugins ?? []) {
    const source = sources.get(item.id)
    const current = candidates.get(item.id)
    if (!current || (source && source === item.sourceId && source !== current.sourceId))
      candidates.set(item.id, item)
  }
  const rows = plugins.filter((p) =>
    `${p.name} ${p.description} ${p.id}`.toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <>
      <ResourceBar
        tabs={tabs}
        placeholder="搜索已安装插件"
        search={search}
        onSearch={setSearch}
        refreshing={refreshing}
        refresh={async () => {
          setRefreshing(true)
          try {
            reloadCatalog()
            await refresh()
          } catch (e) {
            notify('error', errorText(e))
          } finally {
            setRefreshing(false)
          }
        }}
      />
      <ResourceList<Plugin>
        title="已安装插件"
        rows={rows}
        loading={refreshing}
        pageSize={false}
        empty={search ? '没有匹配的插件' : '尚未安装插件'}
        columns={[
          pluginColumn,
          versionColumn,
          {
            key: 'enabled',
            label: '状态',
            render: (p) => (
              <Switch
                aria-label={p.name + '插件'}
                label={p.error ? '异常' : p.enabled ? '运行中' : '已停用'}
                checked={p.enabled}
                disabled={busy}
                onChange={(_, d) => perform(p, d.checked ? 'enable' : 'disable')}
              />
            ),
          },
          {
            key: 'actions',
            label: '操作',
            render: (p) => {
              const candidate = candidates.get(p.id)
              const canUpdate =
                !!candidate &&
                !!candidate.artifacts?.[catalog?.platform || ''] &&
                !installedRelease(p, candidate)
              return (
                <div className="row-commands">
                  {canUpdate && (
                    <Button
                      appearance="primary"
                      size="small"
                      disabled={busy}
                      onClick={() => perform(candidate, 'update')}
                    >
                      更新
                    </Button>
                  )}
                  <Button
                    size="small"
                    disabled={!p.enabled || busy}
                    onClick={() => perform(p, 'restart')}
                  >
                    重启
                  </Button>
                  <Button
                    appearance="subtle"
                    size="small"
                    disabled={busy}
                    aria-label={'卸载' + p.name}
                    icon={<Delete20Regular />}
                    onClick={() =>
                      prompt({
                        title: `卸载 ${p.name}？`,
                        content: '插件数据会保留，重新安装后可以继续使用。',
                        accept: '卸载',
                        cancel: '取消',
                        danger: true,
                        run: () => perform(p, 'remove'),
                      })
                    }
                  />
                </div>
              )
            },
          },
        ]}
      />
    </>
  )
}

function Marketplace({
  tabs,
  onOpenSources,
}: {
  tabs: ResourceTabsProps
  onOpenSources: () => void
}) {
  const { notify } = useFeedback()
  const { plugins, refresh } = useSession()
  const { data, error, loading, reload } = useRpc<Catalog>('core/plugins.catalog')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('全部')
  const [detail, setDetail] = useState<Plugin | null>(null)
  const [trusted, setTrusted] = useState(false)
  const [busy, setBusy] = useState(false)
  const installedById = new Map(plugins.map((p) => [p.id, p]))
  const existing = detail ? installedById.get(detail.id) : undefined
  const isCurrent = installedRelease(existing, detail ?? undefined)
  const categories = [...new Set((data?.plugins || []).map((p) => p.category))]
  const results = (data?.plugins || []).filter(
    (p) =>
      (category === '全部' || p.category === category) &&
      `${p.name}${p.description}`.toLowerCase().includes(search.toLowerCase()),
  )
  async function install() {
    if (!detail || !trusted || busy || isCurrent) return
    setBusy(true)
    try {
      await rpc('core/plugins.install', {
        id: detail.id,
        sourceId: detail.sourceId,
      })
      await refresh()
      configurationChanged()
      setDetail(null)
      notify('success', `${detail.name} 已安装并启用`)
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <ResourceBar
        tabs={tabs}
        search={search}
        onSearch={setSearch}
        placeholder="搜索插件"
        refresh={reload}
        refreshing={loading}
        error={error}
        actions={
          <Select value={category} aria-label="插件分类" onChange={(_, d) => setCategory(d.value)}>
            {['全部', ...categories].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        }
      />
      {data?.sources
        .filter((s) => s.error)
        .map((s) => (
          <MessageBar key={s.id} intent="warning" className="page-notice">
            <MessageBarBody>
              {s.name}：{s.error}
            </MessageBarBody>
          </MessageBar>
        ))}
      <ResourceList<Plugin>
        title="发现插件"
        rows={results}
        rowKey={(p) => p.sourceId + '/' + p.id}
        loading={loading}
        pageSize={false}
        empty={
          data?.sources.length ? (
            '没有匹配的插件'
          ) : (
            <>
              <p>暂无可用插件源</p>
              <Button appearance="primary" onClick={onOpenSources}>
                添加插件源
              </Button>
            </>
          )
        }
        columns={[
          pluginColumn,
          { key: 'category', label: '分类' },
          {
            key: 'sourceName',
            label: '来源',
            render: (p) => (
              <span className="row-commands">
                {p.sourceName}
                {p.signed && <ShieldCheckmark16Regular aria-label="已签名" className="success" />}
              </span>
            ),
          },
          versionColumn,
          {
            key: 'action',
            label: '操作',
            render: (p) => {
              const installed = installedById.get(p.id)
              const supported = !!p.artifacts?.[data?.platform || '']
              const latest = installedRelease(installed, p)
              return (
                <Button
                  size="small"
                  appearance={!latest && installed ? 'primary' : 'secondary'}
                  disabled={!latest && !supported}
                  icon={latest ? <CheckmarkCircle16Regular /> : undefined}
                  onClick={() => {
                    setDetail(p)
                    setTrusted(false)
                  }}
                >
                  {latest ? '已安装' : !supported ? '不支持' : installed ? '更新' : '安装'}
                </Button>
              )
            },
          },
        ]}
      />
      <Drawer
        open={!!detail}
        position="end"
        size="medium"
        className="resource-drawer"
        style={{ width: 'min(100vw,440px)' }}
        onOpenChange={(_, d) => {
          if (!busy && !d.open) setDetail(null)
        }}
      >
        <DrawerHeader>
          <DrawerHeaderTitle
            action={
              <Button
                appearance="subtle"
                disabled={busy}
                icon={<Dismiss20Regular />}
                aria-label="关闭"
                onClick={() => setDetail(null)}
              />
            }
          >
            {detail?.name}
          </DrawerHeaderTitle>
        </DrawerHeader>
        {detail && (
          <>
            <DrawerBody>
              <p>{detail.description}</p>
              <dl className="detail-grid">
                <dt>版本</dt>
                <dd>v{detail.version}</dd>
                <dt>发布者</dt>
                <dd>{detail.author}</dd>
                <dt>来源</dt>
                <dd>{detail.sourceName}</dd>
                <dt>发布签名</dt>
                <dd>{detail.signed ? '安装时验证' : '未设置公钥'}</dd>
                <dt>依赖插件</dt>
                <dd>
                  {Object.entries(detail.dependencies ?? {})
                    .map(([id, version]) => id + ' (' + version.replace(/^>=\d+!/, '>=') + ')')
                    .join('、') || '无'}
                </dd>
                <dt>所需权限</dt>
                <dd>{detail.permissions.map(permissionLabel).join('、') || '无'}</dd>
              </dl>
            </DrawerBody>
            {!isCurrent && (
              <DrawerFooter>
                <div className="dialog-fields">
                  <Checkbox
                    checked={trusted}
                    disabled={busy}
                    onChange={(_, d) => setTrusted(d.checked === true)}
                    label="信任此来源并安装插件及依赖"
                  />
                  <Button appearance="primary" disabled={!trusted || busy} onClick={install}>
                    {busy ? '安装中…' : existing ? '更新并启用' : '安装并启用'}
                  </Button>
                </div>
              </DrawerFooter>
            )}
          </>
        )}
      </Drawer>
    </>
  )
}

export default function Plugins() {
  const [tab, setTab] = useState(new URLSearchParams(location.search).get('tab') || 'market')
  const tabs: ResourceTabsProps = {
    activeKey: tab,
    onChange: setTab,
    items: [
      { key: 'market', label: '发现插件' },
      { key: 'installed', label: '已安装' },
      { key: 'sources', label: '插件源' },
    ],
  }
  return (
    <>
      <div className="page-heading">
        <h1>插件中心</h1>
      </div>
      {tab === 'market' ? (
        <Marketplace tabs={tabs} onOpenSources={() => setTab('sources')} />
      ) : tab === 'installed' ? (
        <Installed tabs={tabs} />
      ) : (
        <Sources tabs={tabs} />
      )}
    </>
  )
}
