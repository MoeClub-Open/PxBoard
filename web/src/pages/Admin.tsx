import { Spinner } from '@fluentui/react-components'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '../context'
import { adminRoot } from '../adminPath'
import SharedPluginPage, { PluginPageRoute } from '../components/SharedPluginPage'
import Shell from '../components/Shell'
import Overview from './Overview'
import Plugins from './Plugins'
import { Activity, Jobs, Settings, Users } from './Core'
const Account = lazy(() => import('./Account'))

const PortalSupport = lazy(() =>
  import('./PortalSupport').then((module) => ({ default: module.PortalSupport })),
)

// The workspace has already checked the role and the configured admin path.
export default function Admin({ onLogout }: { onLogout: () => void }) {
  const { me, pages } = useSession()
  const base = adminRoot(me)
  const location = useLocation()
  return (
    <Shell onLogout={onLogout}>
      <Routes>
        <Route path={base} element={<Overview />} />
        <Route
          path={`${base}/account`}
          element={
            <Suspense fallback={<Spinner />}>
              <Account />
            </Suspense>
          }
        />
        <Route
          path={`${base}/p/support/tickets`}
          element={
            pages.has('support/tickets') ? (
              <Suspense fallback={<Spinner />}>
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

        <Route path={`${base}/users`} element={<Users />} />
        <Route path={`${base}/plugins`} element={<Plugins key={location.search} />} />
        <Route path={`${base}/jobs`} element={<Jobs />} />
        <Route path={`${base}/activity`} element={<Activity />} />
        <Route path={`${base}/settings`} element={<Settings />} />

        <Route path="*" element={<Navigate to={base} replace />} />
      </Routes>
    </Shell>
  )
}
