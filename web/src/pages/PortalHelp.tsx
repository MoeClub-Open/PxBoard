import { useState } from 'react'
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  Button,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogContent,
  DialogTitle,
  DialogActions,
  Link,
  Spinner,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components'
import { ResourceBar } from '../components/ResourceList'
import { useRpc, type Row } from '../api'

export function PortalHelp() {
  const articles = useRpc<Row[]>('support/articles.list')
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()
  const rows = (articles.data ?? []).filter(
    (row) => row.published && (row.title + ' ' + row.content).toLowerCase().includes(needle),
  )
  return (
    <>
      <ResourceBar
        title="使用帮助"
        refresh={articles.reload}
        error={articles.error}
        search={search}
        onSearch={setSearch}
        placeholder="搜索文档"
      />
      {articles.loading ? (
        <Spinner size="small" />
      ) : rows.length ? (
        <Accordion multiple collapsible className="resource-list">
          {rows.map((row) => (
            <AccordionItem key={row.id} value={row.id}>
              <AccordionHeader>{row.title}</AccordionHeader>
              <AccordionPanel>
                <div className="portal-article">{row.content}</div>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        !articles.error && (
          <div className="surface-empty">{needle ? '没有找到相关文档' : '暂无使用文档'}</div>
        )
      )}
    </>
  )
}

export function PortalAnnouncements() {
  const articles = useRpc<Row[]>('support/announcements.list')
  const [selected, setSelected] = useState<Row>()
  const rows = (articles.data ?? []).filter((row) => row.published).slice(0, 5)
  if (articles.error)
    return (
      <MessageBar intent="warning">
        <MessageBarBody>
          {articles.error}{' '}
          <Button onClick={articles.reload} size="small">
            重试
          </Button>
        </MessageBarBody>
      </MessageBar>
    )
  if (articles.loading) return <Spinner size="small" />
  if (!rows.length) return null
  return (
    <section className="summary-panel">
      <h2 className="summary-panel-head">公告</h2>
      {rows.map((row) => (
        <div key={row.id} className="data-row">
          <Link onClick={() => setSelected(row)}>{row.title}</Link>
          <span className="muted date-cell">
            {row.createdAt ? new Date(row.createdAt).toLocaleDateString('zh-CN') : ''}
          </span>
        </div>
      ))}
      <Dialog
        open={!!selected}
        onOpenChange={(_, d) => {
          if (!d.open) setSelected(undefined)
        }}
      >
        <DialogSurface>
          <DialogBody>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogContent className="portal-article">{selected?.content}</DialogContent>
            <DialogActions>
              <Button onClick={() => setSelected(undefined)}>关闭</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </section>
  )
}
