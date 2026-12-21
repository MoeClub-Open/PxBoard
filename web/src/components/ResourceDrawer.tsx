import { useId } from 'react'
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerHeaderTitle,
  Spinner,
} from '@fluentui/react-components'
import { Dismiss20Regular } from '@fluentui/react-icons'
import type { Field, Row } from '../api'
import { ResourceForm } from './Fields'
import { formValues } from './formValues'

// One form lifecycle for resources, row actions and resource settings.
export function ResourceDrawer({
  open,
  busy,
  loading,
  title,
  confirm = '保存',
  layout = '',
  fields,
  pluginId,
  row,
  action,
  onClose,
  onSubmit,
}: {
  open: boolean
  busy: boolean
  loading?: boolean
  title?: string
  confirm?: string
  layout?: string
  fields: Field[]
  pluginId: string
  row?: Row
  action?: boolean
  onClose: () => void
  onSubmit: (values: Row) => void
}) {
  const id = useId()
  const width = fields.some((f) => f.type === 'code') ? 920 : layout ? 728 : 592
  return (
    <Drawer
      open={open}
      position="end"
      size="medium"
      className="resource-drawer"
      style={{ width: `min(100vw, ${width}px)` }}
      onOpenChange={(_, d) => {
        if (!d.open && !busy) onClose()
      }}
    >
      <DrawerHeader>
        <DrawerHeaderTitle
          action={
            <Button
              icon={<Dismiss20Regular />}
              appearance="subtle"
              aria-label="关闭"
              disabled={busy}
              onClick={onClose}
            />
          }
        >
          {title}
        </DrawerHeaderTitle>
      </DrawerHeader>
      <DrawerBody>
        {loading ? (
          <Spinner size="small" label="正在加载" />
        ) : (
          open && (
            <ResourceForm
              id={id}
              className={'editor-form ' + layout}
              fields={fields}
              row={row}
              pluginId={pluginId}
              initial={formValues(fields, action ? undefined : row, pluginId)}
              busy={busy}
              onSave={onSubmit}
            />
          )
        )}
      </DrawerBody>
      <DrawerFooter>
        <Button appearance="primary" disabled={busy || loading} type="submit" form={id}>
          {busy ? '正在提交…' : confirm}
        </Button>
        <Button disabled={busy} onClick={onClose}>
          取消
        </Button>
      </DrawerFooter>
    </Drawer>
  )
}
