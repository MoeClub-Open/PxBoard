import { submitFields } from '../components/formSubmit'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Input,
  Radio,
  RadioGroup,
  Field,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components'
import { PasswordInput } from '../components/PasswordInput'
import { errorText, rpc } from '../api'
import { AppearanceButton } from '../appearance'
import { Brand } from '../components/Brand'
import { useBrandTitle } from '../branding'

export default function Setup({ onCreated }: { onCreated: () => Promise<void> }) {
  useBrandTitle('创建站点')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  async function submit(values: Record<string, string>) {
    if (!created && values.password !== values.confirmPassword) {
      setError('两次密码不一致')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (!created) {
        await rpc('core/setup.init', { ...values, publicUrl: window.location.origin })
        setCreated(true)
      }
      await rpc('core/auth.login', {
        email: values.email,
        password: values.password,
      })
      await onCreated()
      navigate('/setup', { replace: true })
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand />
        <AppearanceButton />
      </header>
      <main className="auth-form">
        <h1>{created ? '继续配置站点' : '创建站点'}</h1>
        {error && (
          <MessageBar intent="error" className="page-notice">
            <MessageBarBody>{error}</MessageBarBody>
          </MessageBar>
        )}
        <form className="editor-form" onSubmit={submitFields(submit)}>
          <Field label="使用方式">
            <RadioGroup
              name="mode"
              defaultValue="personal"
              aria-label="使用方式"
              layout="horizontal"
              disabled={created}
            >
              <Radio value="personal" label="自用" />
              <Radio value="business" label="商业运营" />
            </RadioGroup>
          </Field>
          <Field label="站点名称" required>
            <Input
              name="siteName"
              defaultValue="PxBoard"
              required
              autoComplete="organization"
              disabled={created}
            />
          </Field>
          <Field label="管理员名称">
            <Input name="name" defaultValue="管理员" autoComplete="name" disabled={created} />
          </Field>
          <Field label="管理员邮箱" required>
            <Input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="管理员密码" required>
            <PasswordInput name="password" minLength={10} required autoComplete="new-password" />
          </Field>
          {!created && (
            <Field label="确认密码" required>
              <PasswordInput name="confirmPassword" required autoComplete="new-password" />
            </Field>
          )}
          <Button type="submit" appearance="primary" disabled={busy}>
            {created ? '登录并继续' : '创建并继续'}
          </Button>
        </form>
      </main>
    </div>
  )
}
