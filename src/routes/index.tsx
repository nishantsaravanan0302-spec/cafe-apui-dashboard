import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { EmptyState, MetricCard, PageHeading, Panel, SeverityBadge } from '../components/ui'
import type { IssueType, Severity } from '../model'
import { deriveDashboard, expiryTimeline } from '../rules'
import { useDashboardStore } from '../store'

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Inventory overview | Café Apuí' }, { name: 'description', content: 'Sample inventory exceptions and expiry timeline.' }] }),
  component: OverviewRoute,
})

function OverviewRoute() {
  const { dataset, referenceDate, thresholds } = useDashboardStore()
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | IssueType>('all')
  const metrics = useMemo(() => deriveDashboard(dataset, referenceDate, thresholds), [dataset, referenceDate, thresholds])
  const timeline = useMemo(() => expiryTimeline(dataset, referenceDate), [dataset, referenceDate])
  const filteredIssues = metrics.issues.filter((issue) =>
    (severityFilter === 'all' || issue.severity === severityFilter) &&
    (typeFilter === 'all' || issue.type === typeFilter),
  )
  const riskAggregate = metrics.inventory.packagedAvailableAtRisk + metrics.inventory.greenBagsAtRisk

  return (
    <div className="page-stack">
      <PageHeading title="Inventory overview" description="Lot dates, available quantities, and follow-up records derived from the current data." />
      {!dataset.inventory.length && <EmptyState>No inventory data loaded. Upload an inventory file or reset to sample data.</EmptyState>}
      <div className="metric-grid">
        <MetricCard
          label="Stock at expiry risk"
          value={riskAggregate.toLocaleString('en-US')}
          tone={riskAggregate ? 'urgent' : 'safe'}
          detail={<><span className="aggregate-label">Sample aggregate · different units shown separately</span><span>{metrics.inventory.packagedAvailableAtRisk} boxes by expiry · {metrics.inventory.greenBagsAtRisk} bags by quality-review date · blocked records excluded</span></>}
        />
        <MetricCard label="Urgent batches" value={metrics.inventory.urgentBatches} tone={metrics.inventory.urgentBatches ? 'urgent' : 'safe'} detail={`${thresholds.urgentDays} days or less to expiry / quality review`} />
        <MetricCard label="Blocked records" value={metrics.inventory.blockedRecords} tone={metrics.inventory.blockedRecords ? 'urgent' : 'safe'} detail="Required data prevents allocation analysis" />
        <MetricCard label="Data gaps" value={metrics.inventory.dataGapRecords} tone={metrics.inventory.dataGapRecords ? 'info' : 'safe'} detail="Records with missing required or recommended fields" />
        <MetricCard label="Overdue customer follow-ups" value={metrics.overdueFollowUps} tone={metrics.overdueFollowUps ? 'urgent' : 'safe'} detail={metrics.overdueFollowUps ? `Oldest is ${metrics.oldestOverdueDays} days overdue` : 'No overdue follow-ups'} />
      </div>

      <Panel title="Issues detected" description={`${filteredIssues.length} shown · ${metrics.issues.length} total. Findings are generated from the current data and reference date.`}>
        <div className="filter-row">
          <label>Severity<select value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value as 'all' | Severity)}><option value="all">All severities</option><option>Urgent</option><option>Review</option><option>Info</option></select></label>
          <label>Issue type<select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as 'all' | IssueType)}><option value="all">All issue types</option><option value="urgent-date">Urgent date</option><option value="risk-window">Risk window</option><option value="fully-reserved">Fully reserved</option><option value="blocked-data">Blocked data</option><option value="data-gap">Data gap</option><option value="quality-pending">Quality pending</option><option value="date-past">Date passed</option><option value="overdue-follow-up">Overdue follow-up</option><option value="fefo-ineligible">FEFO ineligibility</option></select></label>
        </div>
        {filteredIssues.length ? <div className="issue-list">{filteredIssues.map((issue) => (
          <article className="issue-card" key={issue.id}>
            <div className="issue-card-head"><SeverityBadge severity={issue.severity} /><span className="issue-kind">{issue.type.replaceAll('-', ' ')}</span></div>
            <h3>{issue.headline}</h3>
            <p className="issue-evidence"><strong>Evidence</strong> {issue.evidence}</p>
            <p className="issue-why"><strong>Why it matters</strong> {issue.whyItMatters}</p>
            <a className="record-link" href={issue.recordKind === 'inventory' ? `/inventory#${encodeURIComponent(issue.recordId)}` : `/customers#${encodeURIComponent(issue.recordId)}`}>
              View {issue.recordKind === 'inventory' ? 'inventory' : 'customer'} record <span aria-hidden="true">↗</span>
            </a>
          </article>
        ))}</div> : <EmptyState>No issues match these filters.</EmptyState>}
      </Panel>

      <Panel title="Expiry timeline" description="Batch counts by days remaining. Packaged expiry and green-coffee quality-review dates are kept in separate columns.">
        <div className="table-frame" tabIndex={0} role="region" aria-label="Expiry and quality-review timeline">
          <table className="data-table"><thead><tr><th>Days remaining</th><th>Packaged · expiry batches</th><th>Green · quality-review batches</th></tr></thead>
            <tbody>{timeline.map((bucket) => <tr key={bucket.key}><th scope="row">{bucket.key}</th><td>{bucket.packaged}</td><td>{bucket.green}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
      {dataset.isSample && <p className="sample-footnote">Sample data only. The risk figure is an aggregate; boxes and bags are not interchangeable units.</p>}
      {!dataset.isSample && !dataset.customers && <p className="sample-footnote">No customer data loaded. Upload a customers file or reset to sample data.</p>}
      <div className="page-inline-links"><Link to="/inventory">Open inventory and FEFO analysis</Link><Link to="/customers">View qualified buyers</Link></div>
    </div>
  )
}