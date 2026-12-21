import { ArrowClockwise20Regular, CheckmarkCircle20Regular } from '@fluentui/react-icons'
import { SetupSteps } from '../components/SetupSteps'
import {
  Button,
  Input,
  Radio,
  Select,
  Spinner,
  Badge,
  Field,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  ProgressBar,
  RadioGroup,
} from '@fluentui/react-components'
import { useFeedback } from '../components/useFeedback'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorText, rpc } from '../api'
import type { Row, User } from '../api'
import { adminRoot } from '../adminPath'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { useSession } from '../context'
import OnboardingSite from './OnboardingSite'
import { useBrandTitle } from '../branding'

interface ModeState {
  mode: string
  requestedMode: string
  phase: 'needs_install' | 'installing' | 'ready' | 'failed'
  sourceUrl: string
  sourceId?: string
  plugins: {
    id: string
    name?: string
    status: 'pending' | 'installing' | 'installed' | 'ready' | 'failed'
    error?: string
  }[]
  error?: string
  message?: string
}

const modes = [
  { value: 'personal', label: '自用' },
  { value: 'business', label: '商业运营' },
]
const pluginNames: Record<string, string> = {
  access: '访问账户',
  nodes: '节点管理',
  subscriptions: '订阅',
  branding: '站点品牌',
  registration: '用户注册',
  redeem: '兑换码',
  affiliate: '推广返佣',
  commerce: '商业运营',
  payments: '支付',
  audit: '流量审计',
  support: '用户服务',
  notifications: '邮件通知',
}
const statusLabels = {
  installing: ['安装中', 'brand'],
  pending: ['等待安装', 'subtle'],
  installed: ['正在启用', 'brand'],
  ready: ['已就绪', 'success'],
  failed: ['安装失败', 'danger'],
} as const

