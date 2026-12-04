import { useMemo, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState, InlineNotice, MetricCard, PageHeading, Panel, TableFrame } from '../components/ui'
import type { InventoryBatch, OrderScenario, Severity } from '../model'
import { batchDaysRemaining, deriveDashboard, evaluateFefo, requiredBatchGaps, recommendedBatchGaps } from '../rules'
import { useDashboardStore } from '../store'

export const Route = createFileRoute('/inventory')({
  head: () => ({ meta: [{ title: 'Inventory | Café Apuí' }, { name: 'description', content: 'Inventory exceptions and FEFO analysis.' }] }),
  component: InventoryRoute,
})

function InventoryRoute() {
  const { dataset, referenceDate, thresholds, updateTransfer } = useDashboardStore()
  const [scenario, setScenario] = useState<OrderScenario>(() => dataset.orders?.[0] ?? blankOrder())
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'date-asc' | 'date-desc' | 'lot-asc'>('date-asc')
  const [showFullTable, setShowFullTable] = useState(false)

  const metrics = useMemo(() => deriveDashboard(dataset, referenceDate, thresholds), [dataset, referenceDate, thresholds])
  const fefo = useMemo(() => scenario.sku && scenario.quantity > 0
    ? evaluateFefo(dataset.inventory, scenario, referenceDate, dataset.transferAssumptions)
    : [], [dataset.inventory, dataset.transferAssumptions, referenceDate, scenario])
  const earliestEligible = fefo.find((result) => result.eligible)
  const exceptionLots = [...new Set(metrics.issues.filter((issue) => issue.recordKind === 'inventory').map((issue) => issue.recordId))]
  const exceptions = dataset.inventory.filter((batch) => exceptionLots.includes(batch.lot))
  const filteredInventory = dataset.inventory.filter((batch) => {
    const matchesText = !search || `${batch.lot} ${batch.sku} ${batch.product} ${batch.location}`.toLowerCase().includes(search.toLowerCase())
    const matchesType = filter === 'all' || (filter === 'blocked' ? requiredBatchGaps(batch).length > 0 : batch.productType === filter)
    return matchesText && matchesType
  }).sort((left, right) => {
    if (sort === 'lot-asc') return left.lot.localeCompare(right.lot)
    const leftDays = batchDaysRemaining(left, referenceDate)
    const rightDays = batchDaysRemaining(right, referenceDate)
    const leftSort = leftDays ?? Number.MAX_SAFE_INTEGER
    const rightSort = rightDays ?? Number.MAX_SAFE_INTEGER
    return sort === 'date-asc' ? leftSort - rightSort : rightSort - leftSort
  })

  function updateScenario<K extends keyof OrderScenario>(key: K, value: OrderScenario[K]) {
    setScenario((current) => ({ ...current, [key]: value }))
  }

  function batchStatus(batch: InventoryBatch): { label: string; tone: Severity } {
    if (requiredBatchGaps(batch).length) return { label: 'Blocked', tone: 'Urgent' }
    const days = batchDaysRemaining(batch, referenceDate)
    if (days !== null && days <= thresholds.urgentDays) return { label: 'Urgent', tone: 'Urgent' }
    if (metrics.issues.some((issue) => issue.recordId === batch.lot)) return { label: 'Review', tone: 'Review' }
    return { label: 'Within date window', tone: 'Info' }
  }

  function batchFacts(batch: InventoryBatch) {
    return [
      ['Product', batch.product], ['Product type', batch.productType], ['SKU', batch.sku], ['Lot', batch.lot],
      ['Location', batch.location], ['Detailed location', batch.detailedInventoryLocation ?? 'Missing'],
      ['Date type', batch.dateType], ['Date', batch.date ?? 'Missing'], ['Days remaining', batchDaysRemaining(batch, referenceDate) ?? 'Unavailable'],
      ['Manufacturing date', batch.manufacturingDate ?? 'Missing'], ['Available', `${batch.availableQuantity} ${batch.unit}`],
      ['Reserved', `${batch.reservedQuantity} ${batch.unit}`], ['Crop year', batch.cropYear ?? 'Not applicable'],
      ['Quality grade', batch.qualityGrade ?? 'Missing / not applicable'], ['Cupping approved', batch.cuppingApproved === null ? 'Not applicable' : batch.cuppingApproved ? 'Yes' : 'Pending'],
      ['Quality sheet', batch.qualitySheet ? 'Available' : batch.productType === 'green' ? 'Missing' : 'Not applicable'],
      ['Samples', batch.samplesAvailable ? 'Available' : batch.productType === 'green' ? 'Not recorded' : 'Not applicable'],
      ['Required data gaps', requiredBatchGaps(batch).join(', ') || 'None'], ['Recommended data gaps', recommendedBatchGaps(batch).join(', ') || 'None'],
      ['Rules flagged', metrics.issues.filter((issue) => issue.recordId === batch.lot).map((issue) => issue.type.replaceAll('-', ' ')).join(', ') || 'None'],
      ...Object.entries(batch.extraFields ?? {}).map(([field, value]) => [`Source field · ${field}`, String(value ?? '')]),
    ]
  }

  return (
    <div className="page-stack">
      <PageHeading title="Inventory exceptions and FEFO analysis" description="Packaged coffee is assessed by expiry date; green coffee by quality-review date and cupping approval." />
      <div className="metric-grid metric-grid-three">
        <MetricCard label="Stock at expiry risk" value={metrics.inventory.packagedAvailableAtRisk + metrics.inventory.greenBagsAtRisk} tone="urgent" detail={`${metrics.inventory.packagedAvailableAtRisk} boxes by expiry · ${metrics.inventory.greenBagsAtRisk} bags by quality review`} />
        <MetricCard label="Urgent batches" value={metrics.inventory.urgentBatches} tone="urgent" detail={`At or inside ${thresholds.urgentDays} days`} />
        <MetricCard label="Blocked records" value={metrics.inventory.blockedRecords} tone="urgent" detail="Missing required data for allocation analysis" />
      </div>

      {!dataset.inventory.length ? <EmptyState>No inventory data loaded. Upload an inventory file or reset to sample data.</EmptyState> : <>
        <Panel title="Exceptions" description={`${exceptions.length} lots have rule-generated findings. Expand a row to inspect the full record and every rule flag.`}>
          <div className="exception-list">
            {exceptions.map((batch) => {
              const status = batchStatus(batch)
              const days = batchDaysRemaining(batch, referenceDate)
              return <details className="exception-item" key={batch.lot} id={batch.lot}>
                <summary><span className="exception-summary-main"><span className={`severity severity-${status.tone.toLowerCase()}`}><span aria-hidden="true">{status.tone === 'Urgent' ? '!' : status.tone === 'Review' ? '?' : 'i'}</span>{status.label}</span><strong>{batch.lot}</strong><span>{batch.product}</span></span><span className="exception-summary-meta">{days === null ? 'Date unavailable' : `${days} days`} · {batch.availableQuantity} {batch.unit} available · {batch.reservedQuantity} reserved <ChevronDown size={16} aria-hidden="true" /></span></summary>
                <dl className="fact-grid">{batchFacts(batch).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              </details>
            })}
          </div>
        </Panel>

        <Panel title="FEFO analysis" description="First Expired, First Out subject to completeness, stock, shelf-life, and transfer checks. This is analysis only.">
          <InlineNotice tone="warning">No stock reservation or Omie update occurs. Results show how each batch compares with the scenario only.</InlineNotice>
          {!dataset.isSample && !dataset.orders && <p className="field-note">No order file was uploaded. This scenario starts blank and remains editable.</p>}
          <div className="scenario-grid">
            <label>Order / scenario<input value={scenario.orderId} onChange={(event) => updateScenario('orderId', event.target.value)} /></label>
            <label>Customer<input value={scenario.customer} onChange={(event) => updateScenario('customer', event.target.value)} /></label>
            <label>SKU<input value={scenario.sku} onChange={(event) => updateScenario('sku', event.target.value)} /></label>
            <label>Product<input value={scenario.product} onChange={(event) => updateScenario('product', event.target.value)} /></label>
            <label>Quantity<input type="number" min="1" value={scenario.quantity} onChange={(event) => updateScenario('quantity', Math.max(1, Number(event.target.value) || 1))} /></label>
            <label>Unit<input value={scenario.unit} onChange={(event) => updateScenario('unit', event.target.value)} /></label>
            <label>Delivery date<input type="date" value={scenario.deliveryDate} onChange={(event) => updateScenario('deliveryDate', event.target.value)} /></label>
            <label>Destination<input value={scenario.destination} onChange={(event) => updateScenario('destination', event.target.value)} /></label>
            <label>Minimum shelf life on delivery (days)<input type="number" min="0" value={scenario.minimumShelfLifeDays} onChange={(event) => updateScenario('minimumShelfLifeDays', Math.max(0, Number(event.target.value) || 0))} /></label>
          </div>
          {scenario.sku && <>
            {earliestEligible && <div className="eligible-finding"><Check size={18} /><div><strong>Earliest-expiring eligible batch: {earliestEligible.batch.lot}</strong><span>{earliestEligible.batch.availableQuantity} {earliestEligible.batch.unit} available · {earliestEligible.shelfLifeDays} shelf-life days on delivery · {earliestEligible.transferDays}-day transfer</span></div></div>}
            <div className="fefo-results">
              {fefo.map((result) => <details className={`fefo-batch ${result.eligible ? 'fefo-pass' : 'fefo-fail'}`} key={result.batch.lot} open={result.batch.lot === earliestEligible?.batch.lot}>
                <summary><span className="fefo-status">{result.eligible ? '✓ Pass' : '× Fail'}</span><strong>{result.batch.lot}</strong><span>{result.batch.product} · {result.batch.location}</span><span className="fefo-qty">{result.batch.availableQuantity} {result.batch.unit} available</span></summary>
                <ul className="check-list">{result.checks.map((check) => <li className={check.passed ? 'check-pass' : 'check-fail'} key={check.key}><span aria-hidden="true">{check.passed ? '✓' : '×'}</span><span><strong>{check.label}</strong><small>{check.detail}</small></span></li>)}</ul>
              </details>)}
            </div>
          </>}
          <Panel title="Transfer-time assumptions" description="Editable sample estimates. Transfer days are compared with the available delivery lead time.">
            {dataset.transferAssumptions.length ? <div className="table-frame" tabIndex={0} role="region" aria-label="Transfer time assumptions"><table className="data-table"><thead><tr><th>From location</th><th>To destination</th><th>Transit days</th></tr></thead><tbody>
              {dataset.transferAssumptions.map((item, index) => <tr key={`${item.from}-${item.to}`}><td>{item.from}</td><td>{item.to}</td><td><label className="inline-edit"><span className="sr-only">Transit days from {item.from} to {item.to}</span><input type="number" min="0" step="1" value={item.transitDays} onChange={(event) => updateTransfer(index, { transitDays: Math.max(0, Number(event.target.value) || 0) })} /></label></td></tr>)}
            </tbody></table></div> : <EmptyState>No transfer-time assumptions loaded.</EmptyState>}
          </Panel>
        </Panel>

        <Panel title="All inventory batches" description={`${dataset.inventory.length} rows · collapsible table. Units remain explicit in every row.`}>
          <div className="filter-row">
            <label>Product type<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All types</option><option value="packaged">Packaged</option><option value="green">Green coffee</option><option value="blocked">Blocked records</option></select></label>
            <label>Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Lot, SKU, product or location" /></label>
            <label>Sort<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="date-asc">Earliest date</option><option value="date-desc">Latest date</option><option value="lot-asc">Lot ID</option></select></label>
            <button type="button" className="button button-subtle" onClick={() => setShowFullTable((current) => !current)}>{showFullTable ? 'Collapse table' : 'Expand table'}</button>
          </div>
          {showFullTable && <TableFrame><table className="data-table"><thead><tr><th>Status</th><th>Product</th><th>SKU</th><th>Lot</th><th>Location</th><th>Date type</th><th>Date</th><th>Days remaining</th><th>Available</th><th>Reserved</th><th>Units</th><th>Missing fields</th></tr></thead><tbody>
            {filteredInventory.map((batch) => {
              const gaps = [...requiredBatchGaps(batch), ...recommendedBatchGaps(batch)]
              const status = batchStatus(batch)
              return <tr id={`table-${batch.lot}`} key={batch.lot}><td><span className={`severity severity-${status.tone.toLowerCase()}`}>{status.tone === 'Urgent' ? '!' : status.tone === 'Review' ? '?' : 'i'} {status.label}</span></td><td>{batch.product}</td><td>{batch.sku}</td><td>{batch.lot}</td><td>{batch.location}</td><td>{batch.dateType === 'expiry' ? 'Expiry date' : 'Quality-review date'}</td><td>{batch.date ?? 'Missing'}</td><td>{batchDaysRemaining(batch, referenceDate) ?? 'Unavailable'}</td><td>{batch.availableQuantity}</td><td>{batch.reservedQuantity}</td><td>{batch.unit}</td><td>{gaps.length ? gaps.join(', ') : 'None'}</td></tr>
            })}
          </tbody></table></TableFrame>}
        </Panel>
      </>}
    </div>
  )
}

function blankOrder(): OrderScenario {
  return { orderId: '', customer: '', sku: '', product: '', quantity: 1, unit: '', deliveryDate: '', destination: '', minimumShelfLifeDays: 30 }
}