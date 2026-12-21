import {
  Button,
  Input,
  Select,
  Spinner,
  Field,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Textarea,
} from '@fluentui/react-components'
import { useFeedback } from './useFeedback'
import { PanelDialog } from './Feedback'
import { useRef, useState } from 'react'
import { errorText, pluginResourceTarget, rpc, useRpc } from '../api'
import type { Row } from '../api'

export default function MailCampaignEditor({
  campaign,
  pluginId,
  endpoint,
  onClose,
  onSaved,
}: {
  campaign: Row
  pluginId: string
  endpoint: string
  onClose: () => void
  onSaved: () => void
}) {
  const { notify, prompt } = useFeedback()
  const getCall = pluginResourceTarget(pluginId, endpoint, 'get', { id: campaign.id })
  const fetched = useRpc<Row>(campaign.id ? getCall.target : null, getCall.input)
  const [saved, setRow] = useState<Row>()
  const row = saved ?? fetched.data ?? campaign
  const [preview, setPreview] = useState<Row>()
  const [pending, setBusy] = useState(false)
  const busy = pending || fetched.loading
  const [error, setError] = useState('')
  const [target, setTarget] = useState<string>()
  const audience = target ?? row.audience ?? 'all'
  const editable = !fetched.error && (!row.id || ['draft', 'ready'].includes(String(row.status)))
  const form = useRef<HTMLFormElement>(null)
  async function save(andPreview: boolean) {
    if (!editable || busy || !form.current?.reportValidity()) return
    const values = Object.fromEntries(new FormData(form.current))
    setBusy(true)
    setError('')
    try {
      const saveCall = pluginResourceTarget(
        pluginId,
        endpoint,
        row.id ? 'update' : 'create',
        row.id ? { ...values, id: row.id } : values,
      )
      const saved = await rpc<Row>(saveCall.target, saveCall.input)
      setRow(saved)
      onSaved()
      if (andPreview) {
        const previewCall = pluginResourceTarget(pluginId, endpoint, 'preview', { id: saved.id })
        const result = await rpc<Row>(previewCall.target, previewCall.input)
        setPreview(result)
        setRow({ ...saved, status: 'ready', total: result.total })
        onSaved()
      } else {
        notify('success', '草稿已保存')
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function start() {
    if (!preview) return
    prompt({
      title: `向 ${preview.total} 位用户发送邮件？`,
      content: '邮件按发送上限分批投递。已发送的邮件无法撤回。',
      accept: '开始发送',
      cancel: '取消',
      run: async () => {
        const startCall = pluginResourceTarget(pluginId, endpoint, 'start', {
          id: row.id,
          total: preview.total,
        })
        try {
          await rpc(startCall.target, startCall.input)
        } catch (e) {
          notify('error', errorText(e))
          throw e
        }
        notify('success', '任务已开始，可在列表查看进度或暂停')
        onSaved()
        onClose()
      },
    })
  }
  return (
    <PanelDialog
      width={820}
      title={row.id ? '批量邮件通知' : '新建邮件通知'}
      close={onClose}
      busy={pending}
      actions={
        editable ? (
          <div className="row-commands">
            <Button disabled={pending} onClick={onClose}>
              取消
            </Button>
            <Button disabled={busy} onClick={() => void save(false)}>
              保存草稿
            </Button>
            <Button disabled={busy} onClick={() => void save(true)}>
              预览收件人与邮件
            </Button>
            <Button appearance="primary" disabled={busy || !preview} onClick={start}>
              开始发送
            </Button>
          </div>
        ) : (
          <Button onClick={onClose}>关闭</Button>
        )
      }
    >
      {(error || fetched.error) && (
        <MessageBar intent="error">
          <MessageBarBody>{error || fetched.error}</MessageBarBody>
        </MessageBar>
      )}
      {fetched.loading ? (
        <Spinner />
      ) : (
        <form
          className="editor-form"
          ref={form}
          onSubmit={(e) => e.preventDefault()}
          onChange={() => setPreview(undefined)}
        >
          <Field label="邮件主题" required>
            <Input
              name="subject"
              required
              defaultValue={row.subject}
              disabled={!editable || busy}
            />
          </Field>
          <Field label="正文" required>
            <Textarea
              name="body"
              required
              rows={7}
              defaultValue={row.body}
              disabled={!editable || busy}
            />
          </Field>
          <Field label="收件范围">
            <Select
              name="audience"
              value={audience}
              disabled={!editable || busy}
              onChange={(_, d) => setTarget(d.value)}
            >
              <option value="all">所有正常用户（不含管理员）</option>
              <option value="selected">指定用户邮箱</option>
            </Select>
          </Field>
          {audience === 'selected' ? (
            <Field label="用户邮箱" required>
              <Textarea
                name="emails"
                required
                rows={3}
                placeholder="每行一个邮箱，也可用逗号分隔"
                defaultValue={row.emails}
                disabled={!editable || busy}
              />
            </Field>
          ) : (
            <Field label="筛选邮箱或名称（可选）">
              <Input name="search" defaultValue={row.search} disabled={!editable || busy} />
            </Field>
          )}
        </form>
      )}
      {!editable && (
        <dl className="detail-grid">
          <dt>收件人</dt>
          <dd>{row.total}</dd>
          <dt>已发送</dt>
          <dd>{row.sentCount}</dd>
          <dt>失败</dt>
          <dd>{row.failedCount}</dd>
        </dl>
      )}
      {preview && (
        <>
          <MessageBar>
            <MessageBarBody>
              <MessageBarTitle>共 {preview.total} 位收件人</MessageBarTitle>
              {preview.sampleEmails.join('、')}
              {preview.total > 20 ? ' …' : ''}
            </MessageBarBody>
          </MessageBar>
          <h3>{preview.subject}</h3>
          {preview.html ? (
            <iframe
              title="群发邮件预览"
              sandbox=""
              srcDoc={preview.html}
              style={{ width: '100%', height: 320, border: '1px solid var(--px-border)' }}
            />
          ) : (
            <p style={{ whiteSpace: 'pre-wrap' }}>{preview.text}</p>
          )}
        </>
      )}
    </PanelDialog>
  )
}
