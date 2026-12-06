import { Link } from '@tanstack/react-router'
import { costPerBag, formatBRL } from '../../costs'
import { useDashboardStore } from '../../store'
import { DataSourceLabel, EmptyState, Panel, TableFrame } from '../ui'

export function RouteAssumptionsTable() {
  const { dataset, updateRouteCost } = useDashboardStore()
  const routes = dataset.routeCosts
  return (
    <Panel title="Logistics route assumptions" description="Edits stay in this browser session." action={<DataSourceLabel source={routes ? dataset.isSample ? 'sample' : 'uploaded' : 'none'} />} className="span-5 overview-route-panel">
      {routes?.length ? <TableFrame><table className="data-table route-assumptions-table">
        <thead><tr><th>Route</th><th>From → to</th><th>Freight (R$)</th><th>Bags</th><th>Handling</th><th>Transit days</th><th>Cost per bag</th></tr></thead>
        <tbody>{routes.map((route, index) => {
          const unitCost = costPerBag(route.freight, route.bags)
          return <tr key={route.route}>
            <th scope="row">{route.route}<small className="cell-sub">{route.mode}</small></th>
            <td>{route.from} → {route.to}</td>
            <td><input className="route-number" aria-label={`${route.route} freight in Brazilian reais`} type="number" min="0" value={route.freight} onChange={(event) => updateRouteCost(index, { freight: Math.max(0, Number(event.target.value) || 0) })} /></td>
            <td><input className="route-number" aria-label={`${route.route} bag count`} type="number" min="0" value={route.bags} onChange={(event) => updateRouteCost(index, { bags: Math.max(0, Number(event.target.value) || 0) })} /></td>
            <td><input className="route-number" aria-label={`${route.route} handling steps`} type="number" min="0" value={route.handlingSteps} onChange={(event) => updateRouteCost(index, { handlingSteps: Math.max(0, Number(event.target.value) || 0) })} /></td>
            <td><input className="route-number" aria-label={`${route.route} transit days`} type="number" min="0" value={route.transitDays} onChange={(event) => updateRouteCost(index, { transitDays: Math.max(0, Number(event.target.value) || 0) })} /></td>
            <td className="cost-result">{unitCost === null ? 'n/a' : `${formatBRL(unitCost)} / bag`}</td>
          </tr>
        })}</tbody>
      </table></TableFrame> : <EmptyState>No route cost data loaded. <Link to="/upload">Open Upload Data</Link> to add route assumptions.</EmptyState>}
    </Panel>
  )
}