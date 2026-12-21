import { Button, Input } from '@fluentui/react-components'
import { Delete20Regular, Add20Regular } from '@fluentui/react-icons'
import type { Row } from '../api'

export function NodeEndpoints({
  value,
  nodeName,
  onChange,
}: {
  nodeName?: string
  value?: Row[]
  onChange?: (value: Row[]) => void
}) {
  const rows = value?.length ? value : [{ host: '', port: 443 }]
  const name = nodeName?.trim() || '节点显示名称'

  function update(index: number, patch: Row) {
    onChange?.(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {rows.map((item, index) => (
        <div key={index} className="node-endpoint">
          <Input
            aria-label={`连接地址 ${index + 1}`}
            placeholder="域名或 IP"
            value={item.host ?? ''}
            onChange={(e) => update(index, { host: e.target.value })}
          />
          <Input
            type="number"
            min={1}
            max={65535}
            step={1}
            aria-label={`连接端口 ${index + 1}`}
            placeholder="端口"
            value={String(item.port ?? '')}
            onChange={(_, d) => update(index, { port: d.value ? Number(d.value) : null })}
          />
          <Input
            className="endpoint-name"
            aria-label={`地址显示名称 ${index + 1}`}
            placeholder={index ? `${name} ${index + 1}` : name}
            value={item.name ?? ''}
            onChange={(e) => update(index, { name: e.target.value })}
          />
          {rows.length > 1 && (
            <Button
              appearance="subtle"
              icon={<Delete20Regular />}
              aria-label={`删除地址 ${index + 1}`}
              onClick={() => onChange?.(rows.filter((_, i) => i !== index))}
            />
          )}
        </div>
      ))}
      <Button
        style={{ justifySelf: 'start' }}
        appearance="subtle"
        icon={<Add20Regular />}
        onClick={() => onChange?.([...rows, { host: '', port: rows[0].port || 443 }])}
      >
        添加地址
      </Button>
    </div>
  )
}
