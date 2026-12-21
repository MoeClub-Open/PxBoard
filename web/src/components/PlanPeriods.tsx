import { FieldGroup } from './FieldGroup'
import {
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
  Button,
  Field,
  Input,
  Select,
} from '@fluentui/react-components'
import { Add20Regular, Delete20Regular } from '@fluentui/react-icons'
import { useFeedback } from './useFeedback'
import { useState, type ReactNode } from 'react'
import { useCurrency } from '../currency'
import type { Row } from '../api'
import { periodLabel } from '../planPeriods'

export function PlanPeriods({
  value = [],
  onChange,
}: {
  value?: Row[]
  onChange?: (value: Row[]) => void
}) {
  const { currencySymbol } = useCurrency()
  const { prompt } = useFeedback()
  const [open, setOpen] = useState<string[]>([])
  const change = (index: number, key: string, next: unknown) => {
    onChange?.(
      value.map((row, i) => {
        if (i !== index) return row
        const updated = { ...row }
        if (next === undefined) delete updated[key]
        else updated[key] = next
        if (
          ['kind', 'durationUnit', 'durationValue'].includes(key) &&
          row.label === periodLabel({ ...row, label: '' })
        ) {
          updated.label = periodLabel({ ...updated, label: '' })
        }
        return updated
      }),
    )
  }
  const field = (label: string, element: ReactNode) => <Field label={label}>{element}</Field>
  const flag = (period: Row, index: number, key: string, label: string, yes: string, no: string) =>
    field(
      label,
      <Select
        aria-label={label}
        value={period[key] === undefined ? 'inherit' : period[key] ? 'yes' : 'no'}
        onChange={(_, { value: v }) =>
          change(index, key, v === 'inherit' ? undefined : v === 'yes')
        }
      >
        {[
          { label: '跟随套餐', value: 'inherit' },
          { label: yes, value: 'yes' },
          { label: no, value: 'no' },
        ].map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>,
    )
  const grid = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
    gap: 12,
  } as const
  return (
    <div className="editor-form">
      <Accordion
        collapsible
        multiple
        openItems={open}
        onToggle={(_, d) => setOpen(d.openItems.map(String))}
      >
        {value.map((period, index) => (
          <AccordionItem key={String(period.id)} value={String(period.id)}>
            <div className="list-heading">
              <AccordionHeader>
                <span className="row-commands">
                  <strong>{periodLabel(period)}</strong>
                  <span className="muted">
                    {typeof period.price === 'number'
                      ? `${currencySymbol}${(period.price / 100).toFixed(2)}`
                      : '未设置价格'}
                  </span>
                </span>
              </AccordionHeader>
              <Button
                type="button"
                appearance="subtle"
                aria-label={`删除${periodLabel(period)}`}
                icon={<Delete20Regular />}
                onClick={() =>
                  prompt({
                    title: '删除此周期？',
                    content: '保存后将不再提供此购买选项。',
                    danger: true,
                    accept: '删除',
                    run: () => onChange?.(value.filter((_, i) => i !== index)),
                  })
                }
              />
            </div>
            <AccordionPanel>
              <div className="editor-form">
                <div style={grid}>
                  {field(
                    '周期名称',
                    <Input
                      aria-label="周期名称"
                      placeholder="自动生成"
                      value={period.label || ''}
                      onChange={(e) => change(index, 'label', e.target.value)}
                    />,
                  )}
                  {field(
                    '周期类型',
                    <Select
                      aria-label="周期类型"
                      value={period.kind || 'subscription'}
                      onChange={(_, { value: v }) => change(index, 'kind', v)}
                    >
                      {[
                        { label: '订阅 / 续费', value: 'subscription' },
                        { label: '延长时间', value: 'time' },
                        { label: '流量加油包', value: 'traffic' },
                        { label: '重置流量', value: 'reset' },
                      ].map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>,
                  )}
                  {!['reset', 'traffic'].includes(period.kind) && (
                    <FieldGroup label="期限">
                      <div className="paired-fields">
                        <Input
                          type="number"
                          aria-label="期限数量"
                          min={1}
                          step={1}
                          value={String(period.durationValue ?? '')}
                          onChange={(_, d) => {
                            const v = d.value ? Number(d.value) : null
                            change(index, 'durationValue', v)
                          }}
                          disabled={period.durationUnit === 'permanent'}
                          style={{ width: '55%' }}
                        />
                        <Select
                          aria-label="期限单位"
                          value={period.durationUnit || 'month'}
                          onChange={(_, { value: v }) => change(index, 'durationUnit', v)}
                          style={{ width: '45%' }}
                        >
                          {[
                            { label: '月', value: 'month' },
                            { label: '天', value: 'day' },
                            { label: '长期', value: 'permanent' },
                          ].map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </FieldGroup>
                  )}
                  {field(
                    '价格',
                    <Input
                      type="number"
                      aria-label="周期价格"
                      min={0}
                      step={0.01}
                      contentBefore={currencySymbol}
                      value={String(
                        (typeof period.price === 'number' ? period.price / 100 : null) ?? '',
                      )}
                      onChange={(_, d) => {
                        const v = d.value ? Number(d.value) : null
                        change(index, 'price', v == null ? null : Math.round(v * 100))
                      }}
                      style={{ width: '100%' }}
                    />,
                  )}
                </div>
                <Accordion collapsible>
                  <AccordionItem value="options">
                    <AccordionHeader>此周期的销售设置</AccordionHeader>
                    <AccordionPanel>
                      <div style={grid}>
                        {flag(period, index, 'enabled', '上架', '上架', '下架')}
                        {flag(period, index, 'visible', '公开展示', '公开', '隐藏')}
                        {flag(period, index, 'renewable', '续费', '允许续费', '禁止续费')}
                        {flag(period, index, 'reviewRequired', '核对', '待核对', '已核对')}
                      </div>
                    </AccordionPanel>
                  </AccordionItem>
                </Accordion>
              </div>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
      <Button
        icon={<Add20Regular />}
        onClick={() => {
          const id = crypto.randomUUID()
          onChange?.([
            ...value,
            {
              id,
              label: '',
              kind: 'subscription',
              durationUnit: 'month',
              durationValue: 1,
              price: 1000,
            },
          ])
          setOpen((keys) => [...keys, id])
        }}
      >
        添加周期
      </Button>
    </div>
  )
}
