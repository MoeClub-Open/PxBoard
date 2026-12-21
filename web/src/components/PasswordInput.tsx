import { useState } from 'react'
import { Button, Input, type InputProps } from '@fluentui/react-components'
import { Eye20Regular, EyeOff20Regular } from '@fluentui/react-icons'

// Forward form IDs, validation state and autocomplete to the native password input.
export function PasswordInput(props: InputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      contentAfter={
        <Button
          type="button"
          size="small"
          appearance="transparent"
          icon={visible ? <EyeOff20Regular /> : <Eye20Regular />}
          aria-label={visible ? '隐藏密码' : '显示密码'}
          onClick={() => setVisible(!visible)}
        />
      }
    />
  )
}
