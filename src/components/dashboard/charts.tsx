import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import type { DataProvenance, InventoryProductType } from '../../model'
import {
  TYPE_LABEL,
  type BucketKey,
  type BucketRow,
  type LocationRow,
  type ProductRow,
} from '../../overview'
import { formatNumber } from '../../format'
import { ChartTile } from './ChartTile'

const CHART_HEIGHT = 178
const TYPES: InventoryProductType[] = ['packaged', 'green']

interface ShapeProps { x?: number; y?: number; width?: number; height?: number; payload?: unknown }
interface LabelProps { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown }

interface BarOptions<T> {
  keyOf: (row: T) => string
  describe: (row: T) => string
  fill: (row: T) => string
  selected: string | null
  onSelect: (key: string) => void
  onHover: (key: string | null) => void
}

/** A bar that is a real button: focusable, labelled, and toggles a dashboard filter. */
function selectableBar<T>(options: BarOptions<T>) {
  return function renderBar(props: ShapeProps) {
    const { x = 0, y = 0, width = 0, height = 0, payload } = props
    if (!(width > 0) || !(height > 0) || !payload) return <g />
    const row = payload as T
    const key = options.keyOf(row)
    const pressed = options.selected === key
    const dimmed = options.selected !== null && !pressed
    return (
      <rect
        className="bar-shape"
        role="button"
        tabIndex={0}
        aria-pressed={pressed}
        aria-label={options.describe(row)}
        x={x} y={y} width={width} height={height} rx={2}
        style={{ fill: options.fill(row), opacity: dimmed ? 0.4 : 1 }}
        onClick={() => options.onSelect(key)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            options.onSelect(key)
          }
        }}
        onMouseEnter={() => options.onHover(key)}
        onMouseLeave={() => options.onHover(null)}
        onFocus={() => options.onHover(key)}
        onBlur={() => options.onHover(null)}
      />
    )
  }
}

function valueLabel(light: boolean, suffix = '') {
  return function Label({ x, y, width, height, value }: LabelProps) {
    const [nx, ny, nw, nh] = [x, y, width, height].map(Number)
    const amount = Number(value)
    if (!amount || !(nw > 0) || !(nh > 0)) return null
    const horizontal = nw >= nh
    if ((horizontal ? nw : nh) < (suffix ? 36 : 26) || nh < (suffix ? 8 : 15)) return null
    return <text className="bar-value" x={nx + nw / 2} y={ny + nh / 2} textAnchor="middle" dominantBaseline="central" style={{ fill: light ? '#fff' : '#1f2933', fontSize: suffix ? 10 : undefined }}>{suffix ? `${amount.toFixed(1)}${suffix}` : formatNumber(amount)}</text>
  }
}

const FILL: Record<InventoryProductType, string> = { packaged: 'var(--chart-packaged)', green: 'var(--chart-green)' }
const TINT: Record<InventoryProductType, string> = { packaged: 'var(--chart-packaged-soft)', green: 'var(--chart-green-soft)' }

interface LegendProps {
  units: Record<InventoryProductType, string>
  activeType: InventoryProductType | null
  onToggle: (type: InventoryProductType) => void
  tint?: boolean
}

function TypeLegend({ units, activeType, onToggle, tint }: LegendProps) {
  return (
    <div className="chart-legend" role="group" aria-label="Product type legend. Select to filter the dashboard.">
      {TYPES.map((type) => (
        <button key={type} type="button" className="legend-item" aria-pressed={activeType === type} onClick={() => onToggle(type)}>
          <span className="legend-swatch" style={{ background: FILL[type] }} aria-hidden="true" />
          {TYPE_LABEL[type]} ({units[type]})
        </button>
      ))}
      {tint && <span className="legend-note"><span className="legend-swatch legend-soft" aria-hidden="true" />Lighter shade is reserved stock</span>}
    </div>
  )
}

