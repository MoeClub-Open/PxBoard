import { Select } from '@fluentui/react-components'
import { useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useSession } from '../context'
import ResourcePage from './ResourcePage'
import type { ResourceTabsProps } from './ResourceList'
import { settingsDestinations } from '../settingsDestinations'
import { adminURL } from '../adminPath'

export function PluginPageRoute() {
  const { pluginId, pageId } = useParams()
  const { me, pages } = useSession()
  const [statusTab, setStatusTab] = useState('status')
  const page = pages.get(`${pluginId}/${pageId}`)
  const destination = settingsDestinations[`${pluginId}/${pageId}`]
  if (page && destination) return <Navigate to={adminURL(destination, me)} replace />
  if (page && pluginId === 'nodes' && pageId === 'status') {
    if (!pages.has('nodes/settings')) return <ResourcePage />
    const tabs: ResourceTabsProps = {
      activeKey: statusTab,
      onChange: setStatusTab,
      items: [
        { key: 'status', label: '监控状态' },
        { key: 'settings', label: '前台展示' },
      ],
    }
    return statusTab === 'status' ? (
      <ResourcePage tabs={tabs} />
    ) : (
      <>
        <div className="page-heading">
          <h1>服务器监控</h1>
        </div>
        <ResourcePage pluginId="nodes" pageId="settings" hideHeading tabs={tabs} />
      </>
    )
  }
  if (page?.shared) {
    return (
      <Navigate
        to={adminURL(
          `/admin/shared/${encodeURIComponent(page.shared.id)}?page=${encodeURIComponent(`${pluginId}/${pageId}`)}`,
          me,
        )}
        replace
      />
    )
  }
  return <ResourcePage />
}

export default function SharedPluginPage() {
  const { sharedId } = useParams()
  const [query, setQuery] = useSearchParams()
  const { pages } = useSession()
  const choices = [...pages]
    .filter(([, page]) => page.shared?.id === sharedId)
    .map(([id, page]) => ({ id, page }))
  const selected = choices.find(({ id }) => id === query.get('page')) || choices[0]
  if (!selected)
    return (
      <div className="surface-empty">
        <div role="status" className="surface-empty">
          此功能暂未开放
        </div>
      </div>
    )
  return (
    <>
      <div className="page-heading">
        <h1>{selected.page.shared?.title}</h1>
        <div className="row-commands">
          <span>{selected.page.shared?.selectorLabel || '选择类型'}</span>
          <Select
            aria-label={selected.page.shared?.selectorLabel || '选择类型'}
            value={selected.id}
            style={{ minWidth: 170 }}
            onChange={(_, d) => setQuery({ page: d.value }, { replace: true })}
          >
            {choices.map(({ id, page }) => (
              <option key={id} value={id}>
                {page.title}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <ResourcePage
        key={selected.id}
        pluginId={selected.page.pluginId}
        pageId={selected.page.id}
        hideHeading
      />
    </>
  )
}
