import { useLayoutEffect, useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  Button,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Toaster,
  Toast,
  ToastTitle,
  ToastTrigger,
  useId,
  useToastController,
} from '@fluentui/react-components'
import { Dismiss20Regular } from '@fluentui/react-icons'

import { Feedback, type Intent, type Prompt } from './useFeedback'
import { submitFields } from './formSubmit'

// A command can open a second result dialog. Only close the prompt that started it.
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const id = useId('notifications')
  const { dispatchToast } = useToastController(id)
  const [current, setCurrent] = useState<Prompt>()
  const [busy, setBusy] = useState(false)
  const notify = useCallback(
    (intent: Intent, text: string) => {
      dispatchToast(
        <Toast>
          <ToastTitle
            action={
              <ToastTrigger>
                <Button
                  appearance="transparent"
                  aria-label="关闭通知"
                  icon={<Dismiss20Regular />}
                />
              </ToastTrigger>
            }
          >
            {text}
          </ToastTitle>
        </Toast>,
        { intent },
      )
    },
    [dispatchToast],
  )
  const context = useMemo(() => ({ notify, prompt: setCurrent }), [notify])
  return (
    <Feedback.Provider value={context}>
      {children}
      <Toaster toasterId={id} position="top-end" />
      {current && (
        <PanelDialog
          title={current.title}
          close={() => setCurrent(undefined)}
          busy={busy}
          accept={current.accept ?? '确定'}
          cancel={current.run ? (current.cancel ?? '取消') : undefined}
          danger={current.danger}
          submit={async (values) => {
            if (busy) return
            setBusy(true)
            try {
              await current.run?.(values)
              setCurrent((active) => (active === current ? undefined : active))
            } catch {
              // The command reports its own error. Keep the form available for retry.
            } finally {
              setBusy(false)
            }
          }}
        >
          {current.content}
        </PanelDialog>
      )}
    </Feedback.Provider>
  )
}

type PanelProps = {
  title: ReactNode
  children: ReactNode
  close: () => void
  busy?: boolean
  disabled?: boolean
  accept?: string
  cancel?: string
  danger?: boolean
  width?: number
  actions?: ReactNode
  submit?: (values: Record<string, string>) => void
}
export function PanelDialog({
  title,
  children,
  close,
  busy,
  disabled,
  accept,
  cancel,
  danger,
  width,
  actions,
  submit,
}: PanelProps) {
  const id = useId('dialog-form')
  // A command can open this dialog from a drawer without a Fluent DialogTrigger.
  useLayoutEffect(() => {
    const trigger = document.activeElement
    if (!(trigger instanceof HTMLElement)) return
    const parent = trigger.closest<HTMLElement>('[role="dialog"]')
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return
        const target = trigger.isConnected ? trigger : parent
        target?.focus({ preventScroll: true })
      })
    }
  }, [])
  const dismiss = (cancel || !submit) && (
    <Button disabled={busy} onClick={close}>
      {cancel ?? '关闭'}
    </Button>
  )
  return (
    <Dialog
      open
      modalType={danger ? 'alert' : 'modal'}
      onOpenChange={(_, d) => {
        if (!busy && !d.open) close()
      }}
    >
      <DialogSurface
        style={width ? { width: 'min(' + width + 'px, 100vw)', maxWidth: '100vw' } : undefined}
      >
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            {submit ? (
              <form
                className="dialog-fields"
                id={id}
                onSubmit={submitFields((values) => {
                  if (!busy && !disabled) submit(values)
                })}
              >
                {children}
              </form>
            ) : (
              children
            )}
          </DialogContent>
          <DialogActions>
            {actions ?? (
              <>
                {danger && dismiss}
                {submit && (
                  <Button type="submit" form={id} appearance="primary" disabled={busy || disabled}>
                    {busy ? '处理中…' : (accept ?? '保存')}
                  </Button>
                )}
                {!danger && dismiss}
              </>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
