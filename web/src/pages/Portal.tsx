import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from '@fluentui/react-components'
import {
  Apps20Regular,
  Server20Regular,
  Chat20Regular,
  DocumentText20Regular,
  Gift20Regular,
  Link20Regular,
  Home20Regular,
  Share20Regular,
  BuildingShop20Regular,
  Wallet20Regular,
} from '@fluentui/react-icons'
import { Workspace, type Destination } from '../components/Workspace'
import { useSession } from '../context'
import { PortalHelp } from './PortalHelp'
import PortalOverview from './PortalOverview'
import '../portal.css'

const Account = lazy(() => import('./Account'))
const ResourcePage = lazy(() => import('../components/ResourcePage'))
const PortalSubscriptions = lazy(() =>
  import('./PortalSubscriptions').then((m) => ({ default: m.PortalSubscriptions })),
)

const PortalStatus = lazy(() => import('./PortalStatus'))
const PortalRedeem = lazy(() => import('./PortalRedeem'))
const PortalSupport = lazy(() =>
  import('./PortalSupport').then((m) => ({ default: m.PortalSupport })),
)
const PortalPlans = lazy(() => import('./PortalCommerce').then((m) => ({ default: m.PortalPlans })))
const PortalOrders = lazy(() => import('./PortalOrders').then((m) => ({ default: m.PortalOrders })))
const PortalWallet = lazy(() => import('./PortalWallet').then((m) => ({ default: m.PortalWallet })))
const PortalReferrals = lazy(() => import('./PortalReferrals'))

// Each official page has a single route, icon and label. Commerce chunks load only on visit.
const routes = [
  ['commerce/plans', 'plans', '选购套餐', BuildingShop20Regular, PortalPlans],
  ['subscriptions/subscriptions', 'subscriptions', '我的订阅', Link20Regular, PortalSubscriptions],
  ['commerce/orders', 'orders', '我的订单', DocumentText20Regular, PortalOrders],
  ['commerce/wallet', 'wallet', '账户余额', Wallet20Regular, PortalWallet],
  ['affiliate/referrals', 'referrals', '推广返佣', Share20Regular, PortalReferrals],
  ['redeem/redeem', 'redeem', '兑换码', Gift20Regular, PortalRedeem],
  ['nodes/status', 'status', '服务器状态', Server20Regular, PortalStatus],
  ['support/tickets', 'support', '我的工单', Chat20Regular, PortalSupport],
  ['support/content', 'help', '使用帮助', DocumentText20Regular, PortalHelp],
] as const
const covered = new Set<string>(['access/accounts', ...routes.map(([id]) => id)])
const unavailable = <div className="surface-empty">此功能暂未开放</div>

export default function Portal({ onLogout }: { onLogout: () => void }) {
  const { me, pages } = useSession()
  const entries: Destination[] = [{ key: '/user', label: '我的服务', icon: <Home20Regular /> }]
  const links = routes.map(([id, path, label, Icon, Content]) => {
    const enabled = pages.has(id) && (!id.startsWith('commerce/') || me.mode === 'business')
    if (enabled) entries.push({ key: '/user/' + path, label, icon: <Icon /> })
    return <Route key={id} path={path} element={enabled ? <Content /> : unavailable} />
  })
  // Only create extension routes for the pages actually exposed to this session.
  for (const [id, page] of pages) {
    if (covered.has(id)) continue
    const path = 'extensions/' + id
    entries.push({ key: '/user/' + path, label: page.title, icon: <Apps20Regular /> })
    links.push(
      <Route
        key={id}
        path={path}
        element={<ResourcePage key={id} pluginId={page.pluginId} pageId={page.id} />}
      />,
    )
  }
  return (
    <Workspace entries={entries} home="/user" title="用户中心" onLogout={onLogout}>
      <Suspense fallback={<Spinner size="small" />}>
        <Routes>
          <Route index element={<PortalOverview />} />
          {links}
          <Route path="extensions/*" element={unavailable} />
          <Route path="account" element={<Account />} />
          <Route path="*" element={<Navigate to="/user" replace />} />
        </Routes>
      </Suspense>
    </Workspace>
  )
}
