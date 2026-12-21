import { QRCodeSVG } from 'qrcode.react'
import { CopyText } from '../components/CopyText'
import { PasswordInput } from '../components/PasswordInput'
import { submitFields } from '../components/formSubmit'
import { useFeedback } from '../components/useFeedback'
import { PanelDialog } from '../components/Feedback'
import { useState } from 'react'
import { Button, Badge, Card, Field, Input, Select } from '@fluentui/react-components'
import { Delete20Regular } from '@fluentui/react-icons'
import {
  ResourceBar,
  ResourceList,
  ResourceTabs,
  type ResourceTabsProps,
} from '../components/ResourceList'
import { errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import { OAuthBindings } from '../components/OAuthButtons'
import ReminderPreferences from '../components/ReminderPreferences'

function Tokens({ tabs }: { tabs: ResourceTabsProps }) {
  const { data, error, loading, reload } = useRpc<Row[]>('core/tokens.list')
  const { notify, prompt } = useFeedback()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  async function create(values: Record<string, string>) {
    setBusy(true)
    try {
      const token = await rpc('core/tokens.create', values)
      setOpen(false)
      reload()
      prompt({
        title: '保存 API 密钥',
        content: (
          <>
            <p>密钥仅显示一次，请妥善保存。</p>
            <CopyText value={token.token} />
          </>
        ),
        accept: '已保存',
      })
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
        createLabel="创建密钥"
        onCreate={() => setOpen(true)}
      />
      <ResourceList
        title="API 密钥"
        loading={loading}
        rows={data ?? []}
        pageSize={false}
        columns={[
          { key: 'name', label: '名称' },
          {
            key: 'scope',
            label: '权限',
            render: (row) => (
              <Badge appearance="tint" color="subtle">
                {row.scope === 'write' ? '读取与写入' : '只读'}
              </Badge>
            ),
          },
          {
            key: 'expiresAt',
            label: '到期时间',
            render: (row) => new Date(row.expiresAt).toLocaleString('zh-CN'),
          },
          {
            key: 'actions',
            label: '操作',
            render: (row) => (
              <Button
                appearance="subtle"
                aria-label="撤销密钥"
                icon={<Delete20Regular />}
                onClick={() =>
                  prompt({
                    title: '撤销此密钥？',
                    content: '使用此密钥的应用将立即失去访问权限。',
                    accept: '撤销',
                    cancel: '取消',
                    run: async () => {
                      try {
                        await rpc('core/tokens.revoke', { id: row.id })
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
      {open && (
        <PanelDialog
          title="创建 API 密钥"
          close={() => setOpen(false)}
          submit={create}
          busy={busy}
          accept="创建"
          cancel="取消"
        >
          <Field label="名称" required>
            <Input name="name" required />
          </Field>
          <Field label="权限">
            <Select name="scope" defaultValue="read">
              <option value="read">只读</option>
              <option value="write">读取与写入</option>
            </Select>
          </Field>
          <p className="muted">有效期为 90 天，访问范围与当前账户相同。</p>
        </PanelDialog>
      )}
    </>
  )
}
function TwoFactorAuth() {
  const { me, refresh } = useSession()
  const { notify } = useFeedback()
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUrl: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function beginSetup() {
    setBusy(true)
    try {
      const res = await rpc<{ secret: string; otpauthUrl: string }>('core/account.mfaSetup')
      setSetupData(res)
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (me.mfaEnabled) {
    return (
      <Card className="settings-card">
        <div className="row-commands" style={{ marginBottom: 12 }}>
          <Badge appearance="tint" color="success">
            已启用
          </Badge>
          <span className="muted">登录和敏感操作需输入 6 位动态验证码</span>
        </div>
        <form
          className="editor-form"
          onSubmit={submitFields(async (values) => {
            setBusy(true)
            try {
              await rpc('core/account.mfaDisable', values)
              await refresh()
              notify('success', '已关闭两步验证')
            } catch (e) {
              notify('error', errorText(e))
            } finally {
              setBusy(false)
            }
          })}
        >
          <Field label="当前登录密码" required>
            <PasswordInput name="password" required autoComplete="current-password" />
          </Field>
          <Field label="动态验证码" required>
            <Input
              name="code"
              minLength={6}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
            />
          </Field>
          <Button className="danger" type="submit" disabled={busy}>
            关闭两步验证
          </Button>
        </form>
      </Card>
    )
  }

  return (
    <Card className="settings-card">
      <div className="row-commands" style={{ marginBottom: 12 }}>
        <Badge color="subtle" appearance="tint">
          未启用
        </Badge>
        <span className="muted">使用身份验证器生成 6 位动态验证码</span>
      </div>
      {!setupData ? (
        <div>
          <Button appearance="primary" onClick={beginSetup} disabled={busy}>
            设置两步验证
          </Button>
        </div>
      ) : (
        <form
          className="editor-form"
          onSubmit={submitFields(async (values) => {
            setBusy(true)
            try {
              await rpc('core/account.mfaEnable', values)
              setSetupData(null)
              await refresh()
              notify('success', '已启用两步验证')
            } catch (e) {
              notify('error', errorText(e))
            } finally {
              setBusy(false)
            }
          })}
        >
          <div className="row-commands">
            <QRCodeSVG marginSize={4} value={setupData.otpauthUrl} size={136} />
            <div style={{ minWidth: 200, flex: 1 }}>
              <span className="muted" style={{ display: 'block', marginBottom: 4 }}>
                使用验证器扫码或手动输入密钥
              </span>
              <CopyText value={setupData.secret} />
              <CopyText value={setupData.otpauthUrl} label="复制导入链接" />
            </div>
          </div>
          <Field label="当前登录密码" required>
            <PasswordInput name="password" required autoComplete="current-password" />
          </Field>
          <Field label="6 位动态验证码" required>
            <Input
              name="code"
              minLength={6}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
            />
          </Field>
          <div className="row-commands">
            <Button appearance="primary" type="submit" disabled={busy}>
              确认启用
            </Button>
            <Button onClick={() => setSetupData(null)} disabled={busy}>
              取消
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
export default function Account() {
  const { me, plugins } = useSession()
  const { notify } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('tokens')
  const hasAccess = plugins.some((plugin) => plugin.id === 'access' && plugin.enabled)
  const hasOAuth = plugins.some((plugin) => plugin.id === 'oauth' && plugin.enabled)
  const tabItems = [
    { key: 'tokens', label: 'API 密钥' },
    ...(hasAccess ? [{ key: 'reminders', label: '邮件提醒' }] : []),
    { key: 'password', label: '登录密码' },
    { key: 'mfa', label: '两步验证' },
    ...(hasOAuth ? [{ key: 'oauth', label: '第三方登录' }] : []),
  ]
  return (
    <>
      <div className="page-heading">
        <h1>我的账户</h1>
      </div>
      <div className="account-summary">
        <div>
          <strong>{me.name || me.email}</strong>
          {me.name && <div className="muted">{me.email}</div>}
        </div>
        <Badge appearance="tint" color={me.mfaEnabled ? 'success' : 'subtle'}>
          两步验证{me.mfaEnabled ? '已启用' : '未启用'}
        </Badge>
      </div>
      {tab === 'tokens' ? (
        <Tokens tabs={{ activeKey: tab, onChange: setTab, items: tabItems }} />
      ) : (
        <>
          <div className="resource-bar">
            <ResourceTabs activeKey={tab} onChange={setTab} items={tabItems} />
          </div>
          {tab === 'reminders' && <ReminderPreferences />}
          {tab === 'password' && (
            <Card className="settings-card">
              <form
                className="editor-form"
                onSubmit={submitFields(async (values) => {
                  setBusy(true)
                  try {
                    await rpc('core/account.changePassword', values)
                    notify('success', '密码已更新，请重新登录')
                    window.location.assign('/login')
                  } catch (e) {
                    notify('error', errorText(e))
                  } finally {
                    setBusy(false)
                  }
                })}
              >
                <Field label="当前密码" required>
                  <PasswordInput name="currentPassword" required autoComplete="current-password" />
                </Field>
                {me.mfaEnabled && (
                  <Field label="动态验证码" required>
                    <Input
                      name="code"
                      minLength={6}
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                    />
                  </Field>
                )}
                <Field label="新密码" required>
                  <PasswordInput
                    name="password"
                    minLength={10}
                    required
                    autoComplete="new-password"
                  />
                </Field>
                <Button appearance="primary" type="submit" disabled={busy}>
                  更新密码
                </Button>
              </form>
            </Card>
          )}
          {tab === 'mfa' && <TwoFactorAuth />}
          {tab === 'oauth' && <OAuthBindings />}
        </>
      )}
    </>
  )
}
