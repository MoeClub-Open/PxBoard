import {
  Button,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Spinner,
} from '@fluentui/react-components'
import { lazy, Suspense, useMemo, useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { AuthInfo, Plugin, User } from './api'
import { ApiError, configurationChanged, rpc, rpcBatch } from './api'
import { BrandingProvider } from './branding'
import { CurrencyProvider } from './currency'
import { pluginPages } from './pluginPages'
import { SessionContext } from './context'
import { DocumentMetadata, usePublicSite } from './publicSite'
import Storefront from './pages/Storefront'
import { adminRoot, loginDestination } from './adminPath'
import { loginTarget } from './nativeAuthorization'
import { AppearanceButton, AppearanceProvider } from './appearance'

// Public visitors only need the authentication flow they actually enter.
const Auth = lazy(() => import('./pages/Auth'))
const Reset = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Reset })))
const OAuthComplete = lazy(() => import('./pages/OAuthComplete'))
const BrowserAuthorization = lazy(() =>
  import('./pages/NativeAuthorization').then((m) => ({ default: m.BrowserAuthorization })),
)
const NativeAuthorization = lazy(() =>
  import('./pages/NativeAuthorization').then((m) => ({ default: m.NativeAuthorization })),
)
const Portal = lazy(() => import('./pages/Portal'))
const Admin = lazy(() => import('./pages/Admin'))
const Register = lazy(() => import('./pages/Register'))
const Setup = lazy(() => import('./pages/Setup'))
const ModeSetup = lazy(() => import('./pages/ModeSetup'))

function workspaceBatch(entry: string, signal?: AbortSignal) {
  return rpcBatch(
    [
      { key: 'setup', service: 'core', method: 'setup.get', input: { entry } },
      { key: 'user', service: 'core', method: 'account.me' },
      { key: 'plugins', service: 'core', method: 'plugins.list' },
    ],
    { signal },
  )
}

function useWorkspace() {
  const [me, setMe] = useState<User | null>(null)
  const [plugins, setPlugins] = useState<Plugin[]>([])
  const [initialized, setInitialized] = useState(true)
  const [site, setSite] = useState<AuthInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    const batch = await workspaceBatch(window.location.pathname)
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
    return batch.user.data as User
  }, [])
  useEffect(() => {
    const expired = () => setMe(null)
    window.addEventListener('px:unauthenticated', expired)
    return () => window.removeEventListener('px:unauthenticated', expired)
  }, [])
  const signedIn = !!me
  useEffect(() => {
    const update = () => {
      if (signedIn) void refresh().catch(() => {})
      else
        void rpc<AuthInfo>('core/setup.get', { entry: window.location.pathname })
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
  }, [signedIn, refresh])
  useEffect(() => {
    const controller = new AbortController()
    ;(async () => {
      try {
        const batch = await workspaceBatch(window.location.pathname, controller.signal)
        if (controller.signal.aborted) return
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
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : '连接服务器失败')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      controller.abort()
    }
  }, [])
  return { me, setMe, plugins, refresh, site, initialized, setInitialized, loading, error }
}

function Workspace() {
  const state = useWorkspace()
  return (
    <BrandingProvider site={state.site}>
      <CurrencyProvider enabled={!!state.site?.extensions.includes('commerce')}>
        <WorkspaceRoutes {...state} />
      </CurrencyProvider>
    </BrandingProvider>
  )
}

function WorkspaceRoutes({
  me,
  setMe,
  plugins,
  refresh,
  site,
  initialized,
  setInitialized,
  loading,
  error,
}: ReturnType<typeof useWorkspace>) {
  const location = useLocation()
  const base = me ? adminRoot(me) : ''
  const adminPath = location.pathname === base || location.pathname.startsWith(base + '/')
  const surface = adminPath ? 'admin' : 'portal'
  const pages = useMemo(
    () => pluginPages(plugins, me?.role ?? 'member', surface),
    [plugins, me?.role, surface],
  )
  const { data: publicDocument } = usePublicSite()
  if (
    initialized &&
    location.pathname === '/' &&
    (publicDocument?.mode === 'business' || site?.mode === 'business')
  )
    return <Storefront user={me} registrationOpen={!!site?.registration?.length} />
  if (loading)
    return (
      <div className="full-loading">
        <Spinner size="large" />
      </div>
    )
  if (error)
    return (
      <div className="full-loading">
        <MessageBar intent="error">
          <MessageBarBody>{error}</MessageBarBody>
          <MessageBarActions>
            <Button onClick={() => window.location.reload()}>重新连接</Button>
          </MessageBarActions>
        </MessageBar>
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
      <Auth auth={site} onLogin={refresh} />
    )
  }
  if (!me)
    return (
      <Routes>
        <Route path="/setup" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Register data={site} />} />
        <Route path="/forgot" element={<Reset request />} />
        <Route path="/reset" element={<Reset />} />
        <Route path="/login" element={<Auth auth={site} onLogin={refresh} />} />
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
            site?.adminEntry ? (
              <Navigate
                to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
                replace
              />
            ) : (
              <Auth auth={site} onLogin={refresh} />
            )
          }
        />
      </Routes>
    )
  // Use the authenticated route tree for the redirect, including lazy setup/admin pages.
  if (location.pathname === '/login' || (location.pathname === '/' && me.needsOnboarding)) {
    const next = loginTarget(location.pathname, location.search)
    return <Navigate to={me.needsOnboarding ? '/setup' : loginDestination(next, me)} replace />
  }
  const admin = me.role === 'admin'
  return (
    <SessionContext.Provider value={{ me, plugins, pages, refresh }}>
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
                    <Spinner />
                  </div>
                }
              >
                <Portal onLogout={() => setMe(null)} />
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
        <Admin onLogout={() => setMe(null)} />
      )}
    </SessionContext.Provider>
  )
}
export default function App() {
  return (
    <AppearanceProvider>
      <BrowserRouter>
        <DocumentMetadata />
        <Suspense
          fallback={
            <div className="page-loading">
              <Spinner />
            </div>
          }
        >
          <Workspace />
        </Suspense>
      </BrowserRouter>
    </AppearanceProvider>
  )
}
