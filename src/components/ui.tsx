import type { ReactNode } from 'react'
import type { Severity } from '../model'

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>
}

export function Panel({ title, description, action, children, className = '' }: { title: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}</section>
}

export function MetricCard({ label, value, detail, tone = 'info' }: { label: string; value: ReactNode; detail: ReactNode; tone?: 'urgent' | 'safe' | 'info' }) {
  return <article className={`metric-card tone-${tone}`}><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></article>
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const mark = severity === 'Urgent' ? '!' : severity === 'Review' ? '?' : 'i'
  return <span className={`severity severity-${severity.toLowerCase()}`}><span aria-hidden="true">{mark}</span>{severity}</span>
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>
}

const provenanceLabels = {
  real: 'Real data',
  sample: 'Sample data',
  mixed: 'Real + sample data',
  uploaded: 'Uploaded data',
  none: 'No data',
} as const

export function DataSourceLabel({ source }: { source: import('../model').DataProvenance }) {
  return <span className={`data-source-label data-source-${source}`}>{provenanceLabels[source]}</span>
}

export type ChipTone = 'urgent' | 'review' | 'safe' | 'neutral'

/** Status is always conveyed by a symbol and text as well as colour. */
export function StatusChip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  const mark = children === 'Up' ? '↑' : children === 'Down' ? '↓' : children === 'Flat' ? '≈' : tone === 'urgent' ? '!' : tone === 'review' ? '?' : tone === 'safe' ? '✓' : '–'
  return <span className={`chip chip-${tone}`}><span aria-hidden="true">{mark}</span>{children}</span>
}

export function InlineNotice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' }) {
  return <div className={`inline-notice notice-${tone}`} role="note">{children}</div>
}

export function TableFrame({ children }: { children: ReactNode }) {
  return <div className="table-frame" tabIndex={0} role="region" aria-label="Scrollable data table">{children}</div>
}