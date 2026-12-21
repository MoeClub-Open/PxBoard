import {
  Button,
  Input,
  MessageBar,
  MessageBarBody,
  Spinner,
  Field,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Textarea,
} from '@fluentui/react-components'
import { useFeedback } from './useFeedback'
import { PanelDialog } from './Feedback'
import { useEffect, useRef, useState } from 'react'
import { ResourceTabs } from './ResourceList'
import { errorText, pluginResourceTarget, rpc, type Row, useRpc } from '../api'

export default function MailTemplateEditor({
  template,
  pluginId,
  endpoint,
  onClose,
  onSaved,
}: {
  template: Row
  pluginId: string
  endpoint: string
  onClose: () => void
  onSaved: () => void
}) {
  const { notify } = useFeedback()
  const getCall = pluginResourceTarget(pluginId, endpoint, 'get', { id: template.id })
  const { data, loading, error } = useRpc<Row>(getCall.target, getCall.input)
  const [draft, setDraft] = useState<Row>({})
  const values: Row = {
    subject: data?.subject ?? '',
    text: data?.text ?? '',
    html: data?.html ?? '',
    ...draft,
  }
  function update(key: string, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setPreview(undefined)
    if (tab === 'preview') setTab('text')
  }
  const [tab, setTab] = useState('text')
  const [preview, setPreview] = useState<Row>()
  const [busy, setBusy] = useState<'save' | 'preview'>()
  const [activeField, setActiveField] = useState('text')
  const selection = useRef({ key: 'text', start: 0, end: 0 })
  useEffect(() => {
    if (data) {
      selection.current = { key: 'text', start: data.text.length, end: data.text.length }
    }
  }, [data])
  function remember(key: string, field: HTMLInputElement | HTMLTextAreaElement) {
    setActiveField(key)
    selection.current = { key, start: field.selectionStart || 0, end: field.selectionEnd || 0 }
  }
  function insert(token: string) {
    const { key, start, end } = selection.current
    const value = String(values[key] || '')
    update(key, value.slice(0, start) + token + value.slice(end))
    selection.current = { key, start: start + token.length, end: start + token.length }
    setPreview(undefined)
    setTab(key === 'html' ? 'html' : 'text')
    requestAnimationFrame(() => {
      const field = document.getElementById(`mail-template-${key}`) as
        HTMLInputElement | HTMLTextAreaElement | null
      field?.focus()
      field?.setSelectionRange(start + token.length, start + token.length)
    })
  }
  async function submit(mode: 'save' | 'preview') {
    if (!values.subject || !values.text) {
      setTab('text')
      notify('error', !values.subject ? '请填写邮件主题' : '请填写邮件正文')
      return
    }
    setBusy(mode)
    try {
      const call = pluginResourceTarget(
        pluginId,
        endpoint,
        mode === 'preview' ? 'preview' : 'update',
        {
          ...values,
          id: template.id,
        },
      )
      const result = await rpc(call.target, call.input)
      if (mode === 'preview') {
        setPreview(result)
        setTab('preview')
      } else {
        notify('success', '模板已保存')
        onSaved()
        onClose()
      }
    } catch (error) {
      notify('error', errorText(error))
    } finally {
      setBusy(undefined)
    }
  }
  return (
    <PanelDialog
      close={onClose}
      busy={!!busy}
      title={template.name}
      width={880}
      actions={
        <div className="row-commands">
          <Button disabled={!!busy} onClick={onClose}>
            取消
          </Button>
          <Button disabled={loading || !!error || !!busy} onClick={() => void submit('preview')}>
            预览
          </Button>
          <Button
            appearance="primary"
            disabled={loading || !!error || !!busy}
            onClick={() => void submit('save')}
          >
            保存
          </Button>
        </div>
      }
    >
      {error && (
        <MessageBar intent="error">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      {loading ? (
        <Spinner />
      ) : (
        data && (
          <div className="editor-form">
            <Field label="主题" required>
              <Input
                value={values.subject}
                disabled={!!busy}
                onChange={(_, d) => update('subject', d.value)}
                id="mail-template-subject"
                onFocus={(e) => remember('subject', e.currentTarget)}
                onSelect={(e) => remember('subject', e.currentTarget)}
              />
            </Field>
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <Button disabled={!!busy}>插入变量</Button>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  {(data.variables || [])
                    .filter((item: Row) => item.scope !== 'html' || activeField === 'html')
                    .map((item: Row) => (
                      <MenuItem key={item.token} onClick={() => insert(item.token)}>
                        {item.label} {item.token}
                      </MenuItem>
                    ))}
                </MenuList>
              </MenuPopover>
            </Menu>
            <div className="resource-bar">
              <ResourceTabs
                activeKey={tab}
                onChange={setTab}
                items={[
                  { key: 'text', label: '正文' },
                  { key: 'html', label: 'HTML 外观' },
                  { key: 'preview', label: '预览', disabled: !preview },
                ]}
              />
            </div>
            {tab !== 'preview' && (
              <Field label={tab === 'text' ? '正文' : 'HTML 外观'} required={tab === 'text'}>
                <Textarea
                  key={tab}
                  id={'mail-template-' + tab}
                  value={values[tab]}
                  disabled={!!busy}
                  onChange={(_, d) => update(tab, d.value)}
                  rows={tab === 'text' ? 10 : 12}
                  resize="vertical"
                  className={tab === 'html' ? 'code-field' : undefined}
                  spellCheck={tab === 'text'}
                  onFocus={(e) => remember(tab, e.currentTarget)}
                  onSelect={(e) => remember(tab, e.currentTarget)}
                />
              </Field>
            )}
            {tab === 'preview' && preview && (
              <>
                <strong>{preview.subject}</strong>
                {preview.html ? (
                  <iframe
                    title="邮件预览"
                    sandbox=""
                    referrerPolicy="no-referrer"
                    srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https: http:;">${preview.html}`}
                    style={{
                      width: '100%',
                      height: 390,
                      border: '1px solid var(--px-border)',
                      borderRadius: 6,
                    }}
                  />
                ) : (
                  <div style={{ whiteSpace: 'pre-wrap' }}>{preview.text}</div>
                )}
              </>
            )}
          </div>
        )
      )}
    </PanelDialog>
  )
}
