import { ArrowLeft20Regular } from '@fluentui/react-icons'
import { submitFields } from '../components/formSubmit'
import { ChallengeNotice, HumanChallenge, useHumanChallenge } from '../components/HumanChallenge'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { loginTarget, nativeRequest } from '../nativeAuthorization'
import { Button, Input, Field, MessageBar, MessageBarBody } from '@fluentui/react-components'
import { PasswordInput } from '../components/PasswordInput'
import { ApiError, errorText, rpc } from '../api'
import type { AuthInfo, User } from '../api'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { OAuthButtons } from '../components/OAuthButtons'
import { useBrandTitle } from '../branding'

export default function Auth({
  auth,
  onLogin,
}: {
  auth: AuthInfo | null
  onLogin: () => Promise<User>
}) {
  const challenge = useHumanChallenge()
  useBrandTitle('登录')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mfa, setMfa] = useState(false)
  const location = useLocation()
  const next = loginTarget(location.pathname, location.search)
  const preferredProviderId = nativeRequest(next)?.get('provider') || ''
  const registerPath = /^\/user(?:\/|\?|$)/.test(next)
    ? `/register?redirect=${encodeURIComponent(next)}`
    : '/register'
  async function submit(values: any) {
    if (
      challenge.loading ||
      (!challenge.policy && !!challenge.error) ||
      (challenge.required('login') && (!!challenge.error || !challenge.token))
    ) {
      setError(challenge.error || '请先完成人机验证')
      return
    }
    setBusy(true)
    setError('')
    try {
      await rpc('core/auth.login', { ...values, challengeToken: challenge.token })
      await onLogin()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'mfa_required') setMfa(true)
      setError(errorText(e))
    } finally {
      challenge.reset()
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link to="/">
          <Brand />
        </Link>
        <AppearanceButton />
      </header>
      <main className="auth-form">
        <h1>登录</h1>
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        <form className="editor-form" onSubmit={submitFields(submit)}>
          <Field label="邮箱" required>
            <Input name="email" required type="email" autoComplete="email" />
          </Field>
          <Field label="密码" required>
            <PasswordInput name="password" required autoComplete="current-password" />
          </Field>
          {mfa && (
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
          )}
          <ChallengeNotice loading={challenge.loading} error={challenge.error} />
          {challenge.policy && (challenge.required('login') || challenge.required('oauth')) && (
            <HumanChallenge
              policy={challenge.policy}
              generation={challenge.generation}
              onToken={challenge.setToken}
              onError={challenge.setError}
            />
          )}
          <Button
            appearance="primary"
            type="submit"
            aria-busy={busy}
            disabled={busy || challenge.loading}
          >
            {busy ? '正在登录…' : '登录'}
          </Button>
          <div className="auth-links">
            {!!auth?.registration?.length && <Link to={registerPath}>注册</Link>}
            {auth?.passwordReset && <Link to="/forgot">忘记密码</Link>}
          </div>
        </form>
        {auth?.extensions.includes('oauth') && (
          <OAuthButtons
            redirectPath={next || '/user'}
            preferredProviderId={preferredProviderId}
            challenge={challenge}
          />
        )}
      </main>
    </div>
  )
}

export function Reset({ request = false }: { request?: boolean }) {
  useBrandTitle(request ? '找回密码' : '设置新密码')
  const challenge = useHumanChallenge()
  const [query] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link to="/">
          <Brand />
        </Link>
        <AppearanceButton />
      </header>
      <main className="auth-form">
        <h1>{request ? '找回密码' : '设置新密码'}</h1>
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        {done ? (
          <MessageBar intent="success">
            <MessageBarBody>
              {request ? '如果该邮箱可用，将收到密码重置邮件' : '密码已更新，请重新登录'}
            </MessageBarBody>
          </MessageBar>
        ) : (
          <form
            className="editor-form"
            onSubmit={submitFields(async (values) => {
              if (
                request &&
                (challenge.loading ||
                  (!challenge.policy && !!challenge.error) ||
                  (challenge.required('reset') && (!!challenge.error || !challenge.token)))
              ) {
                setError(challenge.error || '请先完成人机验证')
                return
              }
              setBusy(true)
              setError('')
              try {
                await rpc(request ? 'core/auth.resetRequest' : 'core/auth.resetPassword', {
                  ...values,
                  token: query.get('token'),
                  challengeToken: challenge.token,
                })
                setDone(true)
              } catch (e) {
                setError(errorText(e))
              } finally {
                if (request) challenge.reset()
                setBusy(false)
              }
            })}
          >
            {request ? (
              <Field label="邮箱" required>
                <Input name="email" required type="email" autoComplete="email" />
              </Field>
            ) : (
              <Field label="新密码" required>
                <PasswordInput
                  name="password"
                  minLength={10}
                  required
                  autoComplete="new-password"
                />
              </Field>
            )}
            {request && <ChallengeNotice loading={challenge.loading} error={challenge.error} />}
            {request && challenge.policy && challenge.required('reset') && (
              <HumanChallenge
                policy={challenge.policy}
                generation={challenge.generation}
                onToken={challenge.setToken}
                onError={challenge.setError}
              />
            )}
            <Button
              appearance="primary"
              type="submit"
              aria-busy={busy}
              disabled={busy || (request && challenge.loading)}
            >
              {request ? '发送重置邮件' : '更新密码'}
            </Button>
          </form>
        )}
        <div className="auth-links">
          <Link to="/login">
            <ArrowLeft20Regular /> 返回登录
          </Link>
        </div>
      </main>
    </div>
  )
}
