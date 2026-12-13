import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Alert, Button, Spin } from 'antd'
import type { Plugin, User } from './api'
import { ApiError, configurationChanged, rpc, rpcBatch } from './api'
import { SessionContext } from './context'
import SharedPluginPage, { PluginPageRoute } from './components/SharedPluginPage'
import Shell from './components/Shell'
import Auth, { Register, Reset } from './pages/Auth'
import Overview from './pages/Overview'
import Plugins from './pages/Plugins'
import { Activity, Jobs, Settings, Users } from './pages/Core'
import Account from './pages/Account'
import ModeSetup from './pages/ModeSetup'
import Setup from './pages/Setup'
import { DocumentMetadata, usePublicSite } from './publicSite'
import Storefront from './pages/Storefront'
import type { AuthInfo } from './pages/Register'
import OAuthComplete from './pages/OAuthComplete'
import { BrowserAuthorization, NativeAuthorization } from './pages/NativeAuthorization'
import { adminRoot, loginDestination } from './adminPath'
import { loginTarget } from './nativeAuthorization'
import { AppearanceButton, AppearanceProvider } from './appearance'

const PersonalPortal = lazy(() => import('./pages/PersonalPortal'))
const BusinessPortal = lazy(() => import('./pages/BusinessPortal'))

const PortalSupport = lazy(() =>
  import('./pages/PortalSupport').then((module) => ({ default: module.PortalSupport })),
)

