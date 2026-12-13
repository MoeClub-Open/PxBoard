import assert from 'node:assert/strict'
import { test } from 'node:test'
import { androidReturnLink, loginTarget, nativeRequest, oauthDestination } from '../src/nativeAuthorization.ts'
import { loginDestination } from '../src/adminPath.ts'

const query = '?request=abc123&provider=a%2Bb&client=xbclient-android'
const path = '/user/authorize' + query

test('the native target survives password, OAuth and registration routes', () => {
  assert.equal(loginTarget('/user/authorize', query), path)
  const nested = '?redirect=' + encodeURIComponent(path)
  for (const route of ['/login', '/register']) {
    const target = loginTarget(route, nested)
    assert.equal(target, path)
    assert.equal(nativeRequest(target)?.get('provider'), 'a+b')
  }
  assert.equal(oauthDestination(path, '/user'), path)
  assert.equal(oauthDestination('/user', path), path)
  assert.equal(loginDestination(path, { role: 'member' }), path)
  assert.equal(oauthDestination('/user/orders', '/user'), '/user/orders')
})

test('only Android requests get the fixed app link and it only carries the request ID', () => {
  assert.equal(androidReturnLink(query + '&token=ignored&scheme=other'), 'xbclient://authorize/complete?request=abc123')
  assert.equal(androidReturnLink('?request=abc&provider=google'), '')
  assert.equal(androidReturnLink('?client=xbclient-android'), '')
  assert.equal(nativeRequest('https://example.org/user/authorize' + query), null)
  assert.equal(nativeRequest('/user/authorize?provider=x'), null)
  assert.equal(loginDestination('//example.org' + path, { role: 'member' }), '/user')
})
