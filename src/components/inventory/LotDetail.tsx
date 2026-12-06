import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Download, X } from 'lucide-react'
import Papa from 'papaparse'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import type { DashboardIssue, InventoryBatch, SalesRecord, Thresholds } from '../../model'
import { formatDate, formatNumber, formatSalesMoney } from '../../format'
import { atRiskBatches, averageNetPrice, batchDaysRemaining, buildWeeks, requiredBatchGaps } from '../../rules'
import { EmptyState, SeverityBadge, TableFrame } from '../ui'

type Metric = 'available' | 'reserved' | 'onHand' | 'days' | 'findings' | 'value'

const metricLabels: Record<Metric, string> = {
  available: 'Available stock', reserved: 'Reserved stock', onHand: 'Recorded on-hand',
  days: 'Days remaining', findings: 'Rule findings', value: 'Stock value at risk',
}

interface LotDetailProps {
  batch: InventoryBatch
  batches: InventoryBatch[]
  issuesByLot: Map<string, DashboardIssue[]>
  sales: SalesRecord[] | null
  isSample: boolean
  referenceDate: string
  thresholds: Thresholds
  onBack: () => void
}

export function LotDetail({ batch, batches, issuesByLot, sales, isSample, referenceDate, thresholds, onBack }: LotDetailProps) {
  const [metric, setMetric] = useState<Metric | null>(null)
  const [sortBy, setSortBy] = useState<'product' | 'lot' | 'value'>('value')
  const [ascending, setAscending] = useState(true)
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const days = batchDaysRemaining(batch, referenceDate)
  const findings = (item: InventoryBatch) => (issuesByLot.get(item.lot) ?? []).filter((issue) => issue.type !== 'fefo-ineligible')
  const prices = {
    packaged: sales ? averageNetPrice(sales, 'packaged', buildWeeks(referenceDate, 12)) : null,
    green: sales ? averageNetPrice(sales, 'green', buildWeeks(referenceDate, 12)) : null,
  }
  const eligibleUnit = (item: InventoryBatch) => (item.productType === 'packaged' ? ['box', 'boxes', 'caixa', 'caixas'] : ['bag', 'bags', 'saco', 'sacos', 'saca', 'sacas']).includes(item.unit.trim().toLowerCase())
  const riskyLots = new Set(atRiskBatches(batches, referenceDate, thresholds).map((item) => item.lot))
  const valueFor = (item: InventoryBatch, key: Metric): number | null => {
    if (key === 'available') return item.availableQuantity
    if (key === 'reserved') return item.reservedQuantity
    if (key === 'onHand') return item.availableQuantity + item.reservedQuantity
    if (key === 'days') return batchDaysRemaining(item, referenceDate)
    if (key === 'findings') return findings(item).length
    const price = prices[item.productType]
    return price === null || !eligibleUnit(item) || requiredBatchGaps(item).length ? null : riskyLots.has(item.lot) ? item.availableQuantity * price : 0
  }
  const formatValue = (value: number | null, key: Metric, unit: string) => {
    if (value === null || !Number.isFinite(value)) return 'Unavailable'
    if (key === 'value') return formatSalesMoney(value)
    if (key === 'days') return `${formatNumber(Math.abs(value))} ${Math.abs(value) === 1 ? 'day' : 'days'}${value < 0 ? ' past' : ''}`
    if (key === 'findings') return `${value} ${value === 1 ? 'finding' : 'findings'}`
    return `${formatNumber(value)} ${unit}`
  }
  const metrics: Metric[] = ['onHand', 'days', 'available', 'reserved', 'findings']
  if (valueFor(batch, 'value') !== null) metrics.push('value')

  useEffect(() => {
    if (!metric) return
    const previous = returnFocus.current
    const dialog = dialogRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMetric(null) }
      if (event.key !== 'Tab' || !dialog) return
      const controls = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex="0"]')]
      if (!controls.length) { event.preventDefault(); return }
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown); document.body.style.overflow = previousOverflow; previous?.focus() }
  }, [metric])

  const compatible = metric ? batches.filter((item) => {
    if (metric === 'days') return item.dateType === batch.dateType
    if (metric === 'value') return item.productType === batch.productType && eligibleUnit(item)
    if (metric === 'findings') return true
    return item.unit.trim().toLowerCase() === batch.unit.trim().toLowerCase()
  }) : []
  const rows = metric ? compatible.map((item) => ({ batch: item, value: valueFor(item, metric) })).sort((left, right) => {
    if (sortBy === 'value' && (left.value === null || right.value === null)) return left.value === right.value ? left.batch.lot.localeCompare(right.batch.lot) : left.value === null ? 1 : -1
    const order = sortBy === 'value' ? (left.value ?? 0) - (right.value ?? 0) : left.batch[sortBy].localeCompare(right.batch[sortBy])
    return (ascending ? order : -order) || left.batch.lot.localeCompare(right.batch.lot)
  }) : []
  const chartRows = rows.filter((row) => row.value !== null).map((row) => ({ lot: row.batch.lot, value: row.value, selected: row.batch.lot === batch.lot }))

  function openMetric(next: Metric, trigger: HTMLElement) {
    returnFocus.current = trigger
    setSortBy('value')
    setAscending(true)
    setMetric(next)
  }

  function exportRows() {
    if (!metric) return
    const csv = Papa.unparse(rows.map((row) => ({ product: row.batch.product, sku: row.batch.sku, lot: row.batch.lot, location: row.batch.location, dateType: row.batch.dateType, date: row.batch.date ?? '', metric: metricLabels[metric], value: row.value ?? '', unit: metric === 'days' ? 'days' : metric === 'findings' ? 'findings' : metric === 'value' ? 'BRL' : row.batch.unit })), { escapeFormulae: true })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `inventory-${metric}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  function sort(key: typeof sortBy) {
    if (sortBy === key) setAscending((current) => !current)
    else { setSortBy(key); setAscending(true) }
  }

  return <div className="lot-detail page-stack">
    <div className="lot-detail-heading">
      <button type="button" className="lot-back" onClick={onBack} aria-label="Back to inventory" title="Back to inventory"><ArrowLeft size={19} /></button>
      <div><h1>{batch.product}</h1><p>{batch.sku} · lot {batch.lot} · {batch.location} · {batch.dateType === 'expiry' ? 'Expiry' : 'Quality review'} {batch.date ? formatDate(batch.date) : 'unavailable'}</p></div>
    </div>
    <section className="lot-metrics" aria-label={`Metrics for ${batch.lot}`}>
      {metrics.map((key) => <button type="button" className="lot-metric" key={key} aria-label={`${metricLabels[key]}: ${formatValue(valueFor(batch, key), key, batch.unit)}`} onClick={(event) => openMetric(key, event.currentTarget)}>
        <span className="lot-metric-head"><span>{metricLabels[key]}</span><ArrowUpRight size={17} aria-hidden="true" /></span>
        <strong>{formatValue(valueFor(batch, key), key, batch.unit)}</strong>
        <span className="lot-metric-context">{key === 'days' ? (days === null ? 'Date unavailable' : batch.dateType === 'expiry' ? 'Until expiry date' : 'Until quality-review date') : key === 'onHand' ? 'Available + reserved' : key === 'value' ? `${isSample ? 'Sample sales, not real results' : 'Average uploaded net sales price'} · ${thresholds.riskWindowDays}-day window` : key === 'findings' ? 'Inventory rules for this lot' : `Recorded ${key} quantity`}</span>
      </button>)}
    </section>
    <section className="panel lot-findings"><h2>Lot findings</h2>{findings(batch).length ? <div className="issue-list">{findings(batch).map((issue) => <article className="issue-card" key={issue.id}><div className="issue-card-head"><SeverityBadge severity={issue.severity} /><strong>{issue.headline}</strong></div><p><strong>Evidence</strong> {issue.evidence}</p><p><strong>Why it matters</strong> {issue.whyItMatters}</p></article>)}</div> : <EmptyState>No inventory rule findings for this lot.</EmptyState>}</section>
    {metric && <div className="lot-dialog-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setMetric(null) }}>
      <div className="lot-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="lot-dialog-title" tabIndex={-1}>
        <header className="lot-dialog-header"><div><h2 id="lot-dialog-title">{metricLabels[metric]}</h2><p>{batch.product} · {batch.lot}</p></div><button type="button" className="lot-close" onClick={() => setMetric(null)} aria-label="Close metric detail" title="Close"><X size={20} /></button></header>
        <div className="lot-dialog-content">
          <p className="field-note">{metric === 'days' ? `Comparing ${batch.dateType === 'expiry' ? 'expiry' : 'quality-review'} dates only.` : metric === 'value' ? `Available stock within ${thresholds.riskWindowDays} days, valued using ${isSample ? 'sample' : 'uploaded'} average net sales prices. ${isSample ? 'Sample sales, not real results.' : ''}` : metric === 'findings' ? 'Inventory rule findings, excluding order-specific FEFO checks.' : `Comparing lots measured in ${batch.unit}; available and reserved quantities remain separate.`}</p>
          {chartRows.length ? <div className="lot-chart-scroll"><div className="lot-chart" style={{ minWidth: Math.max(420, chartRows.length * 52) }}><ResponsiveContainer width="100%" height={220} initialDimension={{ width: 540, height: 220 }}><BarChart data={chartRows} margin={{ top: 8, right: 12, bottom: 5, left: 0 }}><CartesianGrid vertical={false} stroke="var(--chart-grid)" /><XAxis dataKey="lot" tick={{ fontSize: 10 }} interval={0} /><YAxis tick={{ fontSize: 10 }} width={52} /><Bar dataKey="value" isAnimationActive={false}>{chartRows.map((row) => <Cell key={row.lot} fill={row.selected ? '#07583f' : '#bad9ca'} />)}</Bar></BarChart></ResponsiveContainer></div></div> : <EmptyState>No comparable values available.</EmptyState>}
          <div className="lot-table-heading"><span>{rows.length} {rows.length === 1 ? 'lot' : 'lots'}</span><button type="button" className="button button-subtle" onClick={exportRows}><Download size={15} /> Export CSV</button></div>
          <TableFrame><table className="data-table"><thead><tr><th aria-sort={sortBy === 'product' ? (ascending ? 'ascending' : 'descending') : 'none'}><button type="button" className="sort-button" onClick={() => sort('product')}>Product ↕</button></th><th aria-sort={sortBy === 'lot' ? (ascending ? 'ascending' : 'descending') : 'none'}><button type="button" className="sort-button" onClick={() => sort('lot')}>Lot ↕</button></th><th>Location</th><th>Date</th><th aria-sort={sortBy === 'value' ? (ascending ? 'ascending' : 'descending') : 'none'}><button type="button" className="sort-button" onClick={() => sort('value')}>{metricLabels[metric]} ↕</button></th></tr></thead><tbody>{rows.map((row) => <tr key={row.batch.lot} className={row.batch.lot === batch.lot ? 'lot-selected-row' : undefined}><td>{row.batch.product}</td><td>{row.batch.lot}</td><td>{row.batch.location}</td><td>{row.batch.date ? formatDate(row.batch.date) : 'Unavailable'}</td><td>{formatValue(row.value, metric, row.batch.unit)}</td></tr>)}</tbody></table></TableFrame>
        </div>
      </div>
    </div>}
  </div>
}