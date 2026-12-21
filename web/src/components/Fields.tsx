import { FieldGroup } from './FieldGroup'
import { useState, useMemo, type ReactNode } from 'react'
import {
  Button,
  Combobox,
  Field,
  Input,
  Option,
  Switch,
  Textarea,
} from '@fluentui/react-components'
import { Copy16Regular } from '@fluentui/react-icons'
import dayjs from 'dayjs'
import { absoluteURL, pluginResourceTarget, useRpc, type Field as Schema, type Row } from '../api'
import { useCurrency } from '../currency'
import { listField, fieldDependency } from '../official/presentation'
import { ListField } from '../official/ListField'
import { visible, serialize, validationErrors } from './formValues'
import { PasswordInput } from './PasswordInput'
import { useFeedback } from './useFeedback'

type ControlProps = { field: Schema; pluginId?: string; value: any; change: (value: any) => void }
// Values remain typed (including false and zero) even though Combobox option IDs are strings.
function Choices({ field: f, pluginId, value, change }: ControlProps) {
  const [query, setQuery] = useState<string>()
  const multi = f.type === 'groups' || f.type === 'multiselect'
  const resolved = f.optionsEndpoint
    ? pluginResourceTarget(
        pluginId || 'core',
        f.optionsEndpoint,
        undefined,
        f.optionsSearch ? { q: query ?? '', id: value ?? '' } : undefined,
      )
    : null
  const { data, loading, error } = useRpc<Row[]>(
    resolved?.target ?? null,
    resolved?.input,
    0,
    f.optionsSearch && query ? 250 : 0,
  )
  const options = resolved
    ? (data ?? []).map((row) => ({
        label: String(row.name),
        value: row.id,
        disabled: multi && row.enabled === false,
      }))
    : (f.options ?? []).map((o) => ({ ...o, disabled: false }))
  const selected = multi
    ? Array.isArray(value)
      ? value
      : []
    : value == null || value === ''
      ? []
      : [value]
  const ids = selected.map(String)
  const index = new Map(options.map((o) => [String(o.value), o]))
  const label = ids.map((id) => index.get(id)?.label ?? id).join('、')
  const matches = options.filter(
    (o) => f.optionsSearch || o.label.toLowerCase().includes((query ?? '').toLowerCase()),
  )
  if (multi)
    for (const id of ids)
      if (!index.has(id)) matches.push({ label: id, value: id, disabled: false })
  return (
    <Combobox
      aria-label={f.label}
      selectedOptions={ids}
      value={query ?? label}
      multiselect={multi}
      disabled={f.readOnly}
      clearable={multi || !f.required}
      onChange={(e) => setQuery(e.target.value)}
      onOpenChange={(_, d) => {
        if (!d.open) setQuery(undefined)
      }}
      onOptionSelect={(_, d) => {
        const next = d.selectedOptions.map((id) => index.get(id)?.value ?? id)
        change(multi ? next : next[0])
        setQuery(undefined)
      }}
    >
      {matches.map((o) => (
        <Option
          key={String(o.value)}
          value={String(o.value)}
          disabled={o.disabled && !ids.includes(String(o.value))}
        >
          {o.label}
        </Option>
      ))}
      {!matches.length && (
        <Option disabled>{error || (loading ? '加载中' : '暂无可用选项')}</Option>
      )}
    </Combobox>
  )
}
function Control({
  field: f,
  pluginId,
  value,
  change,
  nodeName,
}: ControlProps & { nodeName: string }) {
  const { currencySymbol } = useCurrency()
  const { notify } = useFeedback()
  const custom = listField(pluginId, f)
  const props = { 'aria-label': f.label, disabled: f.readOnly }
  if (custom)
    return <ListField kind={custom.kind} value={value} onChange={change} nodeName={nodeName} />
  switch (f.type) {
    case 'copy': {
      const raw = String(value ?? '')
      const text = raw.startsWith('/') && !raw.startsWith('//') ? absoluteURL(raw) : raw
      return (
        <Input
          aria-label={f.label}
          value={text}
          readOnly
          contentAfter={
            <Button
              type="button"
              size="small"
              appearance="subtle"
              icon={<Copy16Regular />}
              disabled={!text}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text)
                  notify('success', '已复制')
                } catch {
                  notify('error', '复制失败，请手动复制')
                }
              }}
            >
              复制
            </Button>
          }
        />
      )
    }
    case 'password':
      return (
        <PasswordInput
          {...props}
          value={value ?? ''}
          onChange={(_, d) => change(d.value)}
          autoComplete="new-password"
        />
      )
    case 'code':
    case 'textarea':
      return (
        <Textarea
          {...props}
          rows={f.type === 'code' ? 16 : 4}
          resize="vertical"
          spellCheck={f.type !== 'code'}
          className={f.type === 'code' ? 'code-field' : undefined}
          value={value ?? ''}
          onChange={(_, d) => change(d.value)}
        />
      )
    case 'money':
    case 'gib':
    case 'number':
      return (
        <Input
          {...props}
          type="number"
          step={f.type === 'money' ? '0.01' : 'any'}
          contentBefore={f.type === 'money' ? currencySymbol : undefined}
          value={String(value ?? '')}
          onChange={(_, d) => change(d.value === '' ? null : Number(d.value))}
        />
      )
    case 'boolean':
      return (
        <Switch
          {...props}
          checked={!!value}
          label={f.label}
          onChange={(_, d) => change(d.checked)}
        />
      )
    case 'groups':
    case 'select':
    case 'multiselect':
      return <Choices field={f} value={value} pluginId={pluginId} change={change} />
    case 'datetime':
    case 'daterange': {
      const range = f.type === 'daterange'
      const times = range ? [value?.[0], value?.[1]] : [value]
      return (
        <div className="date-range">
          {times.map((v, i) => (
            <Input
              key={i}
              {...props}
              aria-label={f.label + (range ? (i ? '结束' : '开始') : '')}
              type="datetime-local"
              step="any"
              value={v?.format('YYYY-MM-DDTHH:mm:ss') ?? ''}
              onChange={(_, d) => {
                const next = d.value ? dayjs(d.value) : undefined
                if (!range) change(next)
                else change(times.map((time, j) => (j === i ? next : time)))
              }}
            />
          ))}
        </div>
      )
    }
    default:
      return (
        <Input
          {...props}
          type={f.type === 'email' || f.type === 'url' ? f.type : 'text'}
          value={String(value ?? '')}
          onChange={(_, d) => change(d.value)}
        />
      )
  }
}

// Each mount is one independent draft. Hidden fields retain their draft but never bypass serialization.
export function ResourceForm({
  fields,
  pluginId,
  row,
  initial = {},
  id,
  className = 'editor-form',
  busy,
  onSave,
  onFilter,
  children,
}: {
  fields: Schema[]
  pluginId?: string
  row?: Row
  initial?: Row
  id?: string
  className?: string
  busy?: boolean
  onSave?: (values: Row) => void
  onFilter?: (values: Row) => void
  children?: ReactNode
}) {
  const [values, setValues] = useState(initial)
  const [attempted, setAttempted] = useState(false)
  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields])
  const errors = attempted ? validationErrors(fields, values, pluginId) : {}
  return (
    <form
      className={className}
      id={id}
      aria-busy={busy}
      onReset={() => {
        setValues(initial)
        setAttempted(false)
        onFilter?.({})
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (busy || !onSave) return
        const form = event.currentTarget
        setAttempted(true)
        if (Object.keys(validationErrors(fields, values, pluginId)).length) {
          requestAnimationFrame(() => {
            const invalid = form.querySelector<HTMLElement>('[data-error]')
            invalid?.scrollIntoView({ block: 'nearest' })
            invalid?.querySelector<HTMLElement>('input,textarea,button')?.focus()
          })
          return
        }
        onSave(serialize(fields, values, pluginId))
      }}
    >
      {fields.map((original) => {
        if (original.type === 'hidden' || !visible(original, values, byKey, pluginId)) return null
        const resolved = fieldDependency(pluginId, original)?.resolve(values) ?? original
        const f = resolved.optionsEndpoint?.includes('{id}')
          ? {
              ...resolved,
              optionsEndpoint: resolved.optionsEndpoint.replace(
                '{id}',
                encodeURIComponent(String(row?.id ?? '')),
              ),
            }
          : resolved
        const custom = listField(pluginId, f)
        const control = (
          <Control
            field={f}
            pluginId={pluginId}
            nodeName={String(values.name ?? '')}
            value={values[f.key]}
            change={(value) => {
              const next = { ...values, [f.key]: value }
              setValues(next)
              onFilter?.(serialize(fields, next, pluginId))
            }}
          />
        )
        const FormField = custom || f.type === 'daterange' ? FieldGroup : Field
        return (
          <FormField
            key={f.key}
            data-error={errors[f.key] || undefined}
            label={f.type === 'boolean' ? undefined : f.label}
            hint={f.hint}
            required={f.required}
            validationMessage={errors[f.key]}
            className={custom ? 'wide-field' : f.type === 'boolean' ? 'switch-field' : undefined}
          >
            {control}
          </FormField>
        )
      })}
      {children}
    </form>
  )
}
