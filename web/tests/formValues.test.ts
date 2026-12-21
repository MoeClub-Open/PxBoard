import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Field } from '../src/api.ts'
import { formValues, serialize, validationErrors } from '../src/components/formValues.ts'

const range: Field = { key: 'createdAt', type: 'daterange', label: '创建时间' }
const start = '2026-01-02T00:00:00.000Z'
const end = '2026-02-02T00:00:00.000Z'

test('order filters keep either boundary independently, including after clearing one input', () => {
  for (const createdAt of [
    [start, ''],
    ['', end],
    ['', ''],
    [start, end],
  ]) {
    const draft = formValues([range], { createdAt })
    assert.deepEqual(validationErrors([range], draft), {})
    assert.deepEqual(serialize([range], draft), { createdAt })
  }
})

test('required ranges need two ordered dates', () => {
  const fields = [{ ...range, required: true }]
  const check = (createdAt: string[]) => validationErrors(fields, formValues(fields, { createdAt }))
  assert.match(check([start, '']).createdAt, /请填写/)
  assert.match(check([end, start]).createdAt, /结束时间/)
  assert.deepEqual(check([start, start]), {})
})

test('node validation ignores inactive endpoints and distinguishes missing names from optional aliases', () => {
  const fields: Field[] = [
    { key: 'name', label: '显示名称', required: true },
    { key: 'remark', label: '备注名' },
    { key: 'protocol', label: '协议', type: 'select' },
    {
      key: 'endpoints',
      type: 'nodeEndpoints',
      label: '接入地址',
      required: true,
      when: { protocol: ['anytls'] },
    },
  ]
  const draft = {
    name: '线路',
    remark: '',
    protocol: 'anytls',
    endpoints: [{ host: 'edge.example.org', port: 443 }],
  }
  assert.deepEqual(validationErrors(fields, draft, 'nodes'), {})
  assert.deepEqual(validationErrors(fields, { ...draft, name: ' ' }, 'nodes'), {
    name: '请填写显示名称',
  })
  const invalid = { ...draft, endpoints: [{ host: 'example.org', port: 65536 }] }
  assert.match(validationErrors(fields, invalid, 'nodes').endpoints, /端口/)
  const flux = { ...invalid, protocol: 'flux' }
  assert.deepEqual(validationErrors(fields, flux, 'nodes'), {})
  assert.ok(!('endpoints' in serialize(fields, flux, 'nodes')))
})

test('switches, zero amounts, groups and fractional prices retain their wire types', () => {
  const fields = ['boolean', 'money', 'groups', 'number'].map((type) => ({
    key: type,
    label: type,
    type,
    required: true,
  }))
  for (const money of [0, 1999, 29]) {
    const row = { boolean: false, money, groups: 'test,default', number: 0 }
    const draft = formValues(fields, row)
    assert.deepEqual(validationErrors(fields, draft), {})
    assert.deepEqual(serialize(fields, draft), row)
  }
})
