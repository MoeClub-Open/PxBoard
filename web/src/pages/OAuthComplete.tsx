import {
  Button,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Spinner,
} from '@fluentui/react-components'
import { PasswordInput } from '../components/PasswordInput'
import { submitFields } from '../components/formSubmit'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { oauthFlowKey } from '../components/OAuthButtons'
import type { OAuthFlow } from '../components/OAuthButtons'
import { ApiError, errorText, rpc } from '../api'
import type { User } from '../api'
import { loginDestination } from '../adminPath'
import { oauthDestination } from '../nativeAuthorization'

export default function OAuthComplete({ onLogin }: { onLogin: () => Promise<User> }) {
  const navigate = useNavigate()
  const started = useRef(false)
  const completed = useRef<{ redirectPath: string } | null>(null)
  const [callback] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    let flow: OAuthFlow | null = null
    try {
      flow = JSON.parse(sessionStorage.getItem(oauthFlowKey) || 'null')
    } catch {}
    return {
      ticket: query.get('ticket'),
      mode: query.get('mode') || 'login',
      nativeClient: query.get('native') === '1',
      error: query.get('error'),
      flow,
    }
  })
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [mfa, setMfa] = useState(false)
  const [nativeDone, setNativeDone] = useState(false)
  const [registration, setRegistration] = useState<{
    providerName: string
    displayName: string
    expiresAt: string
  } | null>(null)
  const loginTicket = useRef(callback.mode === 'login' ? callback.ticket : null)
  function validCallback() {
    const { ticket, flow } = callback
    return (
      !callback.error &&
      !!ticket &&
      !!flow &&
      flow.purpose === (callback.mode === 'register' ? 'login' : callback.mode)
    )
  }
  async function complete(code?: string) {
    const { ticket, flow } = callback
    if (!validCallback() || !flow) {
      setError(callback.error || '登录请求已失效，请返回后重试')
      setBusy(false)
      return
    }
    setBusy(true)
    setError('')
    try {
      if (callback.mode === 'register' && !loginTicket.current) {
        setRegistration(await rpc('oauth/registration', { ticket, proof: flow.proof }))
        return
      }
      if (!completed.current) {
        if (callback.mode === 'bind') {
          await rpc('oauth/completeBinding', { ticket, proof: flow.proof })
          completed.current = { redirectPath: flow.redirectPath }
        } else {
          completed.current = await rpc<{ redirectPath: string }>('core/auth.externalComplete', {
            ticket: loginTicket.current,
            proof: flow.proof,
            code,
          })
        }
      }
      const user = callback.mode === 'bind' ? await rpc<User>('core/account.me') : await onLogin()
      sessionStorage.removeItem(oauthFlowKey)
      const redirect =
        callback.mode === 'bind'
          ? '/user/account'
          : oauthDestination(flow.redirectPath, completed.current.redirectPath)
      navigate(loginDestination(redirect, user), { replace: true })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'mfa_required') setMfa(true)
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function register(values: { email: string; password: string }) {
    if (!validCallback() || !callback.flow) {
      setError('注册请求已失效，请返回后重试')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (!loginTicket.current) {
        const result = await rpc<{ ticket: string }>('oauth/completeRegistration', {
          ticket: callback.ticket,
          proof: callback.flow.proof,
          ...values,
        })
        loginTicket.current = result.ticket
        setRegistration(null)
      }
      await complete()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (started.current) return
    started.current = true
    window.history.replaceState(window.history.state, '', window.location.pathname)
    if (callback.nativeClient) {
      if (callback.error) setError(callback.error)
      else setNativeDone(true)
      setBusy(false)
      return
    }
    void complete()
  }, [])
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link to="/">
          <Brand />
        </Link>
        <AppearanceButton />
      </header>
      <main className="auth-form">
        <h1>
          {callback.mode === 'bind' ? '绑定登录方式' : registration ? '完成注册' : '正在登录'}
        </h1>
        {busy && !mfa && <Spinner />}
        {nativeDone && (
          <MessageBar intent="success" className="page-notice">
            <MessageBarBody>第三方账号授权已提交，请返回客户端完成绑定</MessageBarBody>
          </MessageBar>
        )}
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        {registration && (
          <>
            <p className="muted">
              {registration.providerName}
              {registration.displayName && ` · ${registration.displayName}`}
            </p>
            <form
              className="editor-form"
              onSubmit={(event) =>
                submitFields(({ email, password }) => register({ email, password }))(event)
              }
            >
              <Field label="邮箱" required>
                <Input name="email" required type="email" autoComplete="email" />
              </Field>
              <Field label="登录密码" required>
                <PasswordInput
                  name="password"
                  minLength={10}
                  required
                  autoComplete="new-password"
                />
              </Field>
              <Button appearance="primary" type="submit" disabled={busy}>
                创建账户并登录
              </Button>
            </form>
          </>
        )}
        {mfa && (
          <form
            className="editor-form"
            onSubmit={(event) => submitFields((values) => complete(values.code))(event)}
          >
            <Field label="动态验证码" required>
              <Input
                name="code"
                minLength={6}
                required
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
              />
            </Field>
            <Button appearance="primary" type="submit" disabled={busy}>
              完成登录
            </Button>
          </form>
        )}
        {!busy && !callback.nativeClient && error && !mfa && !registration && (
          <Button onClick={() => void complete()}>重试</Button>
        )}
        {!busy && !callback.nativeClient && (
          <div className="auth-links">
            <Link to={callback.mode === 'bind' ? '/user/account' : '/login'}>
              {callback.mode === 'bind' ? '返回我的账户' : '返回登录'}
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}
