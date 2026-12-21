import { Delete20Regular, Add20Regular } from '@fluentui/react-icons'
import { Button, Input, Textarea, tokens } from '@fluentui/react-components'
import type { Row } from '../api'
export default function SiteItemsEditor({
  value = [],
  onChange,
  withRegion = false,
}: {
  value?: Row[]
  onChange?: (value: Row[]) => void
  withRegion?: boolean
}) {
  const items = Array.isArray(value) ? value : []
  const update = (index: number, key: string, next: string) => {
    onChange?.(items.map((item, i) => (i === index ? { ...item, [key]: next } : item)))
  }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {items.map((item, index) => (
        <div
          key={index}
          style={{
            padding: 12,
            borderRadius: tokens.borderRadiusMedium,
            border: '1px solid var(--px-border-soft)',
            background: 'var(--px-fill)',
            display: 'grid',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <Input
              style={{ flex: '1 1 180px' }}
              aria-label={withRegion ? '线路标题' : '功能标题'}
              placeholder={withRegion ? '线路名称' : '功能名称'}
              value={String(item.title ?? '')}
              onChange={(e) => update(index, 'title', e.target.value)}
            />
            {withRegion && (
              <Input
                style={{ flex: '1 1 180px' }}
                aria-label="覆盖区域或标签"
                placeholder="区域或标签"
                value={String(item.region ?? '')}
                onChange={(e) => update(index, 'region', e.target.value)}
              />
            )}
            <Button
              appearance="subtle"
              icon={<Delete20Regular />}
              aria-label="删除条目"
              onClick={() => onChange?.(items.filter((_, i) => i !== index))}
            />
          </div>
          <Textarea
            aria-label={withRegion ? '线路说明' : '功能说明'}
            placeholder="说明"
            rows={2}
            resize="vertical"
            value={String(item.description ?? '')}
            onChange={(e) => update(index, 'description', e.target.value)}
          />
        </div>
      ))}
      <Button
        appearance="subtle"
        style={{ justifySelf: 'start' }}
        icon={<Add20Regular />}
        onClick={() =>
          onChange?.([
            ...items,
            withRegion
              ? { title: '', region: '', description: '' }
              : { title: '', description: '' },
          ])
        }
      >
        {withRegion ? '添加线路介绍' : '添加功能特性'}
      </Button>
    </div>
  )
}
