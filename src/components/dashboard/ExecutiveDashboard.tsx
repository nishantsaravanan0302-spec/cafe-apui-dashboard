import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { formatBRL } from '../../costs'
import { formatDate, formatNumber } from '../../format'
import {
  buyerPipeline,
  expiryBuckets,
  filterBatches,
  headlineSentence,
  inventoryKpis,
  locationSeries,
  missingSummary,
  productSeries,
  routeComparison,
  topIssues,
  typeUnits,
} from '../../overview'
import { deriveDashboard } from '../../rules'
import { useDashboardStore } from '../../store'
import { useDashboardFilters } from '../../use-dashboard-filters'
import { EmptyState } from '../ui'
import { CommitmentChart, ExpiryChart, LocationChart } from './charts'
import { IssuesPanel, TopIssuesTile } from './IssueTable'
import { KpiCard } from './KpiCard'
import { BuyerTile, PilotStrip, RouteTile } from './SideTiles'
import { SlicerBar } from './SlicerBar'

function joinUnits(parts: Array<{ quantity: number; unit: string }>) {
  return parts.filter((part) => part.quantity > 0).map((part) => `${formatNumber(part.quantity)} ${part.unit}`).join(' · ')
}

export function ExecutiveDashboard() {
  const { dataset, referenceDate, thresholds } = useDashboardStore()
  const { filters, set, toggle, remove, clear, active } = useDashboardFilters()
  const [showAllIssues, setShowAllIssues] = useState(false)

  const metrics = useMemo(() => deriveDashboard(dataset, referenceDate, thresholds), [dataset, referenceDate, thresholds])
  const units = useMemo(() => typeUnits(dataset.inventory), [dataset.inventory])
  const locations = useMemo(() => [...new Set(dataset.inventory.map((batch) => batch.location))].sort(), [dataset.inventory])

  const visible = useMemo(() => filterBatches(dataset.inventory, filters, referenceDate), [dataset.inventory, filters, referenceDate])
  const bucketBatches = useMemo(() => filterBatches(dataset.inventory, filters, referenceDate, ['chartBucket']), [dataset.inventory, filters, referenceDate])
  const locationBatches = useMemo(() => filterBatches(dataset.inventory, filters, referenceDate, ['chartLocation']), [dataset.inventory, filters, referenceDate])
  const productBatches = useMemo(() => filterBatches(dataset.inventory, filters, referenceDate, ['chartProduct']), [dataset.inventory, filters, referenceDate])

  const kpis = useMemo(() => inventoryKpis(visible, referenceDate, thresholds), [visible, referenceDate, thresholds])
  const buckets = useMemo(() => expiryBuckets(bucketBatches, referenceDate), [bucketBatches, referenceDate])
  const locationRows = useMemo(() => locationSeries(locationBatches), [locationBatches])
  const productRows = useMemo(() => productSeries(productBatches), [productBatches])
  const top = useMemo(() => topIssues(metrics.issues, new Set(visible.map((batch) => batch.lot))), [metrics.issues, visible])
  const buyers = useMemo(() => buyerPipeline(dataset.customers ?? [], referenceDate), [dataset.customers, referenceDate])
  const routes = useMemo(() => routeComparison(dataset.routeCosts ?? []), [dataset.routeCosts])
  const headline = headlineSentence(kpis, thresholds)

  const { atRisk, urgent, blocked, completeness, reserved } = kpis
  const reservedValue = reserved.length
    ? <>{reserved.map((row) => <span className="kpi-part" key={row.unit}>{formatNumber(row.reserved)} {row.unit}</span>)}</>
    : '0'
  const reservedShare = reserved
    .map((row) => (row.share === null ? `n/a of ${row.unit}` : `about ${Math.round(row.share)}% of ${row.unit}`))
    .join(' · ')
  const overdue = metrics.overdueFollowUps
  const hasCustomers = dataset.customers !== null

  if (!dataset.inventory.length) {
    return (
      <div className="page-stack">
        <div className="page-heading"><div><h1>Executive overview</h1></div></div>
        <EmptyState>No inventory data loaded. <Link to="/upload">Open Upload Data</Link> to add an inventory file, or reset to sample data.</EmptyState>
      </div>
    )
  }

  const noMatch = visible.length === 0

  return (
    <div className="exec-page">
      <div className="exec-heading">
        <h1>Executive overview</h1>
        <p className="exec-headline">{headline}</p>
      </div>

      <SlicerBar
        filters={filters}
        locations={locations}
        referenceLabel={formatDate(referenceDate)}
        sourceLabel={dataset.isSample ? 'Sample data only' : 'Your uploaded data'}
        isSample={dataset.isSample}
        onSet={set}
        onRemove={remove}
        onClear={clear}
        active={active}
      />

      {noMatch && (
        <div className="no-match" role="status">
          <span>No batches match these filters.</span>
          <button type="button" className="button button-subtle" onClick={clear}>Clear filters</button>
        </div>
      )}

      <section className="kpi-row" aria-label="Key figures">
        <KpiCard
          label="Stock at expiry risk"
          value={`${formatNumber(atRisk.total)} units`}
          context={atRisk.groups.length
            ? atRisk.groups.map((group) => `${formatNumber(group.quantity)} ${group.unit} by ${group.productType === 'packaged' ? 'expiry date' : 'quality-review date'}`).join(' · ')
            : `Nothing available within ${thresholds.riskWindowDays} days`}
          status={{ tone: atRisk.total > 0 ? 'urgent' : 'safe', label: atRisk.total > 0 ? 'At risk' : 'None at risk' }}
        />
        <KpiCard
          label="Urgent batches"
          value={urgent.count}
          context={urgent.count ? urgent.lots.join(', ') : `None within ${thresholds.urgentDays} days`}
          status={{ tone: urgent.count ? 'urgent' : 'safe', label: urgent.count ? `Within ${thresholds.urgentDays} days` : 'None urgent' }}
        />
        <KpiCard
          label="Blocked records"
          value={blocked.count}
          context={blocked.count
            ? `${blocked.lots.join(', ')}${blocked.quantities.length ? ` · ${joinUnits(blocked.quantities)}` : ''} · ${missingSummary(blocked.missing)} missing`
            : 'No required data missing'}
          status={{ tone: blocked.count ? 'urgent' : 'safe', label: blocked.count ? 'Blocked' : 'None blocked' }}
        />
        <KpiCard
          label="Data completeness"
          value={completeness.percent === null ? 'n/a' : `${Math.round(completeness.percent)}%`}
          context={completeness.total
            ? `${completeness.complete} of ${completeness.total} records complete${completeness.gapKinds.length ? ` · gaps: ${completeness.gapKinds.join(', ')}` : ''}`
            : 'No records in this view'}
          status={{ tone: completeness.percent === null ? 'neutral' : completeness.percent >= 90 ? 'safe' : 'review', label: completeness.percent === null ? 'No data' : completeness.percent >= 90 ? 'Complete' : 'Gaps to review' }}
        />
        <KpiCard
          label="Stock already reserved"
          value={reservedValue}
          context={reservedShare || 'No stock in this view'}
          status={{ tone: 'neutral', label: 'Committed' }}
        />
        <KpiCard
          label="Overdue follow-ups"
          value={hasCustomers ? overdue : 'n/a'}
          context={hasCustomers
            ? `${overdue ? `Oldest ${metrics.oldestOverdueDays} days · ` : ''}${metrics.onScheduleFollowUps} on schedule`
            : 'No customer data loaded'}
          status={{ tone: !hasCustomers ? 'neutral' : overdue ? 'urgent' : 'safe', label: !hasCustomers ? 'Not loaded' : overdue ? 'Overdue' : 'On schedule' }}
        />
        {atRisk.valueAtRisk !== null && (
          <KpiCard
            label="Inventory value at risk"
            value={formatBRL(atRisk.valueAtRisk)}
            context="Available quantity × unit cost, as supplied in the upload"
            status={{ tone: atRisk.valueAtRisk > 0 ? 'review' : 'safe', label: 'From unit cost' }}
          />
        )}
      </section>
      <p className="kpi-footnote">
        At risk = available stock with a date within {thresholds.riskWindowDays} days; blocked records are excluded and boxes and bags are never added together.
        {dataset.isSample && ' The total is a sample aggregate of different units.'} Customer, route and pilot tiles are not affected by filters.
      </p>

      <div className="exec-grid">
        <ExpiryChart rows={buckets} selected={filters.chartBucket} onSelect={(key) => toggle('chartBucket', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
        <LocationChart rows={locationRows} selected={filters.chartLocation} onSelect={(key) => toggle('chartLocation', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
        <CommitmentChart rows={productRows} selected={filters.chartProduct} onSelect={(key) => toggle('chartProduct', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />

        <TopIssuesTile issues={top} total={metrics.issues.length} expanded={showAllIssues} onToggleAll={() => setShowAllIssues((current) => !current)} />
        <BuyerTile rows={buyers.rows} demand={buyers.demand} hasCustomers={hasCustomers} isSample={dataset.isSample} />
        <RouteTile rows={routes.rows} note={routes.note} hasRoutes={dataset.routeCosts !== null} isSample={dataset.isSample} />

        <PilotStrip measures={dataset.pilotMeasures} isSample={dataset.isSample} />
      </div>

      {showAllIssues && <IssuesPanel issues={metrics.issues} />}
      {dataset.isSample && <p className="sample-footnote">All buyer, batch and route records are fictional sample data.</p>}
    </div>
  )
}
