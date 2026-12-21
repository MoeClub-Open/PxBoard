import { submitFields } from '../components/formSubmit'
import { SetupSteps } from '../components/SetupSteps'
import {
  Button,
  Input,
  Spinner,
  Switch,
  Badge,
  Field,
  MessageBar,
  MessageBarBody,
  Textarea,
} from '@fluentui/react-components'
import { CopyText } from '../components/CopyText'
import { useFeedback } from '../components/useFeedback'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorText, rpc } from '../api'
import type { Plugin, Row, User } from '../api'
import { adminRoot } from '../adminPath'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { availablePeriods } from '../planPeriods'

type Check = { key: string; label: string; ready: boolean; error?: string; path: string }
export default function OnboardingSite({ onReady }: { onReady: () => Promise<void> }) {
  const { notify } = useFeedback()
  const [step, setStep] = useState(1)
  const [settings, setSettings] = useState<Row>()
  const [draft, setDraft] = useState<Row>()
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [checks, setChecks] = useState<Check[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState<Row>()
  const navigate = useNavigate()
  const has = (id: string) => plugins.some((plugin) => plugin.id === id && plugin.enabled)
  useEffect(() => {
    let active = true
    Promise.all([rpc<Row>('core/settings.get'), rpc<Plugin[]>('core/plugins.list')])
      .then(async ([core, installed]) => {
        const enabled = (id: string) =>
          installed.some((plugin) => plugin.id === id && plugin.enabled)
        const [brands, registration] = await Promise.all([
          enabled('branding') ? rpc<Row[]>('branding/settings.list') : Promise.resolve([]),
          enabled('registration') ? rpc<Row[]>('registration/settings.list') : Promise.resolve([]),
        ])
        if (!active) return
        setSettings(core)
        setPlugins(installed)
        setDraft({
          ...brands[0],
          name: brands[0]?.name || core.name || 'PxBoard',
          publicUrl: core.publicUrl || window.location.origin,
          adminPath:
            core.mode === 'business' && core.adminPath === '/admin'
              ? `/manage-${crypto.randomUUID().slice(0, 8)}`
              : core.adminPath,
          registrationEnabled: registration[0]?.enabled !== false,
        })
      })
      .catch((e) => {
        if (active) setError(errorText(e))
      })
    return () => {
      active = false
    }
  }, [])
  async function readiness() {
    const definitions = [
      {
        key: 'nodes',
        label: '接入节点',
        target: 'nodes/nodes.list',
        path: '/p/nodes/nodes',
        ready: (rows: Row[]) => rows.some((row) => row.enabled !== false),
      },
      ...(settings?.mode === 'business'
        ? [
            {
              key: 'commerce',
              label: '上架套餐',
              target: 'commerce/plans.list',
              path: '/p/commerce/plans',
              ready: (rows: Row[]) =>
                rows.some(
                  (row) =>
                    row.enabled &&
                    row.visible !== false &&
                    !row.reviewRequired &&
                    availablePeriods(row).length > 0,
                ),
            },
            {
              key: 'payments',
              label: '配置收款渠道',
              target: 'payments/channels.list',
              path: '/p/payments/payments',
              ready: (rows: Row[]) => rows.some((row) => row.enabled !== false),
            },
            {
              key: 'notifications',
              label: '配置邮件服务',
              target: 'notifications/mail.list',
              path: '/p/notifications/notifications',
              ready: (rows: Row[]) => rows.some((row) => row.enabled && row.host && row.from),
            },
          ]
        : []),
    ].filter((item) => has(item.key))
    const user = await rpc<User>('core/account.me')
    const results = await Promise.allSettled(definitions.map((item) => rpc<Row[]>(item.target)))
    setChecks(
      definitions.map((item, index) => ({
        key: item.key,
        label: item.label,
        path: adminRoot(user) + item.path,
        ready: results[index].status === 'fulfilled' && item.ready(results[index].value),
        error: results[index].status === 'rejected' ? errorText(results[index].reason) : undefined,
      })),
    )
  }
  async function save(values: Row) {
    values = {
      ...draft,
      ...values,
      registrationEnabled: !!values.registrationEnabled,
      indexingEnabled:
        settings?.mode === 'business' ? !!values.indexingEnabled : draft?.indexingEnabled,
    }
    setBusy(true)
    setError('')
    try {
      if (has('branding'))
        await rpc('branding/settings.update', {
          name: values.name,
          heading: values.heading || '',
          introduction: values.introduction || '',
          seoTitle: values.seoTitle || '',
          description: values.description || '',
          indexingEnabled: !!values.indexingEnabled,
        })
      if (has('registration'))
        await rpc('registration/settings.update', {
          enabled: !!values.registrationEnabled,
        })
      setDraft(values)
      await readiness()
      setStep(2)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function finish() {
    if (!draft) return
    setBusy(true)
    setError('')
    try {
      const result = await rpc<Row>('core/onboarding.complete', {
        name: draft.name,
        publicUrl: draft.publicUrl,
        adminPath: draft.adminPath,
      })
      setComplete({ ...result, publicUrl: draft.publicUrl })
      await onReady()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function enter(path: string) {
    const origin = complete?.publicUrl || window.location.origin
    if (origin !== window.location.origin) window.location.assign(origin + path)
    else navigate(path, { replace: true })
  }
  if (complete)
    return (
      <div className="onboarding-page">
        <header className="onboarding-header">
          <Brand />
          <AppearanceButton />
        </header>
        <main className="onboarding-card">
          <h1>基础设置已完成</h1>
          <div className="row-commands">
            <Button appearance="primary" onClick={() => enter('/user')}>
              进入用户前台
            </Button>
            <Button onClick={() => enter(complete.adminPath)}>继续配置服务</Button>
            {settings?.mode === 'business' && (
              <Button as="a" href={complete.publicUrl + '/'} target="_blank">
                查看首页
              </Button>
            )}
          </div>
          <div className="onboarding-admin-url">
            管理地址：
            <CopyText value={complete.publicUrl + complete.adminPath} />
          </div>
        </main>
      </div>
    )
  return (
    <div className="onboarding-page">
      <header className="onboarding-header">
        <Brand />
        <AppearanceButton />
      </header>
      <main className="onboarding-card">
        <div className="page-heading">
          <h1>配置站点</h1>
        </div>
        <SetupSteps step={step} />
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        {!settings ? (
          <Spinner />
        ) : step === 1 ? (
          <form className="editor-form" onSubmit={submitFields(save)}>
            <Field label="站点名称" required>
              <Input name="name" defaultValue={draft?.name ?? ''} required />
            </Field>
            <Field label="公开访问地址" required>
              <Input
                type="url"
                name="publicUrl"
                defaultValue={draft?.publicUrl ?? ''}
                required
                placeholder="https://panel.example.com"
              />
            </Field>
            {settings.mode === 'business' && (
              <>
                <Field label="后台入口路径" required>
                  <Input
                    name="adminPath"
                    defaultValue={draft?.adminPath ?? ''}
                    pattern={'/[a-zA-Z0-9_\\-]{3,64}'}
                    title="请输入单级路径，例如 /manage"
                    required
                    autoComplete="off"
                  />
                </Field>
                {has('branding') && (
                  <>
                    <Field label="首页标题">
                      <Input name="heading" defaultValue={draft?.heading ?? ''} />
                    </Field>
                    <Field label="品牌介绍">
                      <Textarea
                        name="introduction"
                        defaultValue={draft?.introduction ?? ''}
                        rows={3}
                      />
                    </Field>
                    <details>
                      <summary>搜索与分享设置</summary>
                      <div className="dialog-fields">
                        <Field label="搜索与分享标题">
                          <Input name="seoTitle" defaultValue={draft?.seoTitle ?? ''} />
                        </Field>
                        <Field label="搜索与分享摘要">
                          <Textarea
                            name="description"
                            defaultValue={draft?.description ?? ''}
                            rows={2}
                          />
                        </Field>
                        <Switch
                          label="允许搜索引擎收录首页"
                          name="indexingEnabled"
                          defaultChecked={!!draft?.indexingEnabled}
                        />
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
            {has('registration') && (
              <Switch
                label="开放新用户注册"
                name="registrationEnabled"
                defaultChecked={!!draft?.registrationEnabled}
              />
            )}
            <Button appearance="primary" type="submit" disabled={busy}>
              保存并继续
            </Button>
          </form>
        ) : (
          <>
            <div className="table-toolbar">
              <h2>服务配置</h2>
              <Button onClick={() => void readiness().catch((e) => notify('error', errorText(e)))}>
                重新检查
              </Button>
            </div>
            <div className="data-list onboarding-checks">
              {checks.map((item) => (
                <div className="data-row" key={item.key}>
                  <div className="data-row-copy">
                    <div className="row-commands">
                      <strong>{item.label}</strong>
                      <Badge appearance="tint" color={item.ready ? 'success' : 'subtle'}>
                        {item.ready ? '已配置' : '待配置'}
                      </Badge>
                    </div>
                    {item.error && <small className="danger">{item.error}</small>}
                  </div>
                  <Button size="small" as="a" href={item.path} target="_blank">
                    配置
                  </Button>
                </div>
              ))}
            </div>
            <div className="row-commands">
              <Button onClick={() => setStep(1)}>返回修改</Button>
              <Button appearance="primary" disabled={busy} onClick={() => void finish()}>
                完成初始化
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
