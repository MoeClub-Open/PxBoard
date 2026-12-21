import { submitFields } from '../components/formSubmit'
import { useFeedback } from '../components/useFeedback'
import { PanelDialog } from '../components/Feedback'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Badge,
  Button,
  Input,
  Select,
  Card,
  Field,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components'
import { ResourceBar, ResourceList, ResourceTabs, RowActions } from '../components/ResourceList'
import { useListQuery } from '../components/useListQuery'
import { PasswordInput } from '../components/PasswordInput'
import { configurationChanged, errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import { activityLabel } from '../activity'
import ResourcePage from '../components/ResourcePage'
import { settingsDestinations } from '../settingsDestinations'
import { adminURL } from '../adminPath'

export function Users() {
  const { notify } = useFeedback()
  const { me } = useSession()
  const { search, onSearch, params, paging } = useListQuery(true, 15)
  const { data, loading, error, reload } = useRpc<{ items: Row[]; total: number }>(
    'core/users.list',
    params,
  )
  const [editor, setEditor] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(body: Record<string, string>) {
    // The native form omits disabled controls, so preserve the signed-in administrator's role and state.
    if (editor?.id === me.id) {
      body.role = editor.role
      body.status = editor.status
    }
    setBusy(true)
    try {
      await rpc(
        editor?.id ? 'core/users.update' : 'core/users.create',
        editor?.id ? { ...body, id: editor.id } : body,
      )
      notify('success', '已保存')
      setEditor(null)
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
        title="用户"
        search={search}
        onSearch={onSearch}
        placeholder="搜索邮箱或姓名"
        refresh={reload}
        error={error}
        createLabel="添加用户"
        onCreate={() => setEditor({})}
      />
      <ResourceList
        title="用户"
        loading={loading}
        rows={data?.items ?? []}
        paging={{ ...paging, remoteTotal: data?.total ?? 0 }}
        empty={search ? '没有匹配的用户' : '暂无用户'}
        columns={[
          {
            key: 'email',
            label: '用户',
            render: (u) => (
              <div className="plugin-name">
                <strong>{u.name}</strong>
                <span>{u.email}</span>
              </div>
            ),
          },
          {
            key: 'role',
            label: '角色',
            render: (u) => (u.role === 'admin' ? '管理员' : '普通用户'),
          },
          {
            key: 'status',
            label: '状态',
            render: (u) => (
              <Badge appearance="tint" color={u.status === 'active' ? 'success' : 'danger'}>
                {u.status === 'active' ? '正常' : '已停用'}
              </Badge>
            ),
          },
          {
            key: 'createdAt',
            label: '创建时间',
            render: (u) => new Date(u.createdAt).toLocaleDateString('zh-CN'),
          },
        ]}
        commands={(u) => <RowActions edit={() => setEditor(u)} items={[]} />}
      />
      {editor && (
        <PanelDialog
          title={editor.id ? '编辑用户' : '添加用户'}
          close={() => setEditor(null)}
          submit={submit}
          busy={busy}
          cancel="取消"
        >
          {!editor?.id && (
            <>
              <Field label="姓名">
                <Input name="name" />
              </Field>
              <Field label="邮箱" required>
                <Input name="email" required type="email" />
              </Field>
            </>
          )}
          <Field label={editor?.id ? '新密码（留空保留）' : '登录密码'} required={!editor?.id}>
            <PasswordInput
              name="password"
              minLength={10}
              required={!editor?.id}
              autoComplete="new-password"
            />
          </Field>
          <Field label="角色">
            <Select
              name="role"
              defaultValue={editor.role || 'member'}
              disabled={editor?.id === me.id}
            >
              <option value="member">普通用户</option>
              <option value="admin">管理员</option>
            </Select>
          </Field>
          {editor?.id && (
            <Field label="状态">
              <Select
                name="status"
                defaultValue={editor.status || 'active'}
                disabled={editor.id === me.id}
              >
                <option value="active">正常</option>
                <option value="disabled">停用</option>
              </Select>
            </Field>
          )}
        </PanelDialog>
      )}
    </>
  )
}

export function Settings() {
  const { notify } = useFeedback()
  const { refresh, pages, me } = useSession()
  const { data, loading, error } = useRpc<Row>('core/settings.get')
  // Keep visited settings forms mounted so that switching tabs preserves unsaved edits.
  const [visited, setVisited] = useState(['core'])
  const [busy, setBusy] = useState(false)
  if (loading) return null
  const pluginSettings = [...pages].filter(([id]) => settingsDestinations[id] === '/admin/settings')
  const active = pluginSettings.some(([id]) => id === visited[0]) ? visited[0] : 'core'
  const baseForm = (
    <Card className="settings-card">
      <form
        className="editor-form"
        onSubmit={submitFields(async (body) => {
          setBusy(true)
          try {
            await rpc('core/settings.update', body)
            configurationChanged()
            if (body.adminPath && body.adminPath !== data?.adminPath) {
              window.location.replace(`${body.adminPath}/settings`)
              return
            }
            await refresh()
            notify('success', '已保存')
          } catch (e) {
            notify('error', errorText(e))
          } finally {
            setBusy(false)
          }
        })}
      >
        <Field label="使用方式">
          <div className="row-commands">
            <Badge appearance="tint" color="brand">
              {{ personal: '自用', business: '商业运营' }[String(data?.mode)] || data?.mode}
            </Badge>
            <Link to={adminURL('/admin/mode', me)}>切换使用方式</Link>
          </div>
        </Field>
        <Field label="公开访问地址">
          <Input
            name="publicUrl"
            defaultValue={data?.publicUrl}
            type="url"
            placeholder="https://panel.example.com"
          />
        </Field>
        {me.mode === 'business' && (
          <Field label="后台入口路径" required>
            <Input
              name="adminPath"
              defaultValue={data?.adminPath}
              pattern={'/[a-zA-Z0-9_\\-]{3,64}'}
              title="请输入单级路径，例如 /manage"
              required
              placeholder="/admin"
              autoComplete="off"
            />
          </Field>
        )}
        <Button appearance="primary" type="submit" disabled={busy}>
          保存设置
        </Button>
      </form>
    </Card>
  )
  return (
    <>
      <div className="page-heading">
        <h1>系统设置</h1>
      </div>
      {error && (
        <MessageBar intent="error" className="page-notice">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      {pluginSettings.length > 0 && (
        <div className="resource-bar">
          <ResourceTabs
            activeKey={active}
            onChange={(key) =>
              setVisited((previous) => [key, ...previous.filter((id) => id !== key)])
            }
            items={[
              { key: 'core', label: '基础设置' },
              ...pluginSettings.map(([key, page]) => ({ key, label: page.title })),
            ]}
          />
        </div>
      )}
      <div hidden={active !== 'core'}>{baseForm}</div>
      {pluginSettings.map(
        ([id, page]) =>
          visited.includes(id) && (
            <div key={id} hidden={active !== id}>
              <ResourcePage pluginId={page.pluginId} pageId={page.id} hideHeading />
            </div>
          ),
      )}
    </>
  )
}

export function Activity() {
  const { data, loading, error, reload } = useRpc<Row[]>('core/activity.list')
  const [search, setSearch] = useState('')
  const rows = (data || []).filter((item) =>
    `${item.actor || ''} ${activityLabel(String(item.action || ''))} ${item.target || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )
  return (
    <>
      <ResourceBar
        title="操作记录"
        error={error}
        refresh={reload}
        placeholder="搜索操作或对象"
        search={search}
        onSearch={setSearch}
      />
      <ResourceList
        key={search}
        title="操作记录"
        rows={rows}
        loading={loading}
        pageSize={15}
        columns={[
          {
            key: 'createdAt',
            label: '时间',
            render: (r) => new Date(r.createdAt).toLocaleString('zh-CN'),
          },
          { key: 'actor', label: '操作人' },
          { key: 'action', label: '操作', render: (r) => activityLabel(r.action) },
          { key: 'target', label: '对象' },
        ]}
      />
    </>
  )
}
export function Jobs() {
  const { notify } = useFeedback()
  const { data, loading, error, reload } = useRpc<Row[]>('core/jobs.list')
  const [search, setSearch] = useState('')
  const rows = (data || []).filter((item) =>
    `${item.type || ''} ${item.plugin || ''} ${item.error || ''}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )
  return (
    <>
      <ResourceBar
        title="后台任务"
        error={error}
        refresh={reload}
        placeholder="搜索事件或插件"
        search={search}
        onSearch={setSearch}
      />
      <ResourceList
        key={search}
        title="后台任务"
        rows={rows}
        rowKey={(row) => row.id + '/' + row.plugin}
        loading={loading}
        pageSize={15}
        columns={[
          { key: 'type', label: '事件' },
          { key: 'plugin', label: '插件' },
          { key: 'attempts', label: '重试次数' },
          { key: 'error', label: '错误' },
          {
            key: 'nextAt',
            label: '下次处理',
            render: (r) => new Date(r.nextAt).toLocaleString('zh-CN'),
          },
        ]}
        commands={(row) => (
          <Button
            size="small"
            onClick={async () => {
              try {
                await rpc('core/jobs.retry', { id: row.id })
                notify('success', '已重新加入队列')
                reload()
              } catch (e) {
                notify('error', errorText(e))
              }
            }}
          >
            重试
          </Button>
        )}
      />
    </>
  )
}
