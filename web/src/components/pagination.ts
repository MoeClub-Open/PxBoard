// Remote responses already contain just the requested page. Only slice local lists.
export function pageWindow<T>(rows: T[], page: number, size: number, remoteTotal?: number) {
  const total = remoteTotal ?? rows.length
  const pages = Math.max(1, Math.ceil(total / size))
  const current = remoteTotal === undefined ? Math.min(page, pages) : page
  return {
    total,
    pages,
    current,
    visible: remoteTotal === undefined ? rows.slice((current - 1) * size, current * size) : rows,
  }
}