function FilterCell({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="cell-filter" aria-pressed={active} onClick={onClick}>{children}</button>
}

function lotsText(lots: string[]) {
  return lots.length ? lots.join(', ') : 'none'
}

interface SharedChartProps {
  units: Record<InventoryProductType, string>
  source: DataProvenance
  activeType: InventoryProductType | null
  onToggleType: (type: InventoryProductType) => void
}

/* ---------- A: expiry buckets ---------- */

export function ExpiryChart({
  rows, selected, onSelect, units, source, activeType, onToggleType,
}: SharedChartProps & { rows: BucketRow[]; selected: BucketKey | null; onSelect: (key: BucketKey) => void }) {
  const [hover, setHover] = useState<string | null>(null)
  const total = (type: InventoryProductType) => rows.reduce((sum, row) => sum + row[type], 0)
  const describe = (row: BucketRow) => `${row.label}: ${row.packaged} ${units.packaged} packaged, ${row.green} ${units.green} green coffee`
  const common = (type: InventoryProductType) => selectableBar<BucketRow>({
    keyOf: (row) => row.key, describe, fill: () => FILL[type], selected,
    onSelect: (key) => onSelect(key as BucketKey), onHover: setHover,
  })
  const hovered = rows.find((row) => row.key === hover)
  const empty = rows.every((row) => !row.packaged && !row.green)

  return (
    <ChartTile
      className="span-5"
      title="How soon does stock expire?"
      subtitle="Available stock by days until expiry or quality review"
      source={source}
      summary={`Available stock by days remaining. ${rows.map(describe).join('. ')}.`}
      legend={<TypeLegend units={units} activeType={activeType} onToggle={onToggleType} />}
      readout={hovered
        ? <><strong>{hovered.label}</strong>: {hovered.packaged} {units.packaged} + {hovered.green} {units.green}. Lots: {lotsText([...hovered.packagedLots, ...hovered.greenLots])}.</>
        : <>Available now: {formatNumber(total('packaged'))} {units.packaged} + {formatNumber(total('green'))} {units.green}. Select a column to filter.</>}
      table={
        <table className="data-table">
          <thead><tr><th>Days remaining</th><th className="numeric">{TYPE_LABEL.packaged} ({units.packaged})</th><th className="numeric">{TYPE_LABEL.green} ({units.green})</th><th>Lots</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row"><FilterCell active={selected === row.key} onClick={() => onSelect(row.key)}>{row.label}</FilterCell></th>
                <td className="numeric">{row.packaged}</td><td className="numeric">{row.green}</td>
                <td>{lotsText([...row.packagedLots, ...row.greenLots])}</td>
              </tr>
            ))}
            <tr className="total-row"><th scope="row">Total</th><td className="numeric">{total('packaged')}</td><td className="numeric">{total('green')}</td><td /></tr>
          </tbody>
        </table>
      }
    >
      {empty ? <p className="chart-empty">No available stock in this view.</p> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 360, height: CHART_HEIGHT }}>
          <BarChart data={rows} margin={{ top: 8, right: 6, bottom: 0, left: -18 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--line)' }} tick={{ fontSize: 11, fill: 'var(--muted)' }} interval="preserveStartEnd" minTickGap={5} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} />
            {TYPES.map((type) => (
              <Bar key={type} dataKey={type} stackId="stock" isAnimationActive={false} shape={common(type)}>
                <LabelList dataKey={type} content={valueLabel(true)} />
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartTile>
  )
}

/* ---------- B: locations ---------- */

export function LocationChart({
  rows, selected, onSelect, units, source, activeType, onToggleType,
}: SharedChartProps & { rows: LocationRow[]; selected: string | null; onSelect: (key: string) => void }) {
  const [hover, setHover] = useState<string | null>(null)
  const [percentage, setPercentage] = useState(false)
  const totals = { packaged: rows.reduce((sum, row) => sum + row.packaged, 0), green: rows.reduce((sum, row) => sum + row.green, 0) }
  const share = (row: LocationRow, type: InventoryProductType) => totals[type] > 0 && !units[type].includes(' / ') ? row[type] / totals[type] * 100 : null
  const percentText = (value: number | null) => value === null ? 'n/a' : `${value.toFixed(1)}%`
  const chartRows = rows.map((row) => ({ ...row, packagedShare: share(row, 'packaged'), greenShare: share(row, 'green') }))
  const describe = (row: LocationRow) =>
    `${row.label}: ${row.packaged} ${units.packaged} packaged${percentage ? ` (${percentText(share(row, 'packaged'))} of packaged stock)` : ''} and ${row.green} ${units.green} green coffee${percentage ? ` (${percentText(share(row, 'green'))} of green stock)` : ''} available; ${row.packagedReserved} ${units.packaged} and ${row.greenReserved} ${units.green} reserved`
  const shape = (type: InventoryProductType) => selectableBar<LocationRow>({
    keyOf: (row) => row.key, describe, fill: () => FILL[type], selected, onSelect, onHover: setHover,
  })
  const hovered = rows.find((row) => row.key === hover)

  return (
    <ChartTile
      className="span-4"
      title="Where is the stock?"
      subtitle={percentage ? 'Share of each product type across locations' : 'Available stock by location'}
      source={source}
      summary={`Available stock by location${percentage ? ', as a percentage of each product type' : ''}. ${rows.map(describe).join('. ')}.`}
      legend={<><div className="sales-modes" role="group" aria-label="Location stock metric"><button type="button" aria-pressed={!percentage} onClick={() => setPercentage(false)}>Quantity</button><button type="button" aria-pressed={percentage} onClick={() => setPercentage(true)}>Percentage</button></div><TypeLegend units={units} activeType={activeType} onToggle={onToggleType} /></>}
      readout={hovered
        ? <><strong>{hovered.label}</strong>: {hovered.packaged ? `${formatNumber(hovered.packaged)} ${units.packaged}${percentage ? ` (${percentText(share(hovered, 'packaged'))})` : ''} (${formatNumber(hovered.packagedReserved)} reserved)` : ''}{hovered.packaged && hovered.green ? ' + ' : ''}{hovered.green ? `${formatNumber(hovered.green)} ${units.green}${percentage ? ` (${percentText(share(hovered, 'green'))})` : ''} (${formatNumber(hovered.greenReserved)} reserved)` : ''}. Lots: {lotsText([...hovered.packagedLots, ...hovered.greenLots])}.</>
        : <>{percentage ? 'Percentages use separate totals for each product type. ' : ''}{rows.length} {rows.length === 1 ? 'location' : 'locations'}. Reserved stock is shown on hover or focus. Select a bar to filter.</>}
      table={
        <table className="data-table">
          <thead><tr><th>Location</th><th className="numeric">{TYPE_LABEL.packaged} ({percentage ? '%' : units.packaged})</th><th className="numeric">{TYPE_LABEL.green} ({percentage ? '%' : units.green})</th><th className="numeric">Reserved</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row"><FilterCell active={selected === row.key} onClick={() => onSelect(row.key)}>{row.label}</FilterCell></th>
                <td className="numeric">{percentage ? percentText(share(row, 'packaged')) : row.packaged}</td><td className="numeric">{percentage ? percentText(share(row, 'green')) : row.green}</td>
                <td className="numeric">{[row.packagedReserved ? `${row.packagedReserved} ${units.packaged}` : '', row.greenReserved ? `${row.greenReserved} ${units.green}` : ''].filter(Boolean).join(' + ') || '0'}</td>
              </tr>
            ))}
            <tr className="total-row"><th scope="row">Total</th><td className="numeric">{percentage ? percentText(totals.packaged && !units.packaged.includes(' / ') ? 100 : null) : totals.packaged}</td><td className="numeric">{percentage ? percentText(totals.green && !units.green.includes(' / ') ? 100 : null) : totals.green}</td><td /></tr>
          </tbody>
        </table>
      }
    >
      {!rows.length ? <p className="chart-empty">No locations in this view.</p> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 360, height: CHART_HEIGHT }}>
          <BarChart data={percentage ? chartRows : rows} layout="vertical" margin={{ top: 4, right: 10, bottom: 0, left: 0 }} barCategoryGap="24%">
            <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} domain={percentage ? [0, 100] : undefined} tickFormatter={percentage ? (value: number) => `${value}%` : undefined} />
            <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={{ stroke: 'var(--line)' }} tick={{ fontSize: 12, fill: 'var(--ink)' }} interval={0} />
            {TYPES.map((type) => (
              <Bar key={type} dataKey={percentage ? `${type}Share` : type} stackId={percentage ? undefined : 'stock'} barSize={percentage ? Math.min(12, Math.max(2, (150 / Math.max(1, rows.length) - 4) / 2)) : undefined} isAnimationActive={false} shape={shape(type)}>
                <LabelList dataKey={percentage ? `${type}Share` : type} content={valueLabel(true, percentage ? '%' : '')} />
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartTile>
  )
}

/* ---------- C: available vs reserved by product ---------- */

export function CommitmentChart({
  rows, selected, onSelect, units, source, activeType, onToggleType,
}: SharedChartProps & { rows: ProductRow[]; selected: string | null; onSelect: (key: string) => void }) {
  const [hover, setHover] = useState<string | null>(null)
  const describe = (row: ProductRow) => `${row.label}: ${row.available} ${row.unit} available, ${row.reserved} ${row.unit} reserved`
  const shape = (part: 'available' | 'reserved') => selectableBar<ProductRow>({
    keyOf: (row) => row.key, describe,
    fill: (row) => (part === 'available' ? FILL[row.productType] : TINT[row.productType]),
    selected, onSelect, onHover: setHover,
  })
  const hovered = rows.find((row) => row.key === hover)
  const share = (row: ProductRow) => {
    const all = row.available + row.reserved
    return all ? `${Math.round((row.reserved / all) * 100)}%` : 'n/a'
  }

  return (
    <ChartTile
      className="span-4"
      title="How much is already committed?"
      subtitle="Available and reserved quantity by product"
      source={source}
      summary={`Available and reserved by product. ${rows.map(describe).join('. ')}.`}
      legend={<TypeLegend units={units} activeType={activeType} onToggle={onToggleType} tint />}
      readout={hovered
        ? <><strong>{hovered.label}</strong>: {formatNumber(hovered.available)} available, {formatNumber(hovered.reserved)} reserved ({share(hovered)} of the total {hovered.unit}). Lots: {lotsText(hovered.lots)}.</>
        : <>Reserved stock is already committed to orders in the source data.</>}
      table={
        <table className="data-table">
          <thead><tr><th>Product</th><th>Unit</th><th className="numeric">Available</th><th className="numeric">Reserved</th><th className="numeric">Reserved share</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row"><FilterCell active={selected === row.key} onClick={() => onSelect(row.key)}>{row.label}</FilterCell></th>
                <td>{row.unit}</td><td className="numeric">{row.available}</td><td className="numeric">{row.reserved}</td><td className="numeric">{share(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      {!rows.length ? <p className="chart-empty">No products in this view.</p> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 360, height: CHART_HEIGHT }}>
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 10, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={142} tickLine={false} axisLine={{ stroke: 'var(--line)' }} tick={{ fontSize: 11, fill: 'var(--ink)' }} interval={0} />
            <Bar dataKey="available" stackId="commit" isAnimationActive={false} shape={shape('available')}>
              <LabelList dataKey="available" content={valueLabel(true)} />
            </Bar>
            <Bar dataKey="reserved" stackId="commit" isAnimationActive={false} shape={shape('reserved')}>
              <LabelList dataKey="reserved" content={valueLabel(false)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartTile>
  )
}
