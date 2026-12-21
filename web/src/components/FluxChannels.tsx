import {
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
  Badge,
  Button,
  Field,
  Input,
  Select,
  Switch,
  Textarea,
} from '@fluentui/react-components'
import { Add20Regular, Delete20Regular } from '@fluentui/react-icons'
import { useFeedback } from './useFeedback'
import { useState, type ReactNode } from 'react'
import type { Row } from '../api'

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function textOf(row: Row, ...keys: string[]): string {
  for (const key of keys) {
    const val = row[key]
    if (val !== undefined && val !== null && String(val) !== '') {
      return String(val)
    }
  }
  return ''
}

function formatHeaders(raw: unknown): string {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ''
  return Object.entries(raw as Record<string, unknown>)
    .map(([k, v]) => k + ': ' + String(v ?? ''))
    .join('\n')
}

function parseHeaders(text: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    const val = line.slice(idx + 1).trim()
    if (key) result[key] = val
  }
  return result
}

const securityLabels: Record<string, string> = {
  obfs: '加密',
  tls: 'TLS',
}

export function FluxChannels({
  value = [],
  onChange,
}: {
  value?: Row[]
  onChange?: (value: Row[]) => void
}) {
  const [headerDrafts, setHeaderDrafts] = useState<Record<string, string>>({})
  // Row identities survive edits to the channel ID and deletion of neighbouring rows.
  const [keys, setKeys] = useState(() => value.map(() => crypto.randomUUID()))
  const { prompt } = useFeedback()
  const [open, setOpen] = useState<string[]>(() => {
    if (
      value.length > 0 &&
      (value.length === 1 || !textOf(value[0], 'connectHost', 'connect_host', 'server'))
    ) {
      return [keys[0]]
    }
    return []
  })

  const enabledRows = value.filter((row) => row.enabled !== false)
  const anchorCandidates = [
    ...enabledRows.filter((row) => {
      const r = textOf(row, 'role') || 'primary'
      return r === 'prefer' || r === 'primary'
    }),
    ...enabledRows.filter((row) => (textOf(row, 'role') || 'primary') !== 'backup'),
    ...enabledRows,
  ]
  const primaryHost =
    anchorCandidates
      .map((row) => textOf(row, 'connectHost', 'connect_host', 'server'))
      .find(Boolean) || ''
  const primaryPorts =
    anchorCandidates
      .map((row) => textOf(row, 'connectPorts', 'connect_ports', 'ports'))
      .find(Boolean) || ''

  const patchRow = (index: number, patch: Record<string, unknown>, cleanupKeys: string[] = []) => {
    if (!onChange) return
    const nextRows = value.map((row, i) => {
      if (i !== index) return row
      const updated: Row = { ...row }
      for (const obsolete of cleanupKeys) delete updated[obsolete]
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '') delete updated[k]
        else updated[k] = v
      }
      return updated
    })
    onChange(nextRows)
  }

  const field = (label: string, element: ReactNode) => <Field label={label}>{element}</Field>

  const grid = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: 12,
  } as const

  return (
    <div className="editor-form">
      {value.length > 0 && (
        <Accordion
          collapsible
          multiple
          openItems={open}
          onToggle={(_, d) => setOpen(d.openItems.map(String))}
        >
          {value.map((channel, index) => {
            const rowKey = keys[index]
            const id = textOf(channel, 'id')
            const enabled = channel.enabled !== false
            const transport = textOf(channel, 'transport') || 'tcp'
            const httpMode = textOf(channel, 'httpMode', 'http_mode') || 'ws'
            const rawSecurity = textOf(channel, 'security')
            const security = rawSecurity === 'tls' ? 'tls' : 'obfs'
            const certMode = textOf(channel, 'certMode', 'cert_mode') || 'inherit'
            const explicitPorts = textOf(channel, 'connectPorts', 'connect_ports', 'ports')
            const portsSummary = explicitPorts || primaryPorts || '未填端口'
            const hostSummary = textOf(channel, 'connectHost', 'connect_host', 'server')
            const displayHost = hostSummary || primaryHost
            const rawRole = textOf(channel, 'role') || 'primary'
            const role = transport !== 'udp' && rawRole === 'udp_relay' ? 'primary' : rawRole
            const headersObj = channel.httpHeaders ?? channel.http_headers

            return (
              <AccordionItem key={rowKey} value={rowKey}>
                <div className="list-heading">
                  <AccordionHeader>
                    <span className="row-commands">
                      <strong>{id || '未命名通道'}</strong>
                      <Badge appearance="tint" color="subtle">
                        {transport.toUpperCase()}
                      </Badge>
                      <Badge appearance="tint" color="subtle">
                        {securityLabels[security] || security}
                      </Badge>
                      {role === 'prefer' && (
                        <Badge appearance="tint" color="brand">
                          优先
                        </Badge>
                      )}
                      {role === 'udp_relay' && (
                        <Badge appearance="tint" color="brand">
                          UDP 转发
                        </Badge>
                      )}
                      {role === 'backup' && (
                        <Badge appearance="tint" color="warning">
                          热备
                        </Badge>
                      )}
                      {!enabled && (
                        <Badge appearance="tint" color="subtle">
                          已停用
                        </Badge>
                      )}
                      <span className="muted">
                        {displayHost ? displayHost + ':' + portsSummary : portsSummary}
                      </span>
                    </span>
                  </AccordionHeader>
                  <Button
                    type="button"
                    appearance="subtle"
                    aria-label={'删除通道' + id}
                    icon={<Delete20Regular />}
                    onClick={() =>
                      prompt({
                        title: '删除此通道？',
                        danger: true,
                        accept: '删除',
                        run: () => {
                          setKeys(keys.filter((_, i) => i !== index))
                          onChange?.(value.filter((_, i) => i !== index))
                        },
                      })
                    }
                  />
                </div>
                <AccordionPanel>
                  <div className="editor-form">
                    <div style={grid}>
                      {field(
                        '启用通道',
                        <div>
                          <Switch
                            checked={enabled}
                            onChange={(_, { checked }) => patchRow(index, { enabled: checked })}
                          />
                        </div>,
                      )}
                      {field(
                        '通道标识',
                        <Input
                          placeholder="例如 tcp-v4"
                          value={id}
                          onChange={(e) => patchRow(index, { id: e.target.value })}
                        />,
                      )}
                      {field(
                        '调度优先级',
                        <Select
                          value={role}
                          onChange={(_, { value: v }) => patchRow(index, { role: v })}
                        >
                          {(transport === 'udp'
                            ? [
                                { label: '与 TCP 同级（主用）', value: 'primary' },
                                { label: '用于 UDP 转发', value: 'udp_relay' },
                                { label: '高于 TCP（优先）', value: 'prefer' },
                                { label: '热备（仅容灾切换）', value: 'backup' },
                              ]
                            : [
                                { label: '主用（均衡调度）', value: 'primary' },
                                { label: '优先使用', value: 'prefer' },
                                { label: '热备（仅容灾切换）', value: 'backup' },
                              ]
                          ).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>,
                      )}
                      {field(
                        '权重',
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          step={1}
                          value={String(
                            (typeof channel.weight === 'number' ? channel.weight : 100) ?? '',
                          )}
                          onChange={(_, d) => {
                            const v = d.value ? Number(d.value) : null
                            patchRow(index, { weight: v ?? 100 })
                          }}
                          style={{ width: '100%' }}
                        />,
                      )}
                    </div>

                    <div style={grid}>
                      {field(
                        '连接地址',
                        <Input
                          placeholder={
                            index === 0 || !primaryHost
                              ? '填写连接域名或 IP'
                              : '留空沿用 ' + primaryHost
                          }
                          value={hostSummary}
                          onChange={(e) =>
                            patchRow(index, { connectHost: e.target.value }, [
                              'connect_host',
                              'server',
                            ])
                          }
                        />,
                      )}
                      {field(
                        '连接端口 / 端口段',
                        <Input
                          placeholder={
                            index === 0 || !primaryPorts
                              ? '如 25566 或 20000-20020'
                              : '留空沿用 ' + primaryPorts
                          }
                          value={explicitPorts}
                          onChange={(e) =>
                            patchRow(index, { connectPorts: e.target.value }, [
                              'connect_ports',
                              'ports',
                            ])
                          }
                        />,
                      )}
                      {field(
                        '地址栈偏好',
                        <Select
                          value={textOf(channel, 'ipVersion', 'ip_version') || 'auto'}
                          onChange={(_, { value: v }) =>
                            patchRow(index, { ipVersion: v }, ['ip_version'])
                          }
                        >
                          {[
                            { label: '双栈自动', value: 'auto' },
                            { label: '仅 IPv4', value: 'ipv4' },
                            { label: '仅 IPv6', value: 'ipv6' },
                          ].map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>,
                      )}
                      {field(
                        '本地监听地址',
                        <Input
                          placeholder="留空双栈监听"
                          value={textOf(channel, 'listenIp', 'listen_ip')}
                          onChange={(e) =>
                            patchRow(index, { listenIp: e.target.value }, ['listen_ip'])
                          }
                        />,
                      )}
                      {field(
                        '本地监听端口',
                        <Input
                          placeholder="留空与连接端口一致"
                          value={textOf(channel, 'listenPorts', 'listen_ports')}
                          onChange={(e) =>
                            patchRow(index, { listenPorts: e.target.value }, ['listen_ports'])
                          }
                        />,
                      )}
                    </div>

                    <div style={grid}>
                      {field(
                        '传输方式',
                        <Select
                          value={transport}
                          onChange={(_, { value: v }) => {
                            const nextPatch: Record<string, unknown> = { transport: v }
                            const cleanup = ['http_mode', 'http_host', 'http_path', 'http_headers']
                            if (v !== 'http') {
                              cleanup.push('httpMode', 'httpHost', 'httpPath', 'httpHeaders')
                            } else if (!textOf(channel, 'httpMode', 'http_mode')) {
                              nextPatch.httpMode = 'ws'
                            }
                            if (v === 'udp' && certMode === 'origin_plain') {
                              nextPatch.certMode = 'inherit'
                              cleanup.push('cert_mode')
                            }
                            if (v !== 'udp' && rawRole === 'udp_relay') {
                              nextPatch.role = 'primary'
                            }
                            patchRow(index, nextPatch, cleanup)
                          }}
                        >
                          {[
                            { label: 'TCP', value: 'tcp' },
                            { label: 'UDP (QUIC)', value: 'udp' },
                            { label: 'HTTP / 反代', value: 'http' },
                          ].map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>,
                      )}
                      {transport === 'http' &&
                        field(
                          'HTTP 封装模式',
                          <Select
                            value={httpMode}
                            onChange={(_, { value: v }) =>
                              patchRow(index, { httpMode: v }, ['http_mode'])
                            }
                          >
                            {[
                              { label: 'WebSocket', value: 'ws' },
                              { label: 'HTTP Upgrade', value: 'httpupgrade' },
                              { label: 'HTTP/2', value: 'h2' },
                            ].map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </Select>,
                        )}
                      {transport === 'http' &&
                        field(
                          '请求 Host',
                          <Input
                            placeholder="留空跟随连接地址"
                            value={textOf(channel, 'httpHost', 'http_host')}
                            onChange={(e) =>
                              patchRow(index, { httpHost: e.target.value }, ['http_host'])
                            }
                          />,
                        )}
                      {transport === 'http' &&
                        field(
                          '请求路径',
                          <Input
                            placeholder="/"
                            value={textOf(channel, 'httpPath', 'http_path')}
                            onChange={(e) =>
                              patchRow(index, { httpPath: e.target.value }, ['http_path'])
                            }
                          />,
                        )}
                      {field(
                        '安全方式',
                        <Select
                          value={security}
                          onChange={(_, { value: v }) => {
                            const nextPatch: Record<string, unknown> = { security: v }
                            const cleanup = [
                              'privateKey',
                              'private_key',
                              'publicKey',
                              'public_key',
                              'obfsKey',
                              'obfs_key',
                              'shortId',
                              'short_id',
                              'dest',
                              'reality',
                            ]
                            if (v === 'tls' && !textOf(channel, 'certMode', 'cert_mode')) {
                              nextPatch.certMode = 'inherit'
                            }
                            if (v !== 'tls') {
                              cleanup.push(
                                'certMode',
                                'cert_mode',
                                'certPath',
                                'cert_path',
                                'keyPath',
                                'key_path',
                                'sni',
                                'insecure',
                                'allow_insecure',
                              )
                            }
                            patchRow(index, nextPatch, cleanup)
                          }}
                        >
                          {[
                            { label: 'X25519 混淆', value: 'obfs' },
                            { label: 'TLS 证书', value: 'tls' },
                          ].map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>,
                      )}
                    </div>

                    {transport === 'http' &&
                      field(
                        '自定义请求头（每行 Header: Value）',
                        <Textarea
                          rows={2}
                          resize="vertical"
                          placeholder="X-Custom-Header: value"
                          value={headerDrafts[rowKey] ?? formatHeaders(headersObj)}
                          onChange={(e) => {
                            const raw = e.target.value
                            setHeaderDrafts((prev) => ({ ...prev, [rowKey]: raw }))
                            const parsed = parseHeaders(raw)
                            patchRow(
                              index,
                              { httpHeaders: Object.keys(parsed).length ? parsed : undefined },
                              ['http_headers'],
                            )
                          }}
                          onBlur={() =>
                            setHeaderDrafts((prev) => {
                              const next = { ...prev }
                              delete next[rowKey]
                              return next
                            })
                          }
                        />,
                      )}

                    {security === 'tls' && (
                      <div style={grid}>
                        {field(
                          '服务端证书方式',
                          <Select
                            value={certMode}
                            onChange={(_, { value: v }) =>
                              patchRow(index, { certMode: v }, ['cert_mode'])
                            }
                          >
                            {[
                              { label: '复用节点证书', value: 'inherit' },
                              { label: '独立本地文件', value: 'file' },
                              {
                                label: '前置反代终止 TLS（本地明文）',
                                value: 'origin_plain',
                                disabled: transport === 'udp',
                              },
                            ].map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </Select>,
                        )}
                        {field(
                          'TLS 域名（SNI）',
                          <Input
                            placeholder="留空跟随连接地址"
                            value={textOf(channel, 'sni')}
                            onChange={(e) => patchRow(index, { sni: e.target.value })}
                          />,
                        )}
                        {certMode === 'file' &&
                          field(
                            '证书文件路径',
                            <Input
                              placeholder="/etc/ssl/cert.pem"
                              value={textOf(channel, 'certPath', 'cert_path')}
                              onChange={(e) =>
                                patchRow(index, { certPath: e.target.value }, ['cert_path'])
                              }
                            />,
                          )}
                        {certMode === 'file' &&
                          field(
                            '私钥文件路径',
                            <Input
                              placeholder="/etc/ssl/key.pem"
                              value={textOf(channel, 'keyPath', 'key_path')}
                              onChange={(e) =>
                                patchRow(index, { keyPath: e.target.value }, ['key_path'])
                              }
                            />,
                          )}
                        {field(
                          '跳过客户端证书校验',
                          <div>
                            <Switch
                              checked={Boolean(channel.insecure ?? channel.allow_insecure)}
                              onChange={(_, { checked }) =>
                                patchRow(index, { insecure: checked || undefined }, [
                                  'allow_insecure',
                                ])
                              }
                            />
                          </div>,
                        )}
                      </div>
                    )}

                    {security === 'obfs' && (
                      <div style={grid}>
                        {field(
                          '通道私钥（X25519）',
                          <div className="paired-fields">
                            <Input
                              placeholder="留空保存时自动生成 X25519 密钥对"
                              value={textOf(channel, 'privateKey', 'private_key')}
                              onChange={(e) =>
                                patchRow(index, { privateKey: e.target.value }, [
                                  'private_key',
                                  'publicKey',
                                  'public_key',
                                  'obfsKey',
                                  'obfs_key',
                                ])
                              }
                            />
                            {(textOf(channel, 'privateKey', 'private_key') !== '' ||
                              textOf(channel, 'publicKey', 'public_key') !== '') && (
                              <Button
                                onClick={() =>
                                  patchRow(index, {}, [
                                    'privateKey',
                                    'private_key',
                                    'publicKey',
                                    'public_key',
                                    'obfsKey',
                                    'obfs_key',
                                  ])
                                }
                              >
                                重置密钥对
                              </Button>
                            )}
                          </div>,
                        )}
                        {textOf(channel, 'publicKey', 'public_key') !== '' &&
                          field(
                            '通道公钥（订阅下发）',
                            <Input readOnly value={textOf(channel, 'publicKey', 'public_key')} />,
                          )}
                      </div>
                    )}
                  </div>
                </AccordionPanel>
              </AccordionItem>
            )
          })}
        </Accordion>
      )}
      <Button
        icon={<Add20Regular />}
        onClick={() => {
          const row: Row = {
            id: 'ch-' + randomHex(2),
            enabled: true,
            transport: 'tcp',
            ipVersion: 'auto',
            security: 'obfs',
            role: 'primary',
            weight: 100,
          }
          const rowKey = crypto.randomUUID()
          setKeys([...keys, rowKey])
          onChange?.([...value, row])
          setOpen((keys) => [...keys, rowKey])
        }}
      >
        添加通道
      </Button>
    </div>
  )
}
