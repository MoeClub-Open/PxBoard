import { lazy, Suspense } from 'react'
import { Spinner } from '@fluentui/react-components'
import type { Row } from '../api'
import type { listField } from './presentation'

// Keep plugin editors out of registration and unrelated plugin pages.
const SiteItems = lazy(() => import('./SiteItemsEditor'))
const Flux = lazy(() =>
  import('../components/FluxChannels').then((m) => ({ default: m.FluxChannels })),
)
const Endpoints = lazy(() =>
  import('../components/NodeEndpoints').then((m) => ({ default: m.NodeEndpoints })),
)
const Periods = lazy(() =>
  import('../components/PlanPeriods').then((m) => ({ default: m.PlanPeriods })),
)
const controls = {
  siteFeatures: SiteItems,
  siteRoutes: SiteItems,
  fluxChannels: Flux,
  nodeEndpoints: Endpoints,
  periods: Periods,
}

export function ListField({
  kind,
  nodeName,
  value,
  onChange,
}: {
  kind: NonNullable<ReturnType<typeof listField>>['kind']
  nodeName?: string
  value?: Row[]
  onChange?: (rows: Row[]) => void
}) {
  const Control = controls[kind]
  return (
    <Suspense fallback={<Spinner size="small" />}>
      <Control
        {...(kind === 'nodeEndpoints' ? { nodeName } : {})}
        value={value}
        onChange={onChange}
        {...(kind === 'siteRoutes' ? { withRegion: true } : {})}
      />
    </Suspense>
  )
}
