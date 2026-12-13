import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Spin } from 'antd'
import { Link, useNavigate } from 'react-router-dom'
import { errorText, rpc, useRpc } from '../api'
import type { User } from '../api'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { androidReturnLink } from '../nativeAuthorization'

export function NativeAuthorization({ user }: { user: User }) {
  const id = new URLSearchParams(window.location.search).get('request') || ''
  const returnLink = androidReturnLink(window.location.search)
  const { data, error, loading } = useRpc<{ name: string; approved: boolean }>(
    id ? 'core/auth.authorizeStatus' : null,
    { id },
  )
  const [busy, setBusy] = useState(false)
  const [approved, setApproved] = useState(false)
  const [failure, setFailure] = useState('')
  async function approve() {
    setBusy(true)
    try {
      await rpc('core/auth.authorizeApprove', { id })
    } catch (e) {
      setFailure(errorText(e))
      return
    } finally {
      setBusy(false)
    }
    setApproved(true)
    // Only the user's explicit approval can trigger an automatic app switch.
    if (returnLink) window.location.assign(returnLink)
  }
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link to="/user">
          <Brand />
        </Link>
        <AppearanceButton />
      </header>
      <main className="auth-form">
        {!id ? (
          <Alert type="error" title="缺少授权请求，请从客户端重新登录" />
        ) : loading ? (
          <Spin />
        ) : error || failure ? (
          <Alert type="error" title={error || failure} />
        ) : approved || data?.approved ? (
          <>
            <Alert type="success" title="授权完成，请返回客户端" />
            {returnLink && (
              <Button type="primary" block href={returnLink} style={{ marginTop: 16 }}>
                返回 {data?.name}
              </Button>
            )}
          </>
        ) : (
          <>
            <h1>登录 {data?.name}</h1>
            <p>{user.email}</p>
            <Button type="primary" block loading={busy} onClick={approve}>
              允许客户端登录
            </Button>
          </>
        )}
        {!returnLink && (
          <div className="auth-links">
            <Link to="/user">返回用户中心</Link>
          </div>
        )}
      </main>
    </div>
  )
}

export function BrowserAuthorization({ onLogin }: { onLogin: () => Promise<void> }) {
  const navigate = useNavigate()
  const started = useRef(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (started.current) return
    started.current = true
    const token = window.location.hash.slice(1)
    window.history.replaceState(null, '', window.location.pathname)
    void rpc<{ redirectPath: string }>('core/auth.browserExchange', { token })
      .then(async (result) => {
        await onLogin()
        navigate(result.redirectPath, { replace: true })
      })
      .catch((e) => setError(errorText(e)))
  }, [navigate, onLogin])
  return (
    <div className="full-loading">
      {error ? (
        <Alert type="error" title={error} action={<Link to="/login">重新登录</Link>} />
      ) : (
        <Spin />
      )}
    </div>
  )
}
