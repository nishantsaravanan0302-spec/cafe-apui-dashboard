import { useId, useState, type ReactNode } from 'react'
import type { DataProvenance } from '../../model'
import { DataSourceLabel } from '../ui'

interface ChartTileProps {
  title: string
  subtitle?: string
  source: DataProvenance
  /** Plain-language summary read by assistive technology. */
  summary: string
  readout: ReactNode
  legend?: ReactNode
  table: ReactNode
  className?: string
  children: ReactNode
}

/** A tile with a question title, a chart, a live readout line, and an accessible table alternative. */
export function ChartTile({ title, subtitle, source, summary, readout, legend, table, className = '', children }: ChartTileProps) {
  const [asTable, setAsTable] = useState(false)
  const headingId = useId()
  return (
    <section className={`tile ${className}`} role="group" aria-labelledby={headingId} aria-describedby={`${headingId}-summary`}>
      <header className="tile-header">
        <div>
          <h2 id={headingId} className="tile-title">{title}</h2>
          {subtitle && <p className="tile-subtitle">{subtitle}</p>}
        </div>
        <div className="tile-header-controls">
          <DataSourceLabel source={source} />
          <button type="button" className="tile-toggle" aria-pressed={asTable} onClick={() => setAsTable((current) => !current)}>
            {asTable ? 'View as chart' : 'View as table'}
          </button>
        </div>
      </header>
      <p id={`${headingId}-summary`} className="sr-only">{summary}</p>
      {legend}
      {asTable ? <div className="tile-table">{table}</div> : <div className="chart-area">{children}</div>}
      <p className="chart-readout" aria-live="polite">{readout}</p>
    </section>
  )
}
