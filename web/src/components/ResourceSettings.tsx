import { useFeedback } from './useFeedback'
import { Button } from '@fluentui/react-components'
import { Settings20Regular } from '@fluentui/react-icons'
import { useState } from 'react'
import { errorText, pluginResourceTarget, rpc, useRpc, type Resource, type Row } from '../api'
import { ResourceDrawer } from './ResourceDrawer'

export function ResourceSettings({
  settings,
  pluginId,
  onSaved,
}: {
  settings: NonNullable<Resource['settings']>
  pluginId: string
  onSaved: () => void
}) {
  const { notify } = useFeedback()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const read = pluginResourceTarget(pluginId, settings.endpoint, 'get')
  const { data, loading, error, reload } = useRpc<Row>(open ? read.target : null, read.input)
  async function save(values: Row) {
    setSaving(true)
    try {
      const call = pluginResourceTarget(pluginId, settings.endpoint, 'update', values)
      await rpc(call.target, call.input)
      notify('success', '已保存')
      setOpen(false)
      onSaved()
    } catch (error) {
      notify('error', errorText(error))
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <Button
        icon={<Settings20Regular />}
        onClick={() => {
          reload()
          setOpen(true)
        }}
      >
        {settings.title}
      </Button>
      {open && error ? (
        <span role="alert" className="danger">
          {error}
        </span>
      ) : (
        <ResourceDrawer
          open={open}
          title={settings.title}
          pluginId={pluginId}
          fields={settings.fields}
          busy={saving}
          loading={loading}
          row={data}
          onClose={() => setOpen(false)}
          onSubmit={save}
        />
      )}
    </>
  )
}
