import { Link, useNavigate } from '@tanstack/react-router'
import { formatBRL } from '../../costs'
import { plural } from '../../format'
import type { BuyerRow } from '../../overview'
import type { PilotMeasures } from '../../model'
import { pilotSummary } from '../../overview'
import { DataSourceLabel, StatusChip } from '../ui'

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
        <DataSourceLabel source={!hasCustomers ? 'none' : isSample ? 'sample' : 'uploaded'} />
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
    <section className="pilot-strip span-12" aria-label="Pilot measures">
      <div className="pilot-strip-heading"><strong>Pilot measures</strong><DataSourceLabel source={isSample ? 'sample' : 'none'} /></div>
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
