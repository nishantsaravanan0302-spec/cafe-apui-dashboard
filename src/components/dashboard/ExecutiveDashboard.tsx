import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { formatDate, formatNumber, formatSalesMoney as salesMoney } from '../../format'
import { buyerPipeline, expiryBuckets, filterBatches, inventoryKpis, locationSeries, productSeries, routeComparison, topIssues, typeUnits } from '../../overview'
import { aggregateSales, buildWeeks, deriveDashboard, requiredBatchGaps, salesHeadline, salesValueAtRisk, stockCover, trailing4VsPrior4 } from '../../rules'
import { useDashboardStore } from '../../store'
import { useDashboardFilters } from '../../use-dashboard-filters'
import { EmptyState } from '../ui'
import { CommitmentChart, ExpiryChart, LocationChart } from './charts'
import { IssuesPanel, TopIssuesTile } from './IssueTable'
import { KpiCard } from './KpiCard'
import { BuyerTile, PilotStrip, RouteTile } from './SideTiles'
import { SlicerBar } from './SlicerBar'
import { SalesChart } from './SalesChart'

function changeText(value: number | null) {
  return value === null ? 'n/a' : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}

export function ExecutiveDashboard() {
  const { dataset, referenceDate, thresholds } = useDashboardStore()
  const { filters, set, toggle, remove, clear, active } = useDashboardFilters()
  const [showAllIssues, setShowAllIssues] = useState(false)
  const metrics = deriveDashboard(dataset, referenceDate, thresholds)
  const units = typeUnits(dataset.inventory)
  const locations = [...new Set(dataset.inventory.map((batch) => batch.location))].sort()
  const visible = filterBatches(dataset.inventory, filters, referenceDate)
  const kpis = inventoryKpis(visible, referenceDate, thresholds)
  const weeks = buildWeeks(referenceDate, 12)
  const sales = (dataset.sales ?? []).filter((row) => (!filters.productType || row.productType === filters.productType) && (!filters.chartType || row.productType === filters.chartType) && weeks.some((week) => row.date >= week.start && row.date <= week.end))
  const hasSales = dataset.sales !== null && sales.length > 0
  const hasRevenue = hasSales && sales.every((row) => row.netRevenue !== null)
  const weekly = aggregateSales(sales, weeks)
  const revenue = trailing4VsPrior4(weekly.map((week) => (week.packaged.revenue ?? 0) + (week.green.revenue ?? 0)))
  const boxed = trailing4VsPrior4(weekly.map((week) => week.packaged.units))
  const bagged = trailing4VsPrior4(weekly.map((week) => week.green.units))
  const value = hasRevenue ? salesValueAtRisk(visible, sales, weeks, referenceDate, thresholds) : null
  const selectedTypes = (['packaged', 'green'] as const).filter((type) => (!filters.productType || filters.productType === type) && (!filters.chartType || filters.chartType === type))
  const cover = selectedTypes.map((type) => ({ type, value: hasSales ? stockCover(visible, weekly, type) : null }))
  const businessLots = visible.filter((batch) => !requiredBatchGaps(batch).length)
  const inventoryIssues = topIssues(metrics.issues.filter((issue) => issue.type !== 'quality-pending' || businessLots.some((batch) => batch.lot === issue.recordId && batch.cuppingApproved !== true)), new Set(businessLots.map((batch) => batch.lot)), Number.MAX_SAFE_INTEGER, ['date-past', 'urgent-date', 'fully-reserved', 'quality-pending'])
    .map((issue) => {
      const batch = visible.find((item) => item.lot === issue.recordId)
      return batch ? { ...issue, evidence: `${batch.product} · ${batch.availableQuantity} ${batch.unit} available · ${batch.reservedQuantity} reserved · ${batch.location}${batch.date ? ` · ${formatDate(batch.date)}` : ''}` } : issue
    })
  const top = [...inventoryIssues, ...metrics.issues.filter((issue) => issue.type === 'overdue-follow-up')].sort((left, right) => (left.severity === 'Urgent' ? 0 : 1) - (right.severity === 'Urgent' ? 0 : 1) || (left.daysRemaining ?? 99999) - (right.daysRemaining ?? 99999)).slice(0, 5)
  const buyers = buyerPipeline(dataset.customers ?? [], referenceDate)
  const routes = routeComparison(dataset.routeCosts ?? [])
  const trend = revenue.change === null ? 'n/a' : Math.abs(revenue.change) <= 2 ? 'Flat' : revenue.change > 0 ? 'Up' : 'Down'

  if (!dataset.inventory.length) return <div className="page-stack"><div className="page-heading"><div><h1>Executive overview</h1></div></div><EmptyState>No inventory data loaded. <Link to="/upload">Open Upload Data</Link> to add an inventory file, or reset to sample data.</EmptyState></div>

  return <div className="exec-page">
    <div className="exec-heading"><h1>Executive overview</h1><p className="exec-headline">{salesHeadline(hasRevenue ? revenue.change : null, kpis.atRisk.total, value, thresholds.riskWindowDays, dataset.isSample)}</p></div>
    <SlicerBar filters={filters} locations={locations} referenceLabel={formatDate(referenceDate)} sourceLabel={dataset.isSample ? 'Sample data only' : 'Your uploaded data'} isSample={dataset.isSample} onSet={set} onRemove={remove} onClear={clear} active={active} />
    {!visible.length && <div className="no-match" role="status"><span>No batches match these filters.</span><button type="button" className="button button-subtle" onClick={clear}>Clear filters</button></div>}
    <section className="kpi-row" aria-label="Key figures">
      {(hasRevenue || !hasSales) && <KpiCard label="Revenue, last 4 weeks" value={hasRevenue ? salesMoney(revenue.current) : 'n/a'} context={hasRevenue ? `${changeText(revenue.change)} versus previous 4 weeks (${salesMoney(revenue.prior)})` : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: trend === 'Up' ? 'safe' : trend === 'Down' ? 'urgent' : 'neutral', label: trend }} />}
      <KpiCard label="Units sold, last 4 weeks" value={hasSales ? <>{selectedTypes.map((type) => <span className="kpi-part" key={type}>{formatNumber(type === 'packaged' ? boxed.current : bagged.current)} {type === 'packaged' ? 'boxes' : 'bags'}</span>)}</> : 'n/a'} context={hasSales ? selectedTypes.map((type) => `${type === 'packaged' ? 'boxes' : 'bags'} ${changeText(type === 'packaged' ? boxed.change : bagged.change)}`).join(' · ') + ' versus previous 4 weeks' : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: 'neutral', label: 'Last 4 weeks' }} />
      <KpiCard label="Stock cover" value={hasSales ? <>{cover.map((item) => <span className="kpi-part" key={item.type}>{item.value === null ? 'n/a' : item.value.toFixed(1)} wk {item.type === 'packaged' ? 'boxes' : 'bags'}</span>)}</> : 'n/a'} context={hasSales ? 'Sellable available stock / average weekly sales, last 4 weeks' : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: 'neutral', label: 'Stock cover' }} />
      <KpiCard label="Stock at expiry risk" value={`${formatNumber(kpis.atRisk.total)} units`} context={<>{kpis.atRisk.groups.map((group) => `${formatNumber(group.quantity)} ${group.unit} by ${group.productType === 'packaged' ? 'expiry date' : 'quality-review date'}`).join(' · ') || 'None in this view'}{value !== null && <> · about {salesMoney(value)} {dataset.isSample ? 'at sample prices' : 'at average net prices'}</>}{!hasSales && <> · <Link to="/upload">Upload sales</Link> for valuation</>}</>} status={{ tone: kpis.atRisk.total ? 'urgent' : 'safe', label: kpis.atRisk.total ? 'At risk' : 'None at risk' }} />
      <KpiCard label="Urgent batches" value={kpis.urgent.count} context={kpis.urgent.lots.join(', ') || 'None in this view'} status={{ tone: kpis.urgent.count ? 'urgent' : 'safe', label: `Within ${thresholds.urgentDays} days` }} />
      <KpiCard label="Overdue follow-ups" value={dataset.customers ? metrics.overdueFollowUps : 'n/a'} context={dataset.customers ? `${metrics.overdueFollowUps ? `Oldest ${metrics.oldestOverdueDays} days · ` : ''}${metrics.onScheduleFollowUps} on schedule` : 'No customer data loaded'} status={{ tone: !dataset.customers ? 'neutral' : metrics.overdueFollowUps ? 'urgent' : 'safe', label: !dataset.customers ? 'Not loaded' : metrics.overdueFollowUps ? 'Overdue' : 'On schedule' }} />
    </section>
    <p className="kpi-footnote">Product type filters sales and stock; location, date window and inventory chart selections filter inventory only. Cover combines filtered sellable stock with sales for the selected type. Risk quantities are a mixed-unit aggregate, shown separately by unit. Customer, route and pilot figures are unfiltered. {dataset.isSample ? 'Sample sales, not real results.' : hasSales && !hasRevenue ? 'Net revenue not supplied; valuation is unavailable.' : ''}</p>
    <div className="exec-grid">
      <SalesChart weeks={weekly} hasSales={hasSales} hasRevenue={hasRevenue} sample={dataset.isSample} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <ExpiryChart rows={expiryBuckets(filterBatches(dataset.inventory, filters, referenceDate, ['chartBucket']), referenceDate)} selected={filters.chartBucket} onSelect={(key) => toggle('chartBucket', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <LocationChart rows={locationSeries(filterBatches(dataset.inventory, filters, referenceDate, ['chartLocation']))} selected={filters.chartLocation} onSelect={(key) => toggle('chartLocation', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <CommitmentChart rows={productSeries(filterBatches(dataset.inventory, filters, referenceDate, ['chartProduct']))} selected={filters.chartProduct} onSelect={(key) => toggle('chartProduct', key)} units={units} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <BuyerTile rows={buyers.rows} demand={buyers.demand} hasCustomers={dataset.customers !== null} isSample={dataset.isSample} />
      <TopIssuesTile issues={top} total={metrics.issues.length} expanded={showAllIssues} onToggleAll={() => setShowAllIssues((current) => !current)} />
      <RouteTile rows={routes.rows} note={routes.note} hasRoutes={dataset.routeCosts !== null} isSample={dataset.isSample} />
      <PilotStrip measures={dataset.pilotMeasures} isSample={dataset.isSample} />
    </div>
    {showAllIssues && <IssuesPanel issues={metrics.issues} />}
    {dataset.isSample && <p className="sample-footnote">Sample sales, not real results. Ageing stock moved is a separate pilot measure and is not a subset of the sales series.</p>}
  </div>
}