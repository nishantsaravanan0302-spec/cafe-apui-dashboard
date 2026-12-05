import { filterChips, type DashboardFilters } from '../../overview'
import type { InventoryProductType } from '../../model'

interface SlicerBarProps {
  filters: DashboardFilters
  locations: string[]
  referenceLabel: string
  sourceLabel: string
  isSample: boolean
  onSet: <K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) => void
  onRemove: (key: keyof DashboardFilters) => void
  onClear: () => void
  active: boolean
}

export function SlicerBar({ filters, locations, referenceLabel, sourceLabel, isSample, onSet, onRemove, onClear, active }: SlicerBarProps) {
  const chips = filterChips(filters)
  return (
    <section className="slicer-bar" aria-label="Dashboard filters">
      <div className="slicer-row">
        <label>Location
          <select value={filters.location ?? ''} onChange={(event) => onSet('location', event.target.value || null)}>
            <option value="">All locations</option>
            {locations.map((location) => <option key={location} value={location}>{location}</option>)}
          </select>
        </label>
        <label>Product type
          <select value={filters.productType ?? ''} onChange={(event) => onSet('productType', (event.target.value || null) as InventoryProductType | null)}>
            <option value="">All product types</option>
            <option value="packaged">Packaged</option>
            <option value="green">Green coffee</option>
          </select>
        </label>
        <label>Date window
          <select value={String(filters.window)} onChange={(event) => onSet('window', event.target.value === 'all' ? 'all' : (Number(event.target.value) as 30 | 60 | 90))}>
            <option value="all">All dates</option>
            <option value="30">Within 30 days</option>
            <option value="60">Within 60 days</option>
            <option value="90">Within 90 days</option>
          </select>
        </label>
        <button type="button" className="button button-subtle" onClick={onClear} disabled={!active}>Clear filters</button>
        <p className="slicer-meta">
          <span>Reference date {referenceLabel}</span>
          <span className={`source-badge ${isSample ? 'source-sample' : 'source-upload'}`}>{sourceLabel}</span>
        </p>
      </div>
      {chips.length > 0 && (
        <ul className="chip-list" aria-label="Active filters">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" className="filter-chip" onClick={() => onRemove(chip.id)} aria-label={`Remove filter ${chip.label}`}>
                {chip.label} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
