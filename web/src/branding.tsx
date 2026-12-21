import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AuthInfo } from './api'
import { rpc } from './api'
import { usePublicSite } from './publicSite'

interface BrandConfig {
  name: string
  logoUrl: string
  faviconUrl: string
}

const defaults: BrandConfig = { name: 'PxBoard', logoUrl: '', faviconUrl: '' }
const BrandingContext = createContext(defaults)

export function BrandingProvider({
  children,
  site,
}: {
  children: ReactNode
  site: AuthInfo | null
}) {
  const { data } = usePublicSite()
  const [custom, setCustom] = useState<Partial<BrandConfig>>({})
  const previousName = useRef(defaults.name)
  // A published site already contains the brand. Personal workspaces only
  // need the standalone brand when there is no site provider.
  const standalone = !data?.available && site?.extensions.includes('branding')
  useEffect(() => {
    if (!standalone) return
    const controller = new AbortController()
    rpc<BrandConfig>('branding/public.get', undefined, { signal: controller.signal })
      .then(setCustom)
      .catch(() => {
        if (!controller.signal.aborted) setCustom({})
      })
    return () => controller.abort()
  }, [data, standalone])
  const source = data?.available ? data.site : standalone ? custom : {}
  const brand = {
    name: source.name || site?.name || data?.site.name || defaults.name,
    logoUrl: source.logoUrl || '',
    faviconUrl: source.faviconUrl || '',
  }
  useEffect(() => {
    if (document.title === defaults.name || document.title === previousName.current)
      document.title = brand.name
    previousName.current = brand.name
    let favicon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
    if (!favicon) {
      favicon = document.createElement('link')
      favicon.rel = 'icon'
      document.head.append(favicon)
    }
    favicon.href = brand.faviconUrl || '/favicon.svg'
    favicon.type = brand.faviconUrl ? '' : 'image/svg+xml'
  }, [brand.name, brand.faviconUrl])
  return <BrandingContext.Provider value={brand}>{children}</BrandingContext.Provider>
}

export const useBrand = () => useContext(BrandingContext)

export function useBrandTitle(title?: string, enabled = true) {
  const { name } = useBrand()
  useEffect(() => {
    if (enabled) document.title = title ? `${title} · ${name}` : name
  }, [name, title, enabled])
}
