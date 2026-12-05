import { useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import type { DashboardIssue, IssueType, Severity } from '../../model'
import { SeverityBadge, EmptyState } from '../ui'

function targetFor(issue: DashboardIssue) {
  return issue.recordKind === 'inventory'
    ? ({ to: '/inventory', search: { lot: issue.recordId } } as const)
    : ({ to: '/customers', search: { buyer: issue.recordId } } as const)
}

function daysLabel(days: number | null) {
  if (days === null) return 'No date'
  if (days < 0) return `${Math.abs(days)} past`
  return `${days}`
}

export function TopIssuesTile({ issues, total, expanded, onToggleAll }: { issues: DashboardIssue[]; total: number; expanded: boolean; onToggleAll: () => void }) {
  const navigate = useNavigate()
  return (
    <section className="tile span-5" aria-labelledby="top-issues-title">
      <header className="tile-header">
        <div>
          <h2 id="top-issues-title" className="tile-title">Which batches need attention first?</h2>
          <p className="tile-subtitle">Five highest-severity findings, one per batch, ordered by days left</p>
        </div>
        <button type="button" className="tile-toggle" aria-expanded={expanded} aria-controls="issues-detected" onClick={onToggleAll}>
          {expanded ? 'Hide all issues' : `View all issues (${total})`}
        </button>
      </header>
      {issues.length ? (
        <div className="tile-table">
          <table className="data-table compact">
            <thead><tr><th>Severity</th><th>Batch</th><th>Evidence</th><th className="numeric">Days left</th></tr></thead>
            <tbody>
              {issues.map((issue) => {
                const target = targetFor(issue)
                return (
                  <tr key={issue.id} className="row-click" onClick={() => navigate({ ...target })}>
                    <td><SeverityBadge severity={issue.severity} /></td>
                    <td className="nowrap"><Link {...target} className="batch-link" onClick={(event) => event.stopPropagation()}>{issue.recordId}</Link></td>
                    <td className="evidence-cell">{issue.evidence.startsWith(`${issue.recordId} · `) ? issue.evidence.slice(issue.recordId.length + 3) : issue.evidence}</td>
                    <td className="numeric nowrap">{daysLabel(issue.daysRemaining)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="chart-empty">No batches match these filters.</p>}
    </section>
  )
}

const typeOptions: Array<[IssueType, string]> = [
  ['urgent-date', 'Urgent date'], ['risk-window', 'Risk window'], ['fully-reserved', 'Fully reserved'],
  ['blocked-data', 'Blocked data'], ['data-gap', 'Data gap'], ['quality-pending', 'Quality pending'],
  ['date-past', 'Date passed'], ['overdue-follow-up', 'Overdue follow-up'], ['fefo-ineligible', 'FEFO ineligibility'],
]

export function IssuesPanel({ issues }: { issues: DashboardIssue[] }) {
  const [severity, setSeverity] = useState<'all' | Severity>('all')
  const [type, setType] = useState<'all' | IssueType>('all')
  const shown = useMemo(
    () => issues.filter((issue) => (severity === 'all' || issue.severity === severity) && (type === 'all' || issue.type === type)),
    [issues, severity, type],
  )
  return (
    <section className="tile" id="issues-detected" aria-labelledby="issues-detected-title">
      <header className="tile-header">
        <div>
          <h2 id="issues-detected-title" className="tile-title">Issues detected</h2>
          <p className="tile-subtitle">{shown.length} shown · {issues.length} total. Findings are generated from the current data and reference date.</p>
        </div>
      </header>
      <div className="filter-row">
        <label>Severity<select value={severity} onChange={(event) => setSeverity(event.target.value as 'all' | Severity)}><option value="all">All severities</option><option>Urgent</option><option>Review</option><option>Info</option></select></label>
        <label>Issue type<select value={type} onChange={(event) => setType(event.target.value as 'all' | IssueType)}><option value="all">All issue types</option>{typeOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      {shown.length ? (
        <div className="issue-list">
          {shown.map((issue) => (
            <article className="issue-card" key={issue.id}>
              <div className="issue-card-head"><SeverityBadge severity={issue.severity} /><span className="issue-kind">{issue.type.replaceAll('-', ' ')}</span></div>
              <h3>{issue.headline}</h3>
              <p className="issue-evidence"><strong>Evidence</strong> {issue.evidence}</p>
              <p className="issue-why"><strong>Why it matters</strong> {issue.whyItMatters}</p>
              <Link className="record-link" {...targetFor(issue)}>View {issue.recordKind === 'inventory' ? 'inventory' : 'customer'} record <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      ) : <EmptyState>No issues match these filters.</EmptyState>}
    </section>
  )
}
