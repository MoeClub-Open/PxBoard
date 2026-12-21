import { useState } from 'react'
import { Badge, type BadgeProps } from '@fluentui/react-components'
import { ResourceBar, ResourceList, type ListColumn } from '../components/ResourceList'
import { useRpc, type Row } from '../api'
import { useSession } from '../context'

const states: Record<string, [string, BadgeProps['color']]> = {
  online: ['在线', 'success'],
  offline: ['离线', 'danger'],
  never: ['未接入', 'subtle'],
  disabled: ['已停用', 'subtle'],
}
// Display only plugin-selected metrics. An omitted display configuration reveals no optional columns.
const metrics: ListColumn[] = [
  { key: 'region', label: '地区', render: (row) => row.region || '—' },
  {
    key: 'status',
    label: '状态',
    render: (row) => (
      <Badge appearance="tint" color={states[row.status]?.[1]}>
        {states[row.status]?.[0] || row.status}
      </Badge>
    ),
  },
  { key: 'nodeCount', label: '运行节点' },
  ...[
    ['cpuPercent', 'CPU'],
    ['memoryPercent', '内存'],
    ['diskPercent', '磁盘'],
    ['swapPercent', '交换空间'],
  ].map(([key, label]) => ({
    key,
    label,
    render: (row: Row) => (typeof row[key] === 'number' ? row[key].toFixed(1) + '%' : '—'),
  })),
  { key: 'onlineAccounts', label: '在线账户' },
  {
    key: 'lastSeen',
    label: '最近心跳',
    render: (row) =>
      row.lastSeen ? new Date(row.lastSeen).toLocaleString('zh-CN', { hour12: false }) : '尚未上报',
  },
]
export default function PortalStatus() {
  const { me } = useSession()
  const status = useRpc<Row[]>(
    'nodes/status.list',
    me.role === 'admin' ? { scope: 'mine' } : undefined,
    10,
  )
  const display = useRpc<{ fields: string[] }>('nodes/status.display')
  const [search, setSearch] = useState('')
  const rows = status.data ?? []
  const needle = search.trim().toLowerCase()
  const visible = rows.filter((row) =>
    (row.name + ' ' + (row.region || '')).toLowerCase().includes(needle),
  )
  const fields = new Set(display.data?.fields)
  const counts: [string, number][] = [['服务器', rows.length]]
  if (fields.has('status')) {
    // Never connected and disabled servers have their own heartbeat states.
    const totals = new Map<string, number>()
    for (const { status } of rows) totals.set(status, (totals.get(status) ?? 0) + 1)
    for (const [key, [label]] of Object.entries(states)) {
      const value = totals.get(key) ?? 0
      if (value || key === 'online' || key === 'offline') counts.push([label, value])
    }
  }
  return (
    <>
      <ResourceBar
        title="服务器状态"
        error={status.error || display.error}
        refresh={() => {
          status.reload()
          display.reload()
        }}
        search={search}
        onSearch={setSearch}
        placeholder="搜索服务器或地区"
        metrics={
          <div className="metric-pills">
            {counts.map(([label, value]) => (
              <span key={label} className="metric-pill">
                <span>{label}</span>
                <strong>{status.data ? value : '—'}</strong>
              </span>
            ))}
          </div>
        }
      />
      <ResourceList
        key={needle}
        title="服务器状态"
        rows={visible}
        loading={status.loading || display.loading}
        empty={needle ? '没有匹配的服务器' : '暂无可查看的服务器'}
        columns={[{ key: 'name', label: '服务器' }, ...metrics.filter((c) => fields.has(c.key))]}
      />
    </>
  )
}
