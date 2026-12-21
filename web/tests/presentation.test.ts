import { formValues, serialize } from '../src/components/formValues.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Field, Resource, Page } from '../src/api.ts'
import { pluginPages } from '../src/pluginPages.ts'
import {
  conditionValue,
  fieldDependency,
  resourceLayout,
  validateEndpoints,
} from '../src/official/presentation.ts'

const resource: Resource = {
  key: 'nodes',
  title: '节点',
  renderer: 'nodes',
  endpoint: '/nodes',
  columns: ['name', 'remark', 'host', 'port', 'enabled', 'visible'].map((key) => ({
    key,
    label: key,
  })),
}

test('only the owning plugin can replace a generic editor or list', () => {
  const external = resourceLayout('third-party', resource, true)
  assert.equal(external.columns, resource.columns)
  assert.equal(external.extraSearch, undefined)
  assert.equal(external.fit, false)
  for (const [renderer, kind] of [
    ['mail-templates', 'template'],
    ['mail-campaigns', 'campaign'],
  ]) {
    assert.equal(resourceLayout('notifications', { ...resource, renderer }, false).editor, kind)
    assert.equal(resourceLayout('third-party', { ...resource, renderer }, false).editor, undefined)
  }
  assert.equal(
    resourceLayout('nodes', { ...resource, renderer: 'other' }, true).columns,
    resource.columns,
  )
})

test('compact node cells preserve source columns for CSV and search every endpoint', () => {
  const original = structuredClone(resource.columns)
  const desktop = resourceLayout('nodes', resource, false)
  const phone = resourceLayout('nodes', resource, true)
  assert.deepEqual(
    desktop.columns.map((c) => c.type),
    ['nodeName', 'nodeAddress', 'nodeState'],
  )
  assert.deepEqual(
    phone.columns.map((c) => c.type),
    ['nodeSummary'],
  )
  assert.deepEqual(resource.columns, original)
  const row = {
    name: '东京',
    remark: '东区',
    endpoints: [
      { host: 'a.test', port: 443 },
      { host: 'b.test', port: 8443, name: '备用' },
    ],
  }
  assert.match(phone.extraSearch!(row), /b\.test 8443 备用/)
  assert.match(desktop.deleteMessage(row), /东京.*东区/)
})

test('endpoint validation reports the offending row and accepts both port bounds', () => {
  const valid = { host: 'a.test', port: 1 }
  assert.doesNotThrow(() => validateEndpoints([valid, { ...valid, port: 65535 }]))
  assert.throws(() => validateEndpoints([]), /至少/)
  assert.throws(() => validateEndpoints([valid, { host: ' ' }]), /第 2 个连接地址/)
  for (const port of [0, -1, 0.5, 65536, null, 'bad'])
    assert.throws(() => validateEndpoints([valid, { ...valid, port }]), /第 2 个端口/)
})

test('Flux conditions and discount conversions never apply to unrelated plugins', () => {
  const channels: Field = { key: 'channels', type: 'fluxChannels', label: '通道' }
  const rows = [
    { security: 'tls', enabled: false },
    { security: 'tls', certMode: 'file' },
  ]
  assert.equal(conditionValue('nodes', channels, rows), 'no_tls_inherit')
  const inherited = [...rows, { security: 'tls' }]
  assert.equal(conditionValue('nodes', channels, inherited), 'tls_inherit')
  assert.equal(conditionValue('external', channels, inherited), String(inherited))
  const discount: Field = { key: 'value', label: '折扣', type: 'discount' }
  assert.equal(fieldDependency('external', discount), undefined)
  const rule = fieldDependency('commerce', discount)!
  assert.equal(rule.resolve({ type: 'fixed' }).type, 'money')
  assert.equal(rule.resolve({ type: 'percent' }).type, 'number')
})

test('navigation and direct routes share the same role, surface and enablement rules', () => {
  const base: Page = { id: 'both', title: '示例', group: '', icon: '', roles: ['admin', 'member'] }
  const pages: Page[] = [
    base,
    { ...base, id: 'private', roles: ['admin'] },
    { ...base, id: 'admin', surface: 'admin' },
    { ...base, id: 'portal', surface: 'portal' },
    { ...base, id: 'member', roles: ['member'] },
  ]
  const plugins = [
    { id: 'a', enabled: true, pages },
    { id: 'b', enabled: false, pages },
  ]
  assert.deepEqual(
    [...pluginPages(plugins, 'admin', 'admin').keys()],
    ['a/both', 'a/private', 'a/admin'],
  )
  assert.deepEqual([...pluginPages(plugins, 'admin', 'portal').keys()], ['a/both', 'a/portal'])
  assert.deepEqual(
    [...pluginPages(plugins, 'member', 'portal').keys()],
    ['a/both', 'a/portal', 'a/member'],
  )
})

test('custom controls serialize only for their owner and keep unrelated text intact', () => {
  const fields: Field[] = [{ key: 'items', label: '地址', type: 'nodeEndpoints' }]
  assert.deepEqual(serialize(fields, { items: 'hello' }, 'third-party'), { items: 'hello' })
  assert.deepEqual(serialize(fields, {}, 'nodes'), { items: [] })
  const items = [{ host: 'host.test', port: 8443 }]
  assert.deepEqual(serialize(fields, { items }, 'nodes'), { items })
})

test('management saves clear a remark without changing a display name or submitting hidden fields', () => {
  const fields: Field[] = [
    { key: 'name', label: '显示名称', type: 'text' },
    { key: 'remark', label: '备注名', type: 'text' },
    { key: 'visible', label: '订阅', type: 'boolean' },
    { key: 'enabled', label: '启用', type: 'boolean' },
    { key: 'serverName', label: '域名', when: { visible: ['true'] } },
    { key: 'id', label: 'ID', readOnly: true },
  ]
  const preset = formValues(
    fields,
    { name: '东京', remark: '内部', visible: true, enabled: true, id: 'private' },
    'nodes',
  )
  assert.deepEqual(
    serialize(fields, { ...preset, visible: false, remark: '', serverName: 'hidden' }, 'nodes'),
    { name: '东京', remark: '', visible: false, enabled: true },
  )
})

test('fixed discounts round-trip as cents and unrelated discounts do not change units', () => {
  const fields: Field[] = [
    { key: 'type', label: '类别', type: 'select' },
    { key: 'discount', label: '优惠', type: 'discount' },
  ]
  const row = { type: 'fixed', discount: 1234 }
  const values = formValues(fields, row, 'commerce')
  assert.equal(values.discount, 12.34)
  assert.deepEqual(serialize(fields, values, 'commerce'), row)
  assert.deepEqual(formValues(fields, row, 'other'), row)
})
