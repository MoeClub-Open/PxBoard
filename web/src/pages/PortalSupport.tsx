import { FieldGroup } from '../components/FieldGroup'
import { Dismiss20Regular } from '@fluentui/react-icons'
import { submitFields } from '../components/formSubmit'
import { useFeedback } from '../components/useFeedback'
import { PanelDialog } from '../components/Feedback'
import { useState } from 'react'
import {
  Badge,
  Button,
  Input,
  Link,
  Spinner,
  type BadgeProps,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  Field,
} from '@fluentui/react-components'
import { ResourceBar, ResourceList } from '../components/ResourceList'
import { errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import { date } from './portalData'
import { TicketEditor } from '../components/TicketEditor'
import { TicketMarkdown } from '../components/TicketMarkdown'
import '../tickets.css'

export function PortalSupport({ admin = false }: { admin?: boolean }) {
  const { me } = useSession()
  const { notify, prompt } = useFeedback()
  const tickets = useRpc<Row[]>('support/tickets.list', admin ? undefined : { mine: true }, 10)
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [uploadingCreate, setUploadingCreate] = useState(false)
  const [uploadingReply, setUploadingReply] = useState(false)
  const [revision, resetReply] = useState(0)
  const rows = (tickets.data || []).filter((row) => admin || row.userId === me.id)
  const current = rows.find((row) => row.id === selected)
  const statuses: Record<string, [string, BadgeProps['color']]> = {
    open: ['等待回复', 'warning'],
    answered: ['有新回复', 'brand'],
    closed: ['已关闭', 'subtle'],
  }
  async function submit(values: Row) {
    setBusy(true)
    try {
      const row = await rpc<Row>('support/tickets.create', values)
      setCreating(false)
      setSelected(row.id)
      tickets.reload()
      notify('success', '工单已提交')
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function close() {
    try {
      await rpc('support/tickets.close', { id: selected })
      tickets.reload()
      notify('success', '工单已关闭')
    } catch (e) {
      notify('error', errorText(e))
    }
  }
  return (
    <>
      <ResourceBar
        title={admin ? '工单管理' : '我的工单'}
        refresh={tickets.reload}
        error={tickets.error}
        createLabel={admin ? undefined : '提交工单'}
        onCreate={() => setCreating(true)}
      />
      <ResourceList
        title="工单"
        rows={rows}
        loading={tickets.loading}
        pageSize={10}
        empty={admin ? '暂无工单' : '还没有工单'}
        columns={[
          {
            key: 'subject',
            label: '主题',
            render: (row) => (
              <Link
                onClick={() => {
                  setSelected(row.id)
                }}
              >
                {row.subject}
              </Link>
            ),
          },
          ...(admin ? [{ key: 'email', label: '用户' }] : []),
          {
            key: 'status',
            label: '状态',
            render: (row) => (
              <Badge appearance="tint" color={statuses[row.status]?.[1]}>
                {statuses[row.status]?.[0] || row.status}
              </Badge>
            ),
          },
          { key: 'updatedAt', label: '更新时间', render: (row) => date(row.updatedAt) },
        ]}
      />
      {creating && (
        <PanelDialog
          title="提交工单"
          close={() => {
            if (!uploadingCreate) setCreating(false)
          }}
          submit={submit}
          busy={busy}
          disabled={uploadingCreate}
          accept="提交"
          cancel="取消"
        >
          <Field label="主题" required>
            <Input name="subject" required />
          </Field>
          <FieldGroup label="问题描述" required>
            <TicketEditor name="content" label="问题描述" onUploadingChange={setUploadingCreate} />
          </FieldGroup>
        </PanelDialog>
      )}
      <Drawer
        open={!!selected}
        position="end"
        size="medium"
        style={{ width: 'min(600px,100vw)' }}
        onOpenChange={(_, d) => {
          if (!d.open && !busy && !uploadingReply) setSelected(undefined)
        }}
      >
        <DrawerHeader>
          <DrawerHeaderTitle
            action={
              <Button
                icon={<Dismiss20Regular />}
                appearance="subtle"
                aria-label="关闭"
                disabled={busy || uploadingReply}
                onClick={() => setSelected(undefined)}
              />
            }
          >
            {current?.subject || '工单'}
          </DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody>
          {current && current.status !== 'closed' ? (
            <Button
              onClick={() =>
                prompt({
                  title: '关闭此工单？',
                  accept: '关闭工单',
                  cancel: '返回',
                  run: close,
                })
              }
            >
              关闭工单
            </Button>
          ) : undefined}
          {current ? (
            <>
              <dl className="detail-grid">
                <dt>状态</dt>
                <dd>{statuses[current.status]?.[0] || current.status}</dd>
                <dt>最近更新</dt>
                <dd>{date(current.updatedAt)}</dd>
              </dl>
              <div className="ticket-conversation">
                {current.thread && <div className="ticket-legacy">{current.thread}</div>}
                {(current.messages || []).map((entry: Row) => (
                  <article className="ticket-message" key={entry.id}>
                    <div className="ticket-message-meta">
                      <strong>{entry.author || '用户'}</strong>
                      <span>{date(entry.createdAt)}</span>
                    </div>
                    <TicketMarkdown value={String(entry.content || '')} />
                  </article>
                ))}
              </div>
              {current.status !== 'closed' && (
                <form
                  className="editor-form"
                  key={current.id}
                  onSubmit={submitFields(async (values) => {
                    if (busy || uploadingReply) return
                    setBusy(true)
                    try {
                      await rpc('support/tickets.reply', {
                        id: current.id,
                        ...values,
                      })
                      resetReply((v) => v + 1)
                      tickets.reload()
                      notify('success', '回复已发送')
                    } catch (e) {
                      notify('error', errorText(e))
                    } finally {
                      setBusy(false)
                    }
                  })}
                >
                  <FieldGroup required label="回复">
                    <TicketEditor
                      key={revision}
                      name="message"
                      label="回复"
                      onUploadingChange={setUploadingReply}
                    />
                  </FieldGroup>
                  <Button type="submit" appearance="primary" disabled={busy || uploadingReply}>
                    发送回复
                  </Button>
                </form>
              )}
            </>
          ) : (
            <Spinner size="small" />
          )}
        </DrawerBody>
      </Drawer>
    </>
  )
}
