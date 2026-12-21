import { LockClosed16Regular } from '@fluentui/react-icons'
import { Badge, tokens } from '@fluentui/react-components'
import type { Field, Row } from '../api'
import { periodLabel } from '../planPeriods'
function address(row: Row) {
  const host = String(row.host ?? '')
  return (
    <>
      {host.includes(':') && !host.startsWith('[') ? '[' + host + ']' : host}:{row.port}
      {row.endpoints?.length > 1 && ' +' + (row.endpoints.length - 1)}
    </>
  )
}

function state(row: Row) {
  return (
    <span className="node-state">
      <Badge
        size="tiny"
        style={{
          backgroundColor: row.enabled
            ? tokens.colorStatusSuccessForeground1
            : tokens.colorNeutralForeground3,
        }}
      />
      {row.enabled ? '已启用' : '已停用'}
      <span>{row.visible === false ? '订阅隐藏' : '订阅显示'}</span>
    </span>
  )
}

export function officialCell(
  plugin: string,
  field: Field,
  value: unknown,
  money: (amount: number) => string,
  row: Row,
) {
  if (plugin === 'nodes') {
    switch (field.type) {
      case 'nodeName':
      case 'nodeSummary':
        return (
          <div className="node-name">
            <strong>{String(value)}</strong>
            {row.remark && (
              <span title="备注名，仅管理员可见">
                <LockClosed16Regular aria-label="内部备注" />
                {row.remark}
              </span>
            )}
            {field.type === 'nodeSummary' && (
              <>
                <span>
                  {row.protocol} · {address(row)} · {row.trafficRate}×
                </span>
                {state(row)}
              </>
            )}
          </div>
        )
      case 'nodeAddress':
        return <span className="node-address">{address(row)}</span>
      case 'nodeRate':
        return String(value) + '×'
      case 'nodeProtocol':
        return String(value)
      case 'nodeState':
        return state(row)
      case 'fluxChannels':
        if (Array.isArray(value)) return value.length ? value.length + ' 条通道' : '未配置通道'
    }
  }
  if (plugin !== 'commerce') return undefined
  if (field.type === 'discount')
    return <span>{row.type === 'fixed' ? money(Number(value)) : String(value) + '%'}</span>
  if (field.type !== 'periods' || !Array.isArray(value)) return undefined
  return (
    <>
      {value.map((period: Row) => (
        <div key={period.id}>
          {periodLabel(period)} · {money(Number(period.price))}
          {period.enabled === false ? '（下架）' : ''}
        </div>
      ))}
    </>
  )
}
