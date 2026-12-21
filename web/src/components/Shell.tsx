import type { ReactNode } from 'react'
import {
  Server20Regular,
  Branch20Regular,
  Pulse20Regular,
  People20Regular,
  Link20Regular,
  Gift20Regular,
  BuildingShop20Regular,
  Receipt20Regular,
  Wallet20Regular,
  Share20Regular,
  Payment20Regular,
  Shield20Regular,
  Chat20Regular,
  Book20Regular,
  Mail20Regular,
  Database20Regular,
  Apps20Regular,
  Home20Regular,
  TaskListSquareLtr20Regular,
  History20Regular,
  Settings20Regular,
} from '@fluentui/react-icons'
import { adminRoot, adminURL } from '../adminPath'
import { useSession } from '../context'
import { settingsDestinations } from '../settingsDestinations'
import { Workspace, type Destination } from './Workspace'

const icons: Record<string, ReactNode> = {
  branch: <Branch20Regular />,
  pulse: <Pulse20Regular />,
  server: <Server20Regular />,
  users: <People20Regular />,
  link: <Link20Regular />,
  gift: <Gift20Regular />,
  shop: <BuildingShop20Regular />,
  receipt: <Receipt20Regular />,
  wallet: <Wallet20Regular />,
  share: <Share20Regular />,
  credit: <Payment20Regular />,
  shield: <Shield20Regular />,
  message: <Chat20Regular />,
  book: <Book20Regular />,
  mail: <Mail20Regular />,
  database: <Database20Regular />,
}

// Each shared page gets one destination. Settings are reached through their owning page.
export default function Shell({
  children,
  onLogout,
}: {
  children: ReactNode
  onLogout: () => void
}) {
  const { me, pages } = useSession()
  const entries: Destination[] = [{ key: adminRoot(me), label: '总览', icon: <Home20Regular /> }]
  const groups: Record<string, Destination[]> = { 连接: [], 运营: [], 系统: [] }
  const seen = new Set<string>()
  for (const [id, page] of pages) {
    if (settingsDestinations[id]) continue
    const path = page.shared
      ? '/admin/shared/' + encodeURIComponent(page.shared.id)
      : '/admin/p/' + id
    if (seen.has(path)) continue
    seen.add(path)
    const group =
      ['连接', '安全'].includes(page.group) || !page.group
        ? '连接'
        : ['运营', '服务', '账户'].includes(page.group)
          ? '运营'
          : '系统'
    groups[group].push({
      key: adminURL(path, me),
      label: page.shared?.title || page.title,
      icon: icons[page.icon] || <Apps20Regular />,
      group,
    })
  }
  for (const group of Object.values(groups)) entries.push(...group)
  const system = [
    ['users', '用户', People20Regular],
    ['plugins', '插件中心', Apps20Regular],
    ['jobs', '后台任务', TaskListSquareLtr20Regular],
    ['activity', '操作记录', History20Regular],
    ['settings', '系统设置', Settings20Regular],
  ] as const
  for (const [path, label, Icon] of system)
    entries.push({ key: adminURL('/admin/' + path, me), label, icon: <Icon />, group: '系统' })
  return (
    <Workspace entries={entries} title="管理后台" home={adminRoot(me)} onLogout={onLogout}>
      {children}
    </Workspace>
  )
}
