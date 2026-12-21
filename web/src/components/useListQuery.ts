import { useEffect, useState } from 'react'

// Reset the offset with the debounced query so we never request a new search on the old page.
export function useListQuery(remote: boolean, initialSize = 12) {
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(initialSize)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    if (!remote || query === search) return
    const timer = setTimeout(() => {
      setQuery(search)
      setPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [remote, search, query])
  function onSearch(value: string) {
    setSearch(value)
    if (!remote) setPage(1)
  }
  function change(next: number, limit: number) {
    setSize(limit)
    setPage(next)
  }
  return {
    page,
    setPage,
    search,
    onSearch,
    query,
    params: remote ? { limit: size, offset: (page - 1) * size, q: query } : {},
    paging: { page, size, change },
  }
}
