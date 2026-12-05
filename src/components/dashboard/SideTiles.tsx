import { Link, useNavigate } from '@tanstack/react-router'
import { formatBRL } from '../../costs'
import { plural } from '../../format'
import type { BuyerRow, RouteRow } from '../../overview'
import type { PilotMeasures } from '../../model'
import { pilotSummary } from '../../overview'
import { StatusChip } from '../ui'

export function BuyerTile({ rows, demand, hasCustomers, isSample }: { rows: BuyerRow[]; demand: string[]; hasCustomers: boolean; isSample: boolean }) {
  const navigate = useNavigate()
  return (
    <section className="tile span-4" aria-labelledby="buyers-title">
      <header className="tile-header">
        <div>
          <h2 id="buyers-title" className="tile-title">Who is waiting for a follow-up?</h2>
          <p className="tile-subtitle">
            {hasCustomers && rows.length
              ? `${plural(rows.length, 'qualified buyer')}, demand of ${demand.join(' and ')}`
              : 'Qualified buyer pipeline'}
          </p>
        </div>
      </header>
      {hasCustomers && rows.length ? (
        <div className="tile-table">
          <table className="data-table compact">
            <thead><tr><th>Buyer segment</th><th>Fit</th><th>Volume</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name} className="row-click" onClick={() => navigate({ to: '/customers', search: { buyer: row.name } })}>
                  <td><Link to="/customers" search={{ buyer: row.name }} className="batch-link" onClick={(event) => event.stopPropagation()}>{row.segment}</Link><small className="cell-sub">{row.name}</small></td>
                  <td>{row.fit}</td>
                  <td>{row.volume}</td>
                  <td><StatusChip tone={row.tone}>{row.statusText}</StatusChip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="chart-empty">
          {isSample ? 'No buyers in this dataset.' : <>No customer data uploaded. <Link to="/upload">Open Upload Data</Link> to add a customers file.</>}
        </p>
      )}
    </section>
  )
}

function Pair({ label, unit, rows, pick, format }: { label: string; unit: string; rows: RouteRow[]; pick: (row: RouteRow) => number | null; format: (value: number) => string }) {
  const max = Math.max(...rows.map((row) => pick(row) ?? 0), 0)
  return (
    <div className="pair-group" role="group" aria-label={`${label} by route`}>
      <h3 className="pair-title">{label} <span>{unit}</span></h3>
      {rows.map((row) => {
        const value = pick(row)
        return (
          <div className="pair-row" key={row.route}>
            <span className="pair-name">{row.route}</span>
            <span className="pair-track">{value !== null && max > 0 && <span className="pair-bar" style={{ width: `${Math.max(4, (value / max) * 100)}%` }} />}</span>
            <strong className="pair-value">{value === null ? 'n/a' : format(value)}</strong>
          </div>
        )
      })}
    </div>
  )
}

export function RouteTile({ rows, note, hasRoutes, isSample }: { rows: RouteRow[]; note: string; hasRoutes: boolean; isSample: boolean }) {
  const navigate = useNavigate()
  return (
    <section className="tile span-3" aria-labelledby="routes-title">
      <header className="tile-header">
        <div>
          <h2 id="routes-title" className="tile-title">How do the routes compare?</h2>
          <p className="tile-subtitle">{isSample ? 'Sample assumptions, not verified rates' : 'Uploaded route values'}</p>
        </div>
      </header>
      {hasRoutes && rows.length ? (
        <>
          <Pair label="Cost per bag" unit="R$" rows={rows} pick={(row) => row.costPerBag} format={formatBRL} />
          <Pair label="Transit" unit="days" rows={rows} pick={(row) => row.transitDays} format={(value) => `${value}`} />
          <Pair label="Handling steps" unit="count" rows={rows} pick={(row) => row.handlingSteps} format={(value) => `${value}`} />
          <p className="route-note">{note}</p>
          <p className="route-links">{rows.map((row) => (
            <button key={row.route} type="button" className="tile-toggle" onClick={() => navigate({ to: '/costs', search: { route: row.route } })}>Open {row.route} in Costs</button>
          ))}</p>
        </>
      ) : (
        <p className="chart-empty">No route cost data uploaded. <Link to="/upload">Open Upload Data</Link> to add route costs.</p>
      )}
    </section>
  )
}

export function PilotStrip({ measures, isSample }: { measures: PilotMeasures | null; isSample: boolean }) {
  if (!measures) {
    return <section className="tile span-12" aria-label="Pilot measures"><p className="chart-empty">{isSample ? 'No pilot measures loaded.' : 'Pilot measures are not part of uploaded data.'}</p></section>
  }
  const summary = pilotSummary(measures)
  const tiles = [
    { label: 'Ageing stock moved this week', value: `${measures.ageingStockMovedBoxes} boxes`, note: 'Sample value' },
    { label: 'Follow-ups completed', value: `${measures.followUpsCompleted}`, note: `${measures.overdueFollowUps} still overdue` },
    { label: 'Logistics cost per bag', value: formatBRL(measures.logisticsCostPerBag), note: 'Sample baseline' },
    {
      label: 'Weekly reporting time',
      value: `${measures.reportingHoursCurrent} h`,
      note: `vs ${measures.reportingHoursBefore} h before, down ${summary.hoursSaved} h${summary.percentSaved === null ? '' : ` (${Math.round(summary.percentSaved)}%)`}`,
    },
  ]
  return (
    <section className="pilot-strip span-12" aria-label="Pilot measures (sample)">
      <p className="pilot-strip-label">Pilot measures · illustrative sample values, not connected to operating systems</p>
      <div className="pilot-strip-grid">
        {tiles.map((tile) => (
          <div className="pilot-tile" key={tile.label}>
            <span className="pilot-tile-label">{tile.label}</span>
            <strong className="pilot-tile-value">{tile.value}</strong>
            {tile.note && <span className="pilot-tile-note">{tile.note}</span>}
          </div>
        ))}
      </div>
    </section>
  )
}
