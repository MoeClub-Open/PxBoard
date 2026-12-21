import { useMemo, useState, type ReactNode } from 'react'
import {
  Button,
  MessageBar,
  MessageBarBody,
  MessageBarActions,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  SearchBox,
  Select,
  Spinner,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tooltip,
} from '@fluentui/react-components'
import {
  Add20Regular,
  ArrowClockwise20Regular,
  ArrowDownload20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  MoreHorizontal20Regular,
  Edit20Regular,
  Delete20Regular,
} from '@fluentui/react-icons'
import { pageWindow } from './pagination'
import type { Row } from '../api'
export interface ResourceTabsProps {
  activeKey: string
  onChange: (key: string) => void
  items: { key: string; label: string; disabled?: boolean }[]
}

export function ResourceTabs(tabs: ResourceTabsProps) {
  return (
    <TabList
      aria-label="资源"
      className="resource-tabs"
      selectedValue={tabs.activeKey}
      onTabSelect={(_, d) => tabs.onChange(String(d.value))}
    >
      {tabs.items.map((item) => (
        <Tab key={item.key} value={item.key} disabled={item.disabled}>
          {item.label}
        </Tab>
      ))}
    </TabList>
  )
}

export function ResourceBar({
  title,
  metrics,
  tabs,
  refresh,
  refreshing,
  error,
  actions,
  search,
  placeholder,
  remote,
  compact,
  onSearch,
  onExport,
  createLabel,
  onCreate,
}: {
  title?: string
  metrics?: ReactNode
  tabs?: ResourceTabsProps
  refresh: () => void
  refreshing?: boolean
  error?: string
  actions?: ReactNode
  search?: string
  placeholder?: string
  remote?: boolean
  compact?: boolean
  onSearch?: (value: string) => void
  onExport?: (() => void) | null
  createLabel?: string
  onCreate?: () => void
}) {
  const exportLabel = remote ? '导出当前页 CSV' : '导出 CSV'
  return (
    <>
      <div className="resource-bar">
        {title && <h1>{title}</h1>}
        {tabs && <ResourceTabs {...tabs} />}
        {metrics}
        <div className="resource-tools">
          {onSearch && (
            <SearchBox
              className="resource-search"
              aria-label={placeholder}
              placeholder={compact ? '搜索' : placeholder}
              value={search}
              onChange={(_, d) => onSearch(d.value)}
              dismiss={{ 'aria-label': '清除搜索' }}
            />
          )}
          {actions}
          <Tooltip content="刷新" relationship="label">
            <Button
              icon={<ArrowClockwise20Regular />}
              appearance="subtle"
              onClick={refresh}
              disabled={refreshing}
              aria-label="刷新"
            />
          </Tooltip>
          {onSearch && onExport !== undefined && (
            <Tooltip content={exportLabel} relationship="label">
              <Button
                icon={<ArrowDownload20Regular />}
                appearance="subtle"
                disabled={!onExport}
                onClick={onExport ?? undefined}
                aria-label={exportLabel}
              />
            </Tooltip>
          )}
          {createLabel && (
            <Button appearance="primary" icon={<Add20Regular />} onClick={onCreate}>
              {createLabel}
            </Button>
          )}
        </div>
      </div>
      {error && (
        <MessageBar intent="error" className="page-notice">
          <MessageBarBody>{error}</MessageBarBody>
          <MessageBarActions>
            <Button onClick={refresh} size="small">
              重试
            </Button>
          </MessageBarActions>
        </MessageBar>
      )}
    </>
  )
}

export type RowCommand = { key: string; label: string; danger?: boolean; run: () => void }
export function RowActions({ edit, items }: { edit?: () => void; items: RowCommand[] }) {
  return (
    <div className="row-commands">
      {edit && (
        <Tooltip content="编辑" relationship="label">
          <Button appearance="subtle" icon={<Edit20Regular />} aria-label="编辑" onClick={edit} />
        </Tooltip>
      )}
      {items.length > 0 && (
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <Button appearance="subtle" icon={<MoreHorizontal20Regular />} aria-label="更多操作" />
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              {items.map((item) => (
                <MenuItem
                  key={item.key}
                  style={item.danger ? { color: 'var(--px-error)' } : undefined}
                  icon={item.key === 'delete' ? <Delete20Regular /> : undefined}
                  onClick={item.run}
                >
                  {item.label}
                </MenuItem>
              ))}
            </MenuList>
          </MenuPopover>
        </Menu>
      )}
    </div>
  )
}

export type ListColumn<T extends Row = Row> = {
  key: string
  label: string
  render?: (row: T) => ReactNode
}
interface ListProps<T extends Row> {
  title: string
  rows: T[]
  columns: ListColumn<T>[]
  loading: boolean
  empty?: ReactNode
  rowKey?: (row: T) => string
  commands?: (row: T) => ReactNode
  fit?: boolean
  sortable?: boolean
  pageSize?: number | false
  responsive?: boolean
  // Controlled paging is used by server queries and externally filtered resource lists.
  paging?: {
    page: number
    size: number
    remoteTotal?: number
    change: (page: number, size: number) => void
  }
}
export function ResourceList<T extends Row>({
  title,
  rows,
  columns,
  loading,
  empty = '暂无记录',
  commands,
  rowKey,
  fit,
  sortable = false,
  paging,
  pageSize = 12,
  responsive = true,
}: ListProps<T>) {
  const [sort, setSort] = useState<{ key: string; direction: 'ascending' | 'descending' }>()
  const [localPage, setLocalPage] = useState(1)
  const page = paging?.page ?? localPage
  const size = paging?.size ?? (pageSize || Math.max(1, rows.length))
  const changePage = paging?.change ?? setLocalPage
  // Server pages keep the backend's order. Local sorting never mutates query results.
  const sorted = useMemo(() => {
    if (!sort || !sortable) return rows
    const collator = new Intl.Collator('zh-CN', { numeric: true })
    return rows.toSorted((a, b) => {
      const x = a[sort.key],
        y = b[sort.key]
      return (
        (sort.direction === 'ascending' ? 1 : -1) *
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : collator.compare(String(x ?? ''), String(y ?? '')))
      )
    })
  }, [sort, rows, sortable])
  const { total, pages, current, visible } = pageWindow(sorted, page, size, paging?.remoteTotal)
  function toggle(key: string) {
    setSort(
      sort?.key !== key
        ? { key, direction: 'ascending' }
        : sort.direction === 'ascending'
          ? { key, direction: 'descending' }
          : undefined,
    )
    changePage(1, size)
  }
  return (
    <div className="resource-list" aria-busy={loading}>
      <div className="resource-scroll">
        <Table
          aria-label={title}
          className={
            fit
              ? 'resource-compact'
              : responsive
                ? 'resource-data responsive-table'
                : 'resource-data'
          }
        >
          <TableHeader>
            <TableRow>
              {columns.map((f) => (
                <TableHeaderCell
                  key={f.key}
                  sortable={sortable}
                  sortDirection={sort?.key === f.key ? sort.direction : undefined}
                  onClick={sortable ? () => toggle(f.key) : undefined}
                >
                  {f.label}
                </TableHeaderCell>
              ))}
              {commands && <TableHeaderCell className="command-column">操作</TableHeaderCell>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row) => (
              <TableRow key={rowKey ? rowKey(row) : row.id}>
                {columns.map((f) => (
                  <TableCell key={f.key} data-label={f.label}>
                    {f.render ? f.render(row) : (row[f.key] ?? '—')}
                  </TableCell>
                ))}
                {commands && <TableCell className="command-column">{commands(row)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!visible.length && (
        <div role="status" className="resource-empty">
          {loading ? <Spinner size="small" label="正在加载" /> : empty}
        </div>
      )}
      {(total > (paging ? Math.min(10, size) : size) || (current > 1 && !loading)) && (
        <div className="resource-pages">
          <span aria-live="polite">共 {total} 条</span>
          {paging && (
            <Select
              size="small"
              aria-label="每页记录数"
              value={String(size)}
              onChange={(_, d) => changePage(1, Number(d.value))}
            >
              {[10, 12, 15, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n} 条 / 页
                </option>
              ))}
            </Select>
          )}
          <Button
            icon={<ChevronLeft20Regular />}
            aria-label="上一页"
            appearance="subtle"
            disabled={current === 1}
            onClick={() => changePage(current - 1, size)}
          />
          <span>
            {current} / {pages}
          </span>
          <Button
            icon={<ChevronRight20Regular />}
            aria-label="下一页"
            appearance="subtle"
            disabled={current >= pages}
            onClick={() => changePage(current + 1, size)}
          />
        </div>
      )}
    </div>
  )
}
