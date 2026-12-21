import { useFeedback } from './useFeedback'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Avatar,
  Button,
  Combobox,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Nav,
  NavItem,
  NavSectionHeader,
  Option,
  Tooltip,
} from '@fluentui/react-components'
import {
  Navigation20Regular,
  Person20Regular,
  SignOut20Regular,
  Window20Regular,
  Dismiss20Regular,
  Search20Regular,
} from '@fluentui/react-icons'
import { useSession } from '../context'
import { AppearanceButton } from '../appearance'
import { rpc } from '../api'
import { Brand } from './Brand'
import { useBrandTitle } from '../branding'

export type Destination = { key: string; label: string; icon: ReactNode; group?: string }

function Jump({ entries, go }: { entries: Destination[]; go: (key: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k' &&
        input.current?.offsetWidth &&
        !document.querySelector('[aria-modal="true"]')
      ) {
        event.preventDefault()
        input.current.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const matches = entries.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <Combobox
      ref={input}
      className="workspace-jump"
      appearance="filled-darker"
      aria-label="搜索页面"
      placeholder="搜索页面"
      aria-keyshortcuts="Control+k Meta+k"
      expandIcon={<Search20Regular />}
      clearable
      autoComplete="off"
      open={open}
      value={query}
      selectedOptions={[]}
      onOpenChange={(_, d) => {
        setOpen(d.open)
        if (!d.open) setQuery('')
      }}
      onChange={(e) => setQuery(e.target.value)}
      onOptionSelect={(_, d) => {
        if (d.optionValue) go(d.optionValue)
        setQuery('')
      }}
    >
      {matches.map((item) => (
        <Option key={item.key} value={item.key} text={item.label}>
          {item.icon}
          {item.label}
        </Option>
      ))}
      {!matches.length && (
        <Option disabled text="无结果">
          没有找到页面
        </Option>
      )}
    </Combobox>
  )
}

// Navigation is supplied by each surface. The shared frame never infers access from a URL.
export function Workspace({
  entries,
  home,
  title,
  onLogout,
  children,
}: {
  entries: Destination[]
  home: string
  title: string
  onLogout: () => void
  children: ReactNode
}) {
  const { me } = useSession()
  const { notify } = useFeedback()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const account = { key: home + '/account', label: '我的账户', icon: <Person20Regular /> }
  const all = [...entries, account]
  const current = location.pathname.replace(/\/$/, '')
  useBrandTitle(all.find((x) => x.key === current)?.label || title)
  const go = (path: string) => {
    setMobile(false)
    navigate(path)
  }
  async function logout() {
    try {
      await rpc('core/auth.logout')
      onLogout()
      navigate('/login', { replace: true })
    } catch {
      notify('error', '退出失败，请重试')
    }
  }
  const navigation = (
    <Nav
      aria-label={title}
      selectedValue={current}
      onNavItemSelect={(_, data) => {
        if (data.value) go(String(data.value))
      }}
    >
      {entries.map(({ key, label, icon, group }, i) => (
        <Fragment key={key}>
          {group && entries[i - 1]?.group !== group && <NavSectionHeader>{group}</NavSectionHeader>}
          <NavItem value={key} icon={<>{icon}</>}>
            {label}
          </NavItem>
        </Fragment>
      ))}
    </Nav>
  )
  return (
    <div className="workspace">
      <a className="workspace-skip" href="#workspace-main">
        跳至主要内容
      </a>
      <header className="workspace-header">
        <div className="workspace-identity">
          <Button
            className="desktop-collapse"
            appearance="subtle"
            icon={<Navigation20Regular />}
            aria-expanded={!collapsed}
            aria-label="切换侧栏"
            onClick={() => setCollapsed(!collapsed)}
          />
          <Button
            className="mobile-menu"
            appearance="subtle"
            icon={<Navigation20Regular />}
            aria-label="打开导航"
            onClick={() => setMobile(true)}
          />
          <Link to={home}>
            <Brand />
          </Link>
        </div>
        <Jump entries={all} go={go} />
        <div className="workspace-tools">
          {home !== '/user' && (
            <Tooltip content="用户前台" relationship="label">
              <Button
                icon={<Window20Regular />}
                appearance="subtle"
                onClick={() => go('/user')}
                aria-label="用户前台"
              />
            </Tooltip>
          )}
          <AppearanceButton />
          <Menu>
            <MenuTrigger disableButtonEnhancement>
              <Button appearance="transparent" className="profile-button" aria-label="账户菜单">
                <Avatar
                  name={me.name || me.email}
                  initials={Array.from(me.name || me.email)[0]?.toUpperCase()}
                  size={32}
                  color="brand"
                />
              </Button>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                <MenuItem
                  icon={account.icon}
                  onClick={() => go(account.key)}
                  secondaryContent={me.email}
                >
                  {account.label}
                </MenuItem>
                <MenuItem icon={<SignOut20Regular />} onClick={logout}>
                  退出登录
                </MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
        </div>
      </header>
      <div className="workspace-body">
        {!collapsed && <aside className="desktop-sider">{navigation}</aside>}
        <Drawer
          position="start"
          open={mobile}
          onOpenChange={(_, d) => setMobile(d.open)}
          className="mobile-drawer"
        >
          <DrawerHeader>
            <DrawerHeaderTitle
              action={
                <Button
                  icon={<Dismiss20Regular />}
                  appearance="subtle"
                  aria-label="关闭导航"
                  onClick={() => setMobile(false)}
                />
              }
            >
              {title}
            </DrawerHeaderTitle>
          </DrawerHeader>
          <DrawerBody>{navigation}</DrawerBody>
        </Drawer>
        <main className="page-container" id="workspace-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  )
}
