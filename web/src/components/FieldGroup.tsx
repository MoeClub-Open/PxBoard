import { Field, FieldContextProvider, type FieldProps } from '@fluentui/react-components'
import type { ReactNode } from 'react'

// Label the group once. Its inputs must not inherit a shared ID or the group's required flag.
export function FieldGroup({
  children,
  ...props
}: Omit<FieldProps, 'children'> & { children: ReactNode }) {
  return (
    <Field {...props}>
      {(attributes) => (
        <div role="group" {...attributes}>
          <FieldContextProvider value={undefined}>{children}</FieldContextProvider>
        </div>
      )}
    </Field>
  )
}
