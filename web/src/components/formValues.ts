import dayjs from 'dayjs'
import type { Field, Row } from '../api'
import { conditionValue, fieldDependency, listField } from '../official/presentation.ts'

// Display and submission must agree about conditionally hidden fields.
export function visible(
  field: Field,
  values: Row,
  byKey: Map<string, Field>,
  pluginId?: string,
  seen: Set<string> = new Set(),
): boolean {
  if (!field.when) return true
  return Object.entries(field.when).every(([key, allowed]) => {
    const controller = byKey.get(key)
    if (controller && !seen.has(key)) {
      const nextSeen = new Set(seen)
      nextSeen.add(key)
      if (!visible(controller, values, byKey, pluginId, nextSeen)) return true
    }
    return allowed.includes(conditionValue(pluginId, controller, values[key]))
  })
}

function fieldValue(row: Row | undefined, key: string) {
  return key.split('.').reduce<any>((value, part) => value?.[part], row)
}

export function formValues(fields: Field[], row?: Row, pluginId?: string) {
  return Object.fromEntries(
    fields.map((field) => {
      const f = fieldDependency(pluginId, field)?.resolve(row || {}) ?? field
      const stored = fieldValue(row, f.key)
      const value = stored ?? (row && f.key.includes('.') ? undefined : f.default)
      return [
        f.key,
        f.type === 'groups'
          ? String(value || '')
              .split(',')
              .map((id) => id.trim())
              .filter(Boolean)
          : f.type === 'daterange' && value
            ? value.map((item: string) => (item ? dayjs(item) : undefined))
            : f.type === 'datetime' && value
              ? dayjs(value)
              : f.type === 'money' && typeof value === 'number'
                ? value / 100
                : value,
      ]
    }),
  )
}
export function serialize(fields: Field[], values: Row, pluginId?: string) {
  const result: Row = {}
  const byKey = new Map(fields.map((f) => [f.key, f]))
  for (const original of fields) {
    const field = fieldDependency(pluginId, original)?.resolve(values) ?? original
    if (field.readOnly || !visible(field, values, byKey, pluginId)) continue
    const value = values[field.key]
    const path = field.key.split('.')
    if (path.length > 1 && value === undefined) continue
    const key = path.pop()!
    const parent = path.reduce<Row>((row, part) => (row[part] ??= {}), result)
    parent[key] =
      field.type === 'groups'
        ? Array.isArray(value)
          ? value.join(',')
          : ''
        : field.type === 'multiselect' || listField(pluginId, field)
          ? Array.isArray(value)
            ? value
            : []
          : field.type === 'daterange'
            ? value?.map((item?: dayjs.Dayjs) => item?.toISOString() ?? '') || []
            : field.type === 'datetime'
              ? value?.toISOString() || ''
              : field.type === 'money' && typeof value === 'number'
                ? Math.round(value * 100)
                : (value ?? (field.type === 'boolean' ? false : ''))
  }
  return result
}

// Validate only the fields the plugin actually exposes for this selection.
export function validationErrors(fields: Field[], values: Row, pluginId?: string) {
  const errors: Record<string, string> = {}
  const byKey = new Map(fields.map((f) => [f.key, f]))
  for (const field of fields) {
    if (field.readOnly || field.type === 'hidden' || !visible(field, values, byKey, pluginId))
      continue
    const value = values[field.key]
    const validate = listField(pluginId, field)?.validate
    if (validate) {
      try {
        validate(value)
      } catch (e) {
        errors[field.key] = (e as Error).message
      }
    } else if (
      field.type === 'daterange' &&
      Array.isArray(value) &&
      value[0] &&
      value[1] &&
      value[1].isBefore(value[0])
    ) {
      errors[field.key] = '结束时间不能早于开始时间'
    } else if (
      field.required &&
      (value == null ||
        value === '' ||
        (typeof value === 'string' && !value.trim()) ||
        (Array.isArray(value) &&
          (!value.length || (field.type === 'daterange' && (!value[0] || !value[1])))))
    ) {
      errors[field.key] = '请填写' + field.label
    }
  }
  return errors
}
