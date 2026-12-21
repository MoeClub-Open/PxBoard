import { Card, Field, MessageBar, MessageBarBody, Switch } from '@fluentui/react-components'
import { useFeedback } from './useFeedback'
import { errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'

export default function ReminderPreferences() {
  const { data, error, loading, reload } = useRpc<Row>('access/preferences.get')
  const { notify } = useFeedback()
  if (error)
    return (
      <MessageBar intent="error">
        <MessageBarBody>{error}</MessageBarBody>
      </MessageBar>
    )
  async function update(key: string, value: boolean) {
    try {
      await rpc('access/preferences.update', { [key]: value })
      reload()
    } catch (e) {
      notify('error', errorText(e))
    }
  }
  return (
    <Card className="settings-card">
      <Field
        label="套餐到期提醒"
        hint={!data?.expireEnabled ? '本站暂未开启到期邮件提醒' : undefined}
      >
        <Switch
          checked={data?.expireReminder !== false}
          disabled={loading}
          onChange={(_, { checked: value }) => void update('expireReminder', value)}
        />
      </Field>
      <Field
        label="流量耗尽提醒"
        hint={!data?.trafficEnabled ? '本站暂未开启流量邮件提醒' : undefined}
        style={{ marginBottom: 0 }}
      >
        <Switch
          checked={data?.trafficReminder !== false}
          disabled={loading}
          onChange={(_, { checked: value }) => void update('trafficReminder', value)}
        />
      </Field>
    </Card>
  )
}