function Workspace() {
  const [me, setMe] = useState<User | null>(null)
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [initialized, setInitialized] = useState(true)
  const [site, setSite] = useState<AuthInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [guestAdminPath, setGuestAdminPath] = useState('')
  const location = useLocation()
  const { data: publicDocument } = usePublicSite()
  useEffect(() => {
    if (me || !initialized) return
    const path = location.pathname
    let active = true
    setGuestAdminPath('')
    rpc<AuthInfo>('core/setup.get', { entry: path })
      .then((info) => {
        if (active && info.adminEntry) setGuestAdminPath(path)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [me, initialized, location.pathname])
  const refresh = useCallback(async () => {
    const batch = await rpcBatch([
      { key: 'user', service: 'core', method: 'account.me' },
      { key: 'plugins', service: 'core', method: 'plugins.list' },
      { key: 'setup', service: 'core', method: 'setup.get' },
    ])
    if (batch.setup?.status < 400 && batch.setup.data) {
      setSite(batch.setup.data as AuthInfo)
    }
    if (batch.user?.status === 401) {
      setMe(null)
      throw new ApiError(
        batch.user.error?.message || '请先登录',
        batch.user.error?.code || 'Unauthorized',
      )
    }
    if (batch.user?.status >= 400 || !batch.user?.data) {
      throw new ApiError(
        batch.user?.error?.message || '读取账户失败',
        batch.user?.error?.code || '',
      )
    }
    setMe(batch.user.data as User)
    setPlugins((batch.plugins?.data as Plugin[]) || [])
  }, [])
  useEffect(() => {
    const expired = () => setMe(null)
    window.addEventListener('px:unauthenticated', expired)
    return () => window.removeEventListener('px:unauthenticated', expired)
  }, [])
  useEffect(() => {
    const update = () => {
      if (me) void refresh().catch(() => {})
      else
        void rpc<AuthInfo>('core/setup.get')
          .then(setSite)
          .catch(() => {})
    }
    const shared = (event: StorageEvent) => {
      if (event.key === 'px:configuration-change') {
        window.dispatchEvent(new Event('px:configuration-changed'))
      }
    }
    window.addEventListener('px:configuration-changed', update)
    window.addEventListener('focus', update)
    window.addEventListener('storage', shared)
    return () => {
      window.removeEventListener('px:configuration-changed', update)
      window.removeEventListener('focus', update)
      window.removeEventListener('storage', shared)
    }
  }, [me?.id, refresh])
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const batch = await rpcBatch([
          { key: 'setup', service: 'core', method: 'setup.get' },
          { key: 'user', service: 'core', method: 'account.me' },
          { key: 'plugins', service: 'core', method: 'plugins.list' },
        ])
        if (!alive) return
        if (batch.setup?.status >= 400 || !batch.setup?.data) {
          throw new Error(batch.setup?.error?.message || '连接服务器失败')
        }
        const setup = batch.setup.data as AuthInfo
        setInitialized(!!setup.initialized)
        setSite(setup)
        if (setup.initialized && batch.user?.status < 400 && batch.user.data) {
          setMe(batch.user.data as User)
          setPlugins((batch.plugins?.data as Plugin[]) || [])
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : '连接服务器失败')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [refresh])
  if (
    initialized &&
    location.pathname === '/' &&
    (publicDocument?.mode === 'business' || site?.mode === 'business')
  )
    return <Storefront user={me} registrationOpen={!!site?.registration?.length} />
  if (loading)
    return (
      <div className="full-loading">
        <Spin size="large" />
      </div>
    )
  if (error)
    return (
      <div className="full-loading">
        <Alert
          type="error"
          title={error}
          showIcon
          action={<Button onClick={() => window.location.reload()}>重新连接</Button>}
        />
      </div>
    )
  if (!initialized)
    return (
      <Setup
        onCreated={async () => {
          await refresh()
          setInitialized(true)
        }}
      />
    )
  if (location.pathname === '/auth/external') return <OAuthComplete onLogin={refresh} />
  if (location.pathname === '/auth/browser')
    return (
      <>
        <AppearanceButton className="standalone-appearance" />
        <BrowserAuthorization onLogin={refresh} />
      </>
    )
  // Keep the native request URL mounted during sign-in. The portal catch-all must
  // never replace it with /user when refresh() publishes the authenticated user.
  if (location.pathname === '/user/authorize') {
    return me ? (
      <NativeAuthorization key={location.search} user={me} />
    ) : (
      <Auth onLogin={refresh} />
    )
  }
  if (!me)
    return (
      <Routes>
        <Route path="/setup" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot" element={<Reset request />} />
        <Route path="/reset" element={<Reset />} />
        <Route path="/login" element={<Auth onLogin={refresh} />} />
        <Route
          path="/user/*"
          element={
            <Navigate
              to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
              replace
            />
          }
        />
        <Route
          path="*"
          element={
            guestAdminPath === location.pathname ? (
              <Navigate
                to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
                replace
              />
            ) : (
              <Auth onLogin={refresh} />
            )
          }
        />
      </Routes>
    )
  if (location.pathname === '/login' || location.pathname === '/') {
    const next = loginTarget(location.pathname, location.search)
    return <Navigate to={me.needsOnboarding ? '/setup' : loginDestination(next, me)} replace />
  }
  const admin = me.role === 'admin'
  const base = adminRoot(me)
  const adminPath = location.pathname === base || location.pathname.startsWith(base + '/')
  return (
    <SessionContext.Provider value={{ me, plugins, refresh }}>
      {location.pathname === '/setup' ? (
        admin ? (
          <ModeSetup
            onboarding
            initialMode={site?.requestedMode || me.mode}
            onReady={async () => {
              await refresh()
              configurationChanged()
            }}
          />
        ) : (
          <Navigate to="/user" replace />
        )
      ) : !adminPath ? (
        <Routes>
          <Route
            path="/user/*"
            element={
              <Suspense
                fallback={
                  <div className="page-loading">
                    <Spin />
                  </div>
                }
              >
                {me.mode === 'business' ? (
                  <BusinessPortal onLogout={() => setMe(null)} />
                ) : (
                  <PersonalPortal onLogout={() => setMe(null)} />
                )}
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/user" replace />} />
        </Routes>
      ) : !admin ? (
        <Navigate to="/user" replace />
      ) : location.pathname === `${base}/mode` ? (
        <ModeSetup
          onReady={async () => {
            await refresh()
            configurationChanged()
          }}
          initialMode={site?.requestedMode || me.mode}
        />
      ) : (location.pathname === base || location.pathname === base + '/') &&
        site?.needsModeSetup ? (
        <Navigate to={`${base}/mode`} replace />
      ) : (
        <Shell onLogout={() => setMe(null)}>
          <Routes>
            <Route path={base} element={<Overview />} />
            <Route path={`${base}/account`} element={<Account />} />
            <Route
              path={`${base}/p/support/tickets`}
              element={
                plugins.some((p) => p.id === 'support' && p.enabled) ? (
                  <Suspense fallback={<Spin />}>
                    <PortalSupport admin />
                  </Suspense>
                ) : (
                  <Navigate to={base} replace />
                )
              }
            />
            <Route
              path={`${base}/p/:pluginId/:pageId`}
              element={<PluginPageRoute key={location.pathname} />}
            />
            <Route path={`${base}/shared/:sharedId`} element={<SharedPluginPage />} />
            {admin && (
              <>
                <Route path={`${base}/users`} element={<Users />} />
                <Route path={`${base}/plugins`} element={<Plugins key={location.search} />} />
                <Route path={`${base}/jobs`} element={<Jobs />} />
                <Route path={`${base}/activity`} element={<Activity />} />
                <Route path={`${base}/settings`} element={<Settings />} />
              </>
            )}
            <Route path="*" element={<Navigate to={base} replace />} />
          </Routes>
        </Shell>
      )}
    </SessionContext.Provider>
  )
}
export default function App() {
  return (
    <AppearanceProvider>
      <BrowserRouter>
        <DocumentMetadata />
        <Workspace />
      </BrowserRouter>
    </AppearanceProvider>
  )
}
