// Keep the original request, provider and client together across login and registration.
export function loginTarget(pathname: string, search: string) {
  if (pathname === '/user/authorize') return pathname + search
  return new URLSearchParams(search).get('redirect') || ''
}

export function nativeRequest(path: string) {
  if (!path.startsWith('/user/authorize?')) return null
  const params = new URLSearchParams(path.slice(path.indexOf('?') + 1))
  return params.get('request') ? params : null
}

export function oauthDestination(requested: string, granted: string) {
  // Prefer the original native request even when the provider returns its default /user.
  if (nativeRequest(requested)) return requested
  if (nativeRequest(granted)) return granted
  return requested || granted || '/user'
}

export function androidReturnLink(search: string) {
  const params = new URLSearchParams(search)
  const id = params.get('request')
  if (!id || params.get('client') !== 'xbclient-android') return ''
  // This is only a wake-up signal. No user-supplied scheme, proof, token or OAuth data.
  return 'xbclient://authorize/complete?request=' + encodeURIComponent(id)
}
