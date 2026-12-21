import type { Field, Resource, Row } from '../api'

// Only an exact owner/renderer pair can select a built-in view.
export function resourceLayout(plugin: string, resource: Resource, compact: boolean) {
  const common = {
    columns: resource.columns,
    searchPlaceholder: '搜索' + resource.title,
    extraSearch: undefined as ((row: Row) => string) | undefined,
    deleteMessage: () => '此操作无法撤销。',
    refreshWorkspace: true,
    editorClass: '',
    fit: false,
    editor: undefined as 'campaign' | 'template' | undefined,
  }
  if (plugin === 'notifications') {
    if (resource.renderer === 'mail-templates') common.editor = 'template'
    if (resource.renderer === 'mail-campaigns') common.editor = 'campaign'
  }
  if (plugin !== 'nodes' || resource.renderer !== 'nodes') return common
  // Compose cells for the screen only. CSV and search retain every source column.
  const names: Record<string, [string, string]> = {
    name: ['显示名称', compact ? 'nodeSummary' : 'nodeName'],
    host: ['接入地址', 'nodeAddress'],
    protocol: ['协议', 'nodeProtocol'],
    trafficRate: ['倍率', 'nodeRate'],
    enabled: ['服务与订阅', 'nodeState'],
  }
  const columns = resource.columns
    .filter((f) => (compact ? f.key === 'name' : !['remark', 'port', 'visible'].includes(f.key)))
    .map((f) => (names[f.key] ? { ...f, label: names[f.key][0], type: names[f.key][1] } : f))
  return {
    ...common,
    columns,
    searchPlaceholder: '搜索名称、备注、地址或分组',
    extraSearch: addressText,
    deleteMessage: (row: Row) =>
      `将删除「${row.name}」${row.remark ? '（备注名 ' + row.remark + '）' : ''}，此操作无法撤销。`,
    refreshWorkspace: false,
    editorClass: 'node-editor',
    fit: compact,
  }
}
function addressText(row: Row) {
  return (row.endpoints || []).map((ep: Row) => [ep.host, ep.port, ep.name].join(' ')).join('\n')
}

export function validateEndpoints(value: unknown) {
  if (!Array.isArray(value) || !value.length) throw new Error('请至少填写一个接入地址')
  for (const [i, item] of value.entries()) {
    if (!String(item?.host ?? '').trim()) throw new Error('请填写第 ' + (i + 1) + ' 个连接地址')
    const port = Number(item.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error('第 ' + (i + 1) + ' 个端口应在 1 到 65535 之间')
  }
}

export function conditionValue(
  plugin: string | undefined,
  field: Field | undefined,
  value: unknown,
) {
  if (plugin === 'nodes' && field?.type === 'fluxChannels' && Array.isArray(value)) {
    const inherited = value.some(
      (ch) =>
        ch &&
        ch.enabled !== false &&
        String(ch.security).toLowerCase() === 'tls' &&
        (String(ch.certMode ?? ch.cert_mode ?? '').toLowerCase() || 'inherit') === 'inherit',
    )
    return inherited ? 'tls_inherit' : 'no_tls_inherit'
  }
  return String(value ?? '')
}

// Resolve dependent field types in one place for display, initialization and submission.
export function fieldDependency(plugin: string | undefined, field: Field) {
  if (plugin === 'commerce' && field.type === 'discount')
    return {
      key: 'type',
      resolve: (row: Row) =>
        row.type === 'fixed'
          ? { ...field, type: 'money', label: '优惠金额' }
          : { ...field, type: 'number', label: '优惠比例（%）' },
    }
}

// These controls share an array wire format. Unknown field names keep generic serialization.
const listOwners = {
  periods: 'commerce',
  siteRoutes: 'branding',
  siteFeatures: 'branding',
  fluxChannels: 'nodes',
  nodeEndpoints: 'nodes',
} as const
export function listField(plugin: string | undefined, field: Field) {
  const type = field.type as keyof typeof listOwners
  if (!plugin || listOwners[type] !== plugin) return
  return { kind: type, validate: type === 'nodeEndpoints' ? validateEndpoints : undefined }
}
