import type { FormEvent } from 'react'

// Native forms validate first. Read only named, successful controls, never the full RPC record.
export function submitFields(
  save: (values: Record<string, string>, form: HTMLFormElement) => void,
) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    save(Object.fromEntries(new FormData(form)) as Record<string, string>, form)
  }
}
