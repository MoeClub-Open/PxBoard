import { lazy, Suspense } from 'react'
import { Spinner } from '@fluentui/react-components'
import type { Row } from '../api'
import type { resourceLayout } from './presentation'

const MailTemplateEditor = lazy(() => import('../components/MailTemplateEditor'))
const MailCampaignEditor = lazy(() => import('../components/MailCampaignEditor'))
// Keep the initial draft stable while a paginated list polls in the background.
const emptyDraft: Row = {}

export function OfficialEditor({
  kind,
  row = emptyDraft,
  ...props
}: {
  kind: NonNullable<ReturnType<typeof resourceLayout>['editor']>
  row?: Row
  pluginId: string
  endpoint: string
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <Suspense fallback={<Spinner size="small" />}>
      {kind === 'campaign' ? (
        <MailCampaignEditor campaign={row} {...props} />
      ) : (
        <MailTemplateEditor template={row} {...props} />
      )}
    </Suspense>
  )
}