export default function ModeSetup({
  onReady,
  initialMode,
  onboarding = false,
}: {
  onReady: () => Promise<void>
  initialMode?: string
  onboarding?: boolean
}) {
  useBrandTitle(onboarding ? '初始化' : '使用方式')
  const { me } = useSession()
  const readyCallback = useRef(onReady)
  useEffect(() => {
    readyCallback.current = onReady
  }, [onReady])
  const [state, setState] = useState<ModeState>()
  const [sources, setSources] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState(initialMode || 'personal')
  const [sourceId, setSourceId] = useState('custom')
  const [sourceUrl, setSourceUrl] = useState('')
  const { notify } = useFeedback()
  const navigate = useNavigate()
  const load = useCallback(async () => {
    const result = await rpc<ModeState>('core/mode.get')
    setState(result)
    setError('')
    setSourceUrl((old) => old || result.sourceUrl)
    return result
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([rpc<ModeState>('core/mode.get'), rpc<Row[]>('core/sources.list')])
      .then(([result, registered]) => {
        if (!active) return
        setState(result)
        setSources(registered.filter((source) => source.enabled))
        const values = {
          mode: initialMode || result.requestedMode || result.mode,
          sourceId: registered.some((source) => source.id === result.sourceId && source.enabled)
            ? result.sourceId
            : 'custom',
          sourceUrl: result.sourceUrl,
        }
        setMode(values.mode)
        setSourceId(values.sourceId || 'custom')
        setSourceUrl(values.sourceUrl || '')
        if (result.phase === 'needs_install') void install(values)
      })
      .catch((e) => {
        if (active) setError(errorText(e))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [initialMode])

  useEffect(() => {
    if (state?.phase !== 'installing') return
    const timer = window.setInterval(() => {
      void load().catch((e) => setError(errorText(e)))
    }, 1500)
    return () => window.clearInterval(timer)
  }, [state?.phase, load])

  useEffect(() => {
    if (onboarding && state?.phase === 'ready')
      void readyCallback.current().catch((e) => setError(errorText(e)))
  }, [onboarding, state?.phase])

  async function install(values: Row) {
    setBusy(true)
    setError('')
    try {
      const body =
        values.sourceId === 'custom'
          ? { mode: values.mode, sourceUrl: values.sourceUrl }
          : { mode: values.mode, sourceId: values.sourceId }
      setState(await rpc<ModeState>('core/mode.apply', body))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function enter(path: string) {
    setBusy(true)
    try {
      await onReady()
      const target = path === 'admin' ? adminRoot(await rpc<User>('core/account.me')) : path
      navigate(target, { replace: true })
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading)
    return (
      <div className="onboarding-page">
        <header className="onboarding-header">
          <Brand />
          <AppearanceButton />
        </header>
        <main className="onboarding-card">
          <div className="page-loading">
            <Spinner />
          </div>
        </main>
      </div>
    )
  const installing = state?.phase === 'installing'
  const sameSource =
    sourceId === 'custom' ? sourceUrl === state?.sourceUrl : sourceId === state?.sourceId
  const ready = state?.phase === 'ready' && state.mode === mode && sameSource
  const completed = state?.plugins.filter((plugin) => plugin.status === 'ready').length || 0
  const total = state?.plugins.length || 0

  if (onboarding && state?.phase === 'ready') return <OnboardingSite onReady={onReady} />
  return (
    <div className="onboarding-page">
      <header className="onboarding-header">
        {onboarding ? (
          <Brand />
        ) : (
          <Link to={adminRoot(me)}>
            <Brand />
          </Link>
        )}
        <AppearanceButton />
      </header>
      <main className="onboarding-card">
        <div className="page-heading">
          <h1>{onboarding ? '安装所选功能' : '使用方式与功能安装'}</h1>
        </div>
        {onboarding && <SetupSteps step={0} />}
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
            <MessageBarActions>
              <Button onClick={() => void load().catch((e) => setError(errorText(e)))}>
                重试连接
              </Button>
            </MessageBarActions>
          </MessageBar>
        )}
        {state?.phase === 'failed' && (
          <MessageBar intent="error">
            <MessageBarBody>
              <MessageBarTitle>功能安装未完成</MessageBarTitle>
              {state.error || state.message}
            </MessageBarBody>
          </MessageBar>
        )}
        <form
          className="editor-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ready && !busy && !installing) void install({ mode, sourceId, sourceUrl })
          }}
        >
          <Field label="使用方式" required>
            <RadioGroup
              layout="horizontal"
              value={mode}
              disabled={installing || busy}
              onChange={(_, d) => setMode(d.value)}
            >
              {modes.map((m) => (
                <Radio key={m.value} {...m} />
              ))}
            </RadioGroup>
          </Field>
          <details>
            <summary>插件源设置</summary>
            <div className="dialog-fields">
              {!!sources.length && (
                <Field label="插件源">
                  <Select
                    value={sourceId}
                    disabled={installing || busy}
                    onChange={(_, d) => setSourceId(d.value)}
                  >
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    <option value="custom">使用其他插件源</option>
                  </Select>
                </Field>
              )}
              {sourceId === 'custom' && (
                <Field required label="插件源地址">
                  <Input
                    type="url"
                    required
                    disabled={installing || busy}
                    placeholder="https://plugins.example.com/index.json"
                    value={sourceUrl}
                    onChange={(_, d) => setSourceUrl(d.value)}
                  />
                </Field>
              )}
            </div>
          </details>
          {!ready && (
            <Button
              appearance="primary"
              type="submit"
              disabled={busy || installing}
              icon={state?.phase === 'failed' ? <ArrowClockwise20Regular /> : undefined}
            >
              {installing ? '正在安装功能' : state?.phase === 'failed' ? '重新安装' : '安装并启用'}
            </Button>
          )}
        </form>
        {!!total && (
          <section className="resource-section" style={{ marginTop: 16 }}>
            <div className="table-toolbar">
              <h2>{installing ? '正在安装' : '安装结果'}</h2>
              <span className="muted">
                {completed} / {total} 已就绪
              </span>
            </div>
            <ProgressBar
              aria-label="安装进度"
              max={total}
              value={completed}
              color={state?.phase === 'failed' ? 'error' : ready ? 'success' : 'brand'}
            />
            <div className="data-list">
              {state?.plugins.map((plugin) => (
                <div className="data-row" key={plugin.id}>
                  <div className="row-commands">
                    {plugin.status === 'ready' ? (
                      <CheckmarkCircle20Regular className="success" />
                    ) : plugin.status === 'installed' || plugin.status === 'installing' ? (
                      <Spinner size="tiny" />
                    ) : null}
                    <span>{plugin.name || pluginNames[plugin.id] || plugin.id}</span>
                  </div>
                  <div className="row-commands">
                    {plugin.error && <span className="danger">{plugin.error}</span>}
                    <Badge appearance="tint" color={statusLabels[plugin.status][1]}>
                      {statusLabels[plugin.status][0]}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {ready && (
          <div className="row-commands" style={{ marginTop: 16 }}>
            <Button appearance="primary" disabled={busy} onClick={() => void enter('/user')}>
              进入用户前台
            </Button>
            <Button onClick={() => void enter('admin')}>配置站点</Button>
          </div>
        )}
      </main>
    </div>
  )
}
