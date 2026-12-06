import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { formatDate, formatNumber, formatSalesMoney as salesMoney } from '../../format'
import { buyerPipeline, expiryBuckets, filterBatches, inventoryKpis, locationSeries, productSeries, topIssues, typeUnits } from '../../overview'
import { aggregateSales, buildWeeks, deriveDashboard, requiredBatchGaps, salesValueAtRisk, stockCover, trailing4VsPrior4 } from '../../rules'
import { useDashboardStore } from '../../store'
import { useDashboardFilters } from '../../use-dashboard-filters'
import { EmptyState } from '../ui'
import { CommitmentChart, ExpiryChart, LocationChart } from './charts'
import { IssuesPanel, TopIssuesTile } from './IssueTable'
import { KpiCard } from './KpiCard'
import { BuyerTile, PilotStrip } from './SideTiles'
import { RouteAssumptionsTable } from './RouteAssumptionsTable'
import { SlicerBar } from './SlicerBar'
import { SalesChart } from './SalesChart'
import { ReportedSalesChart } from './ReportedSalesChart'
import { RealStockSnapshot } from './RealStockSnapshot'
import { realStockLocations } from '../../real-data'

function changeText(value: number | null) {
  return value === null ? 'n/a' : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}

export function ExecutiveDashboard() {
  const { dataset, referenceDate, thresholds } = useDashboardStore()
  const { filters, set, toggle, remove, clear, active } = useDashboardFilters()
  const [showAllIssues, setShowAllIssues] = useState(false)
  const metrics = deriveDashboard(dataset, referenceDate, thresholds)
  const units = typeUnits(dataset.inventory)
  const inventorySource = dataset.isSample ? 'sample' : 'uploaded'
  const locations = [...new Set(dataset.inventory.map((batch) => batch.location))].sort()
  const visible = filterBatches(dataset.inventory, filters, referenceDate)
  const kpis = inventoryKpis(visible, referenceDate, thresholds)
  const weeks = buildWeeks(referenceDate, 12)
  const sales = (dataset.sales ?? []).filter((row) => (!filters.productType || row.productType === filters.productType) && (!filters.chartType || row.productType === filters.chartType) && weeks.some((week) => row.date >= week.start && row.date <= week.end))
  const hasSales = dataset.sales !== null && sales.length > 0
  const hasRevenue = hasSales && sales.every((row) => row.netRevenue !== null)
  const weekly = aggregateSales(sales, weeks)
  const reportedMonths = dataset.reportedSales ?? []
  const latestReportedMonths = reportedMonths.slice(-4)
  const previousReportedMonths = reportedMonths.slice(-8, -4)
  const latestMerchandise = latestReportedMonths.reduce((sum, month) => sum + month.merchandiseValue, 0)
  const previousMerchandise = previousReportedMonths.reduce((sum, month) => sum + month.merchandiseValue, 0)
  const reportedComparisonHasAdjustments = [...latestReportedMonths, ...previousReportedMonths].some((month) => month.negativeMerchandiseRows > 0 || month.merchandiseValue < 0)
  const reportedChange = previousMerchandise !== 0 && !reportedComparisonHasAdjustments ? (latestMerchandise - previousMerchandise) / Math.abs(previousMerchandise) * 100 : null
  const hasReportedSales = reportedMonths.length > 0
  const hasRealData = Boolean(dataset.realStock?.length || hasReportedSales)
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
  const trend = revenue.change === null ? 'n/a' : Math.abs(revenue.change) <= 2 ? 'Flat' : revenue.change > 0 ? 'Up' : 'Down'

  if (!dataset.inventory.length) return <div className="page-stack"><div className="page-heading"><div><h1>Executive overview</h1></div></div><EmptyState>No inventory data loaded. <Link to="/upload">Open Upload Data</Link> to add an inventory file, or reset to sample data.</EmptyState></div>

  return <div className="exec-page">
    <div className="exec-heading"><h1>Executive overview</h1></div>
    <SlicerBar filters={filters} locations={locations} sourceLabel={hasRealData && dataset.isSample ? 'Real + sample data' : dataset.isSample ? 'Sample data only' : 'Your uploaded data'} source={hasRealData && dataset.isSample ? 'mixed' : dataset.isSample ? 'sample' : 'uploaded'} onSet={set} onRemove={remove} onClear={clear} active={active} />
    {!visible.length && <div className="no-match" role="status"><span>No batches match these filters.</span><button type="button" className="button button-subtle" onClick={clear}>Clear filters</button></div>}
    <section className="kpi-row" aria-label="Key figures">
      {hasReportedSales
        ? <KpiCard label="Reported merchandise value, latest 4 months" value={salesMoney(latestMerchandise)} context={`${reportedComparisonHasAdjustments ? `Percentage comparison withheld: source period contains negative adjustments; previous 4 months ${salesMoney(previousMerchandise)}` : reportedChange === null ? 'Previous-period comparison unavailable' : `${changeText(reportedChange)} versus previous 4 months (${salesMoney(previousMerchandise)})`} · all invoice statuses · not affected by slicers`} status={{ tone: 'neutral', label: 'Real report' }} />
        : (hasRevenue || !hasSales) && <KpiCard label="Revenue, last 4 weeks" value={hasRevenue ? salesMoney(revenue.current) : 'n/a'} context={hasRevenue ? `${changeText(revenue.change)} versus previous 4 weeks (${salesMoney(revenue.prior)})` : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: trend === 'Up' ? 'safe' : trend === 'Down' ? 'urgent' : 'neutral', label: trend }} />}
      <KpiCard label={hasRealData && dataset.isSample ? 'Units sold (sample)' : 'Units sold, last 4 weeks'} value={hasSales ? <>{selectedTypes.map((type) => <span className="kpi-part" key={type}>{formatNumber(type === 'packaged' ? boxed.current : bagged.current)} {type === 'packaged' ? 'boxes' : 'bags'}</span>)}</> : 'n/a'} context={hasSales ? `${selectedTypes.map((type) => `${type === 'packaged' ? 'boxes' : 'bags'} ${changeText(type === 'packaged' ? boxed.change : bagged.change)}`).join(' · ')} versus previous 4 weeks${hasRealData && dataset.isSample ? ' · sample sales' : ''}` : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: 'neutral', label: hasRealData && dataset.isSample ? 'Sample' : 'Last 4 weeks' }} />
      <KpiCard label={hasRealData && dataset.isSample ? 'Stock cover (sample)' : 'Stock cover'} value={hasSales ? <>{cover.map((item) => <span className="kpi-part" key={item.type}>{item.value === null ? 'n/a' : item.value.toFixed(1)} wk {item.type === 'packaged' ? 'boxes' : 'bags'}</span>)}</> : 'n/a'} context={hasSales ? `${hasRealData && dataset.isSample ? 'Sample lots and sales' : 'Sellable available stock / average weekly sales'}, last 4 weeks` : <>No sales history. <Link to="/upload">Upload Data</Link></>} status={{ tone: 'neutral', label: hasRealData && dataset.isSample ? 'Sample' : 'Stock cover' }} />
      <KpiCard label={hasRealData && dataset.isSample ? 'Stock at expiry risk (sample dates)' : 'Stock at expiry risk'} value={`${formatNumber(kpis.atRisk.total)} units`} context={<>{kpis.atRisk.groups.map((group) => `${formatNumber(group.quantity)} ${group.unit} by ${group.productType === 'packaged' ? 'expiry date' : 'quality-review date'}`).join(' · ') || 'None in this view'}{value !== null && <> · about {salesMoney(value)} {dataset.isSample ? 'at sample prices' : 'at average net prices'}</>}{hasRealData && dataset.isSample && ' · expiry/review dates are sample assumptions'}{!hasSales && <> · <Link to="/upload">Upload sales</Link> for valuation</>}</>} status={{ tone: kpis.atRisk.total ? 'urgent' : 'safe', label: hasRealData && dataset.isSample ? 'Sample assumptions' : kpis.atRisk.total ? 'At risk' : 'None at risk' }} />
      <KpiCard label={hasRealData && dataset.isSample ? 'Urgent batches (sample dates)' : 'Urgent batches'} value={kpis.urgent.count} context={kpis.urgent.lots.join(', ') || 'None in this view'} status={{ tone: kpis.urgent.count ? 'urgent' : 'safe', label: hasRealData && dataset.isSample ? 'Sample' : `Within ${thresholds.urgentDays} days` }} />
      <KpiCard label={hasRealData && dataset.isSample ? 'Overdue follow-ups (sample CRM)' : 'Overdue follow-ups'} value={dataset.customers ? metrics.overdueFollowUps : 'n/a'} context={dataset.customers ? `${metrics.overdueFollowUps ? `Oldest ${metrics.oldestOverdueDays} days · ` : ''}${metrics.onScheduleFollowUps} on schedule` : 'No customer data loaded'} status={{ tone: !dataset.customers ? 'neutral' : metrics.overdueFollowUps ? 'urgent' : 'safe', label: hasRealData && dataset.isSample ? 'Sample' : !dataset.customers ? 'Not loaded' : metrics.overdueFollowUps ? 'Overdue' : 'On schedule' }} />
    </section>
    <div className="exec-grid">
      {hasReportedSales ? <ReportedSalesChart months={reportedMonths} /> : <SalesChart weeks={weekly} hasSales={hasSales} hasRevenue={hasRevenue} sample={dataset.isSample} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />}
      <ExpiryChart rows={expiryBuckets(filterBatches(dataset.inventory, filters, referenceDate, ['chartBucket']), referenceDate)} selected={filters.chartBucket} onSelect={(key) => toggle('chartBucket', key)} units={units} source={inventorySource} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <LocationChart rows={locationSeries(filterBatches(dataset.inventory, filters, referenceDate, ['chartLocation']))} selected={filters.chartLocation} onSelect={(key) => toggle('chartLocation', key)} units={units} source={inventorySource} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <CommitmentChart rows={productSeries(filterBatches(dataset.inventory, filters, referenceDate, ['chartProduct']))} selected={filters.chartProduct} onSelect={(key) => toggle('chartProduct', key)} units={units} source={inventorySource} activeType={filters.chartType} onToggleType={(type) => toggle('chartType', type)} />
      <BuyerTile rows={buyers.rows} demand={buyers.demand} hasCustomers={dataset.customers !== null} isSample={dataset.isSample} />
      <RouteAssumptionsTable />
      <TopIssuesTile issues={top} total={metrics.issues.length} expanded={showAllIssues} onToggleAll={() => setShowAllIssues((current) => !current)} source={dataset.isSample ? 'sample' : 'uploaded'} />
      {dataset.realStock?.length ? <RealStockSnapshot products={dataset.realStock} locations={realStockLocations} /> : null}
      <PilotStrip measures={dataset.pilotMeasures} isSample={dataset.isSample} />
    </div>
    {showAllIssues && <IssuesPanel issues={metrics.issues} />}
  </div>
}