import { Button, Tooltip } from '@fluentui/react-components'
import { Copy16Regular } from '@fluentui/react-icons'
import { useFeedback } from './useFeedback'
export function CopyText({ value, label }: { value: string; label?: string }) {
  const { notify } = useFeedback()
  return (
    <span className="copy-text">
      {label ?? value}
      <Tooltip content="复制" relationship="label">
        <Button
          type="button"
          aria-label="复制"
          appearance="subtle"
          size="small"
          icon={<Copy16Regular />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(String(value))
              notify('success', '已复制')
            } catch {
              notify('error', '复制失败，请手动复制')
            }
          }}
        />
      </Tooltip>
    </span>
  )
}
