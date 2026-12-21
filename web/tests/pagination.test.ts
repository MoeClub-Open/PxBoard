import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pageWindow } from '../src/components/pagination.ts'

test('the last local page shrinks after a delete, and empty data remains on page one', () => {
  const rows = Array.from({ length: 21 }, (_, i) => i)
  assert.deepEqual(pageWindow(rows, 3, 10).visible, [20])
  assert.deepEqual(pageWindow(rows.slice(0, 20), 3, 10).visible, rows.slice(10, 20))
  assert.deepEqual(pageWindow([], 4, 12), { total: 0, current: 1, pages: 1, visible: [] })
})
test('server pages retain their existing slice, total and order', () => {
  const rows = [22, 21]
  const page = pageWindow(rows, 3, 10, 22)
  assert.equal(page.visible, rows)
  assert.equal(page.total, 22)
  assert.equal(page.pages, 3)
  assert.equal(page.current, 3)
})
