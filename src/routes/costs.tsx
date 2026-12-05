import { useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState, InlineNotice, PageHeading, Panel, TableFrame } from '../components/ui'
import { costPerBag, formatBRL } from '../costs'
import { useDashboardStore } from '../store'

export const Route = createFileRoute('/costs')({
  head: () => ({ meta: [{ title: 'Costs & results | Café Apuí' }, { name: 'description', content: 'Illustrative logistics assumptions and pilot measures.' }] }),
  validateSearch: (search: Record<string, unknown>): { route?: string } => ({
    route: typeof search.route === 'string' && search.route ? search.route : undefined,
  }),
  component: CostsRoute,
})

function CostsRoute() {
  const { route: targetRoute } = Route.useSearch()
  const { dataset, updateRouteCost } = useDashboardStore()
  useEffect(() => {
    if (targetRoute) document.getElementById(`route-${targetRoute}`)?.scrollIntoView?.({ block: 'center' })
  }, [targetRoute])
  const routes = dataset.routeCosts

  return (
    <div className="page-stack">
      <PageHeading title="Logistics costs and pilot measures" description="Editable route assumptions and illustrative measures. These are sample estimates, not verified rates or savings." />
      {!routes ? <EmptyState>No route cost data loaded. Upload a route costs file or reset to sample data.</EmptyState> : <>
        <Panel title="Illustrative route assumptions" description={dataset.isSample ? 'Sample assumptions · edits remain in browser memory only.' : 'Uploaded route values · edits remain in browser memory only.'}>
          <TableFrame><table className="data-table"><thead><tr><th>Route</th><th>From → to</th><th>Mode</th><th>Freight (R$)</th><th>Bags</th><th>Handling steps</th><th>Transit days</th><th>Cost per bag</th></tr></thead><tbody>
            {routes.map((route, index) => {
              const perBag = costPerBag(route.freight, route.bags)
              return <tr key={route.route} id={`route-${route.route}`} className={targetRoute === route.route ? 'is-targeted' : undefined}>
                <th scope="row">{route.route}</th><td>{route.from} → {route.to}</td><td>{route.mode}</td>
                <td><NumericInput label={`${route.route} freight in Brazilian reais`} value={route.freight} onChange={(value) => updateRouteCost(index, { freight: value })} /></td>
                <td><NumericInput label={`${route.route} bag count`} value={route.bags} onChange={(value) => updateRouteCost(index, { bags: value })} /></td>
                <td><NumericInput label={`${route.route} handling steps`} value={route.handlingSteps} onChange={(value) => updateRouteCost(index, { handlingSteps: value })} /></td>
                <td><NumericInput label={`${route.route} transit days`} value={route.transitDays} onChange={(value) => updateRouteCost(index, { transitDays: value })} /></td>
                <td className="cost-result">{perBag === null ? 'n/a' : `${formatBRL(perBag)} / bag`}</td>
              </tr>
            })}
          </tbody></table></TableFrame>
          {routes.length >= 2 && <InlineNotice>
            Route comparison: {routes[1].bags > 0 && routes[0].bags > 0 && routes[1].freight / routes[1].bags < routes[0].freight / routes[0].bags
              ? `${routes[1].route} has a lower sample cost per bag; it has ${differenceLabel(routes[1].handlingSteps - routes[0].handlingSteps, 'handling step')} and ${differenceLabel(routes[1].transitDays - routes[0].transitDays, 'transit day')}.`
              : 'Per-bag costs, handling steps, and transit days differ across these assumptions.'} These figures do not declare a preferred route.
          </InlineNotice>}
        </Panel>
      </>}

      {dataset.isSample && dataset.pilotMeasures ? <Panel title="Pilot measures" description="Illustrative sample measures; not connected to operating systems.">
        <div className="pilot-metrics">
          <Measure label="Ageing stock moved this week" value={`${dataset.pilotMeasures.ageingStockMovedBoxes} boxes`} />
          <Measure label="Follow-ups completed" value={`${dataset.pilotMeasures.followUpsCompleted} · ${dataset.pilotMeasures.overdueFollowUps} still overdue`} />
          <Measure label="Logistics cost baseline" value={`${formatBRL(dataset.pilotMeasures.logisticsCostPerBag)} / bag`} />
          <Measure label="Janaina's weekly reporting time" value={`${dataset.pilotMeasures.reportingHoursCurrent} hours · ${dataset.pilotMeasures.reportingHoursBefore} hours before pilot`} />
        </div>
      </Panel> : !dataset.isSample && <Panel title="Pilot measures" description="No pilot-measure dataset was uploaded."><EmptyState>No pilot measures loaded. This view does not fill missing operating results with sample values.</EmptyState></Panel>}

      <Panel title="Eight-week pilot outline" description="Four-month project horizon · the outline shows stages, not task assignments or approvals.">
        <ol className="pilot-stages">
          <li><span>Weeks 1–2</span><p>Clean data; select 5–10 products; confirm lot settings, shelf-life rules, and roles.</p></li>
          <li><span>Weeks 3–4</span><p>Build inventory exception and FEFO views from scheduled exports.</p></li>
          <li><span>Weeks 5–6</span><p>Add daily issue summaries and weekly summaries.</p></li>
          <li><span>Weeks 7–8</span><p>Test with users, measure outcomes, and decide what to scale.</p></li>
        </ol>
      </Panel>
    </div>
  )
}

function NumericInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <input className="compact-number" aria-label={label} type="number" min="0" step="any" value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} />
}

function differenceLabel(value: number, unit: string) {
  if (value === 0) return `the same ${unit}`
  return `${Math.abs(value)} ${unit}${Math.abs(value) === 1 ? '' : 's'} ${value > 0 ? 'more' : 'fewer'}`
}

function Measure({ label, value }: { label: string; value: string }) {
  return <div className="pilot-measure"><span>{label}</span><strong>{value}</strong></div>
}