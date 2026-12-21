import {
  Button,
  Input,
  Textarea,
  Toolbar,
  ToolbarButton,
  Tooltip,
} from '@fluentui/react-components'
import { Link20Regular, Image20Regular, Video20Regular } from '@fluentui/react-icons'
import { useFeedback } from './useFeedback'
import { useRef, useState } from 'react'
import type { ClipboardEvent } from 'react'
import { errorText, rpc } from '../api'
import { TicketMarkdown } from './TicketMarkdown'

type Props = {
  name: string
  label: string
  onUploadingChange?: (busy: boolean) => void
}
export function TicketEditor({ name, label, onUploadingChange }: Props) {
  const { notify } = useFeedback()
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState(false)
  const [linkType, setLinkType] = useState<'image' | 'video'>()
  const [url, setUrl] = useState('')
  const [value, onChange] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  function insert(text: string) {
    const node = area.current
    const current = node?.value ?? value
    const start = node?.selectionStart ?? current.length
    const end = node?.selectionEnd ?? start
    const before = current.slice(0, start)
    const after = current.slice(end)
    const prefix = before && !before.endsWith('\n') ? '\n' : ''
    const suffix = after && !after.startsWith('\n') ? '\n' : ''
    const next = before + prefix + text + suffix + after
    onChange(next)
    requestAnimationFrame(() => {
      node?.focus()
      node?.setSelectionRange(
        start + prefix.length + text.length,
        start + prefix.length + text.length,
      )
    })
  }
  async function upload(file: File) {
    if (uploading) return
    if (file.size > 2 * 1024 * 1024) {
      notify('error', '图片大小不能超过 2 MB')
      return
    }
    setUploading(true)
    onUploadingChange?.(true)
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
        reader.onerror = () => reject(new Error('图片读取失败'))
        reader.readAsDataURL(file)
      })
      const result = await rpc<{ url: string }>('support/attachments.create', { data })
      setPreview(false)
      insert(`![图片](${result.url})`)
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setUploading(false)
      onUploadingChange?.(false)
    }
  }
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const file = Array.from(event.clipboardData.files).find((item) =>
      item.type.startsWith('image/'),
    )
    if (file) {
      event.preventDefault()
      void upload(file)
    }
  }
  function addLink() {
    try {
      const parsed = new URL(url.trim())
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error()
      insert(`${linkType === 'image' ? '![图片]' : '[视频]'}(<${parsed.href}>)`)
      setLinkType(undefined)
      setUrl('')
      setPreview(false)
    } catch {
      notify('error', '请输入有效的 HTTP 或 HTTPS 链接')
    }
  }
  return (
    <div className="ticket-editor">
      <Toolbar aria-label="工单编辑" className="ticket-editor-toolbar">
        <div className="row-commands">
          <input
            ref={fileInput}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/gif,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void upload(file)
            }}
          />
          <Tooltip content={uploading ? '上传中…' : '上传图片'} relationship="label">
            <ToolbarButton
              type="button"
              icon={<Image20Regular />}
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            />
          </Tooltip>
          <Tooltip content="图片链接" relationship="label">
            <ToolbarButton
              type="button"
              icon={<Link20Regular />}
              onClick={() => setLinkType('image')}
            />
          </Tooltip>
          <Tooltip content="视频链接" relationship="label">
            <ToolbarButton
              type="button"
              icon={<Video20Regular />}
              onClick={() => setLinkType('video')}
            />
          </Tooltip>
        </div>
        <ToolbarButton type="button" onClick={() => setPreview((v) => !v)}>
          {preview ? '编辑' : '预览'}
        </ToolbarButton>
      </Toolbar>
      {linkType && (
        <div className="row-commands">
          <Input
            aria-label="链接地址"
            value={url}
            placeholder="https://"
            onChange={(_, d) => setUrl(d.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addLink()
              }
            }}
          />
          <Button type="button" onClick={addLink}>
            插入
          </Button>
          <Button
            type="button"
            onClick={() => {
              setLinkType(undefined)
              setUrl('')
            }}
          >
            取消
          </Button>
        </div>
      )}
      {preview && (
        <div className="ticket-preview">
          <TicketMarkdown value={value || '暂无内容'} />
        </div>
      )}
      <div hidden={preview && !!value}>
        <Textarea
          ref={area}
          name={name}
          aria-label={label}
          required
          value={value}
          onChange={(_, d) => onChange(d.value)}
          onPaste={paste}
          resize="vertical"
          rows={5}
        />
      </div>
    </div>
  )
}
