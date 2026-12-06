import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import type { DashboardIssue, InventoryBatch } from '../../model'
import { batchDaysRemaining, recommendedBatchGaps, requiredBatchGaps } from '../../rules'
import { formatDate } from '../../format'
import { batchStatus, daysLeftText, type BatchStatus } from '../../overview'
import { EmptyState, Panel, StatusChip, TableFrame } from '../ui'

type SortKey = 'status' | 'product' | 'lot' | 'location' | 'date' | 'days' | 'available' | 'reserved'

const STATUS_RANK: Record<string, number> = { Blocked: 0, Urgent: 1, Review: 2, 'Within window': 3, OK: 4 }

interface Row {
  batch: InventoryBatch
  status: BatchStatus
  days: number | null
  gaps: string[]
}

function tone(status: BatchStatus) {
  return status.tone === 'Urgent' ? 'urgent' : status.tone === 'Review' ? 'review' : status.tone === 'Info' || status.tone === 'OK' ? 'safe' : 'neutral'
}

export function BatchTable({ batches, issuesByLot, referenceDate, targetLot, onInspect }: { batches: InventoryBatch[]; issuesByLot: Map<string, DashboardIssue[]>; referenceDate: string; targetLot: string | undefined; onInspect: (lot: string) => void }) {
  const [open, setOpen] = useState(true)
  const [type, setType] = useState('all')
  const [location, setLocation] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'days', dir: 'asc' })

  const rows: Row[] = useMemo(() => batches.map((batch) => ({
    batch,
    status: batchStatus(issuesByLot.get(batch.lot) ?? []),
    days: batchDaysRemaining(batch, referenceDate),
    gaps: [...requiredBatchGaps(batch), ...recommendedBatchGaps(batch)],
  })), [batches, issuesByLot, referenceDate])

  const locations = [...new Set(batches.map((batch) => batch.location))].sort()
  const statuses = [...new Set(rows.map((row) => row.status.label))].sort((left, right) => STATUS_RANK[left] - STATUS_RANK[right])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = rows.filter(({ batch, status: rowStatus }) =>
      (type === 'all' || batch.productType === type) &&
      (location === 'all' || batch.location === location) &&
      (status === 'all' || rowStatus.label === status) &&
      (!term || `${batch.lot} ${batch.sku} ${batch.product} ${batch.location}`.toLowerCase().includes(term)))
    const direction = sort.dir === 'asc' ? 1 : -1
    const value = (row: Row): string | number => {
      switch (sort.key) {
        case 'status': return STATUS_RANK[row.status.label] ?? 9
        case 'product': return row.batch.product
        case 'lot': return row.batch.lot
        case 'location': return row.batch.location
        case 'date': return row.batch.date ?? '9999-12-31'
        case 'days': return row.days ?? Number.MAX_SAFE_INTEGER
        case 'available': return row.batch.availableQuantity
        case 'reserved': return row.batch.reservedQuantity
      }
    }
    return [...filtered].sort((left, right) => {
      const a = value(left)
      const b = value(right)
      const order = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))
      return order * direction || left.batch.lot.localeCompare(right.batch.lot)
    })
  }, [rows, type, location, status, search, sort])

  const header = (key: SortKey, label: string, numeric = false) => {
    const active = sort.key === key
    const Icon = !active ? ChevronsUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
    return (
      <th aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={numeric ? 'numeric' : undefined}>
        <button type="button" className="sort-button" onClick={() => setSort((current) => ({ key, dir: current.key === key && current.dir === 'asc' ? 'desc' : 'asc' }))}>
          {label}<Icon size={13} aria-hidden="true" />
        </button>
      </th>
    )
  }

  return (
    <Panel
      title="All inventory batches"
      description={`${visible.length} of ${rows.length} rows. Units stay explicit in every row; boxes and bags are never added together.`}
      action={<button type="button" className="button button-subtle" aria-expanded={open} onClick={() => setOpen((current) => !current)}>{open ? 'Collapse table' : 'Expand table'}</button>}
    >
      {open && <>
        <div className="filter-row">
          <label>Product type<select value={type} onChange={(event) => setType(event.target.value)}><option value="all">All types</option><option value="packaged">Packaged</option><option value="green">Green coffee</option></select></label>
          <label>Location<select value={location} onChange={(event) => setLocation(event.target.value)}><option value="all">All locations</option>{locations.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Lot, SKU, product or location" /></label>
        </div>
        {visible.length ? (
          <TableFrame>
            <table className="data-table batch-table">
              <thead><tr>
                {header('status', 'Status')}{header('product', 'Product')}<th>SKU</th>{header('lot', 'Lot')}{header('location', 'Location')}
                <th>Date type</th>{header('date', 'Date')}{header('days', 'Days remaining', true)}{header('available', 'Available', true)}{header('reserved', 'Reserved', true)}
                <th>Units</th><th>Missing fields</th><th>Lot detail</th>
              </tr></thead>
              <tbody>
                {visible.map(({ batch, status: rowStatus, days, gaps }) => (
                  <tr id={`table-${batch.lot}`} key={batch.lot} className={targetLot === batch.lot ? 'is-targeted' : undefined}>
                    <td><StatusChip tone={tone(rowStatus)}>{rowStatus.label}</StatusChip></td>
                    <td>{batch.product}</td><td className="nowrap">{batch.sku}</td><td className="nowrap"><strong>{batch.lot}</strong></td><td>{batch.location}</td>
                    <td className="nowrap">{batch.dateType === 'expiry' ? 'Expiry date' : 'Quality-review date'}</td>
                    <td className="nowrap">{batch.date ? formatDate(batch.date) : 'Missing'}</td>
                    <td className="numeric nowrap">{days === null ? 'Unavailable' : daysLeftText(days).replace(/ left$/, '')}</td>
                    <td className="numeric">{batch.availableQuantity}</td><td className="numeric">{batch.reservedQuantity}</td>
                    <td>{batch.unit}</td>
                    <td className="gap-cell">{gaps.length ? gaps.join(', ') : 'None'}</td>
                    <td><button type="button" className="button button-subtle" onClick={() => onInspect(batch.lot)}>View {batch.lot}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableFrame>
        ) : <EmptyState>No batches match these filters.</EmptyState>}
      </>}
    </Panel>
  )
}
