import type { Page, Plugin, User } from './api'

// The server already filters capabilities. Use this same index for links and direct routes.
export function pluginPages(
  plugins: Pick<Plugin, 'id' | 'enabled' | 'pages'>[],
  role: User['role'],
  surface: NonNullable<Page['surface']>,
) {
  const pages = new Map<string, Page & { pluginId: string }>()
  for (const plugin of plugins) {
    if (!plugin.enabled) continue
    for (const page of plugin.pages) {
      if (page.surface && page.surface !== surface) continue
      if (!page.roles.includes(role)) continue
      // An administrator previewing the portal should only see member-facing content.
      if (surface === 'portal' && !page.roles.includes('member')) continue
      pages.set(plugin.id + '/' + page.id, { ...page, pluginId: plugin.id })
    }
  }
  return pages
}
