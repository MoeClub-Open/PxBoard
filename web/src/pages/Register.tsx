import { ArrowLeft20Regular } from '@fluentui/react-icons'
import { useFeedback } from '../components/useFeedback'
import { ChallengeNotice, HumanChallenge, useHumanChallenge } from '../components/HumanChallenge'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, MessageBar, MessageBarBody, Radio, RadioGroup } from '@fluentui/react-components'
import { errorText, rpc } from '../api'
import type { AuthInfo, Row } from '../api'
import { ResourceForm } from '../components/Fields'
import { formValues } from '../components/formValues'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { OAuthButtons } from '../components/OAuthButtons'
import { useBrandTitle } from '../branding'

export default function Register({ data }: { data: AuthInfo | null }) {
  useBrandTitle('注册')
  const challenge = useHumanChallenge()
  const [query] = useSearchParams()
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { notify } = useFeedback()
  const navigate = useNavigate()
  const redirect = query.get('redirect') || ''
  const loginPath =
    redirect === '/user' || redirect.startsWith('/user/')
      ? `/login?redirect=${encodeURIComponent(redirect)}`
      : '/login'
  const providers = data?.registration || []
  const provider =
    providers.find((p) => p.key === selected) ||
    providers.find((p) => Object.values(p.query || {}).some((key) => query.has(key))) ||
    providers[0]
  const initial: Row = provider ? formValues(provider.fields) : {}
  Object.entries(provider?.query || {}).forEach(([field, key]) => {
    if (query.has(key)) initial[field] = query.get(key)
  })
  const challengeBlock = (
    <>
      <ChallengeNotice loading={challenge.loading} error={challenge.error} />
      {challenge.policy && (challenge.required('register') || challenge.required('oauth')) && (
        <HumanChallenge
          policy={challenge.policy}
          generation={challenge.generation}
          onToken={challenge.setToken}
          onError={challenge.setError}
        />
      )}
    </>
  )
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link to="/">
          <Brand />
        </Link>
        <AppearanceButton />
      </header>
      <main className="auth-form">
        <h1>创建账户</h1>
        {!provider ? (
          <div role="status" className="surface-empty">
            本站暂未开放账户注册
          </div>
        ) : (
          <>
            {providers.length > 1 && (
              <RadioGroup
                aria-label="注册方式"
                layout="horizontal"
                value={provider.key}
                onChange={(_, d) => {
                  setSelected(d.value)
                  setError('')
                }}
              >
                {providers.map((p) => (
                  <Radio key={p.key} label={p.title} value={p.key} />
                ))}
              </RadioGroup>
            )}
            {error && (
              <MessageBar intent="error" className="page-notice">
                <MessageBarBody>{error}</MessageBarBody>
              </MessageBar>
            )}
            <ResourceForm
              key={provider.key}
              fields={provider.fields}
              initial={initial}
              busy={busy}
              onSave={async (values) => {
                if (
                  challenge.loading ||
                  (!challenge.policy && !!challenge.error) ||
                  (challenge.required('register') && (!!challenge.error || !challenge.token))
                ) {
                  setError(challenge.error || '请先完成人机验证')
                  return
                }
                setBusy(true)
                setError('')
                try {
                  await rpc(provider.procedure || provider.path, {
                    ...values,
                    challengeToken: challenge.token,
                  })
                  notify('success', '账户已创建，请登录')
                  navigate(loginPath)
                } catch (e) {
                  setError(errorText(e))
                } finally {
                  challenge.reset()
                  setBusy(false)
                }
              }}
            >
              {challengeBlock}
              <Button
                appearance="primary"
                type="submit"
                aria-busy={busy}
                disabled={busy || challenge.loading}
              >
                创建账户
              </Button>
            </ResourceForm>
          </>
        )}
        {!provider && challengeBlock}
        {data?.extensions.includes('oauth') && (
          <OAuthButtons
            challenge={challenge}
            registration
            redirectPath={/^\/user(?:\/|\?|$)/.test(redirect) ? redirect : '/user'}
          />
        )}
        <div className="auth-links">
          <Link to={loginPath}>
            <ArrowLeft20Regular /> 返回登录
          </Link>
        </div>
      </main>
    </div>
  )
}
