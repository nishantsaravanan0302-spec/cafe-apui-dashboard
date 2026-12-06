import { useState } from 'react'
import { CartesianGrid, LineChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from '@tanstack/react-router'
import type { InventoryProductType } from '../../model'
import { formatDate, formatNumber, formatSalesMoney as salesMoney } from '../../format'
import { movingAverage, type SalesWeek } from '../../rules'
import { ChartTile } from './ChartTile'

type Mode = 'revenue' | 'packaged' | 'green'

export function SalesChart({ weeks, hasSales, hasRevenue, sample, activeType, onToggleType }: {
  weeks: SalesWeek[]; hasSales: boolean; hasRevenue: boolean; sample: boolean
  activeType: InventoryProductType | null; onToggleType: (type: InventoryProductType) => void
}) {
  const [selectedMode, setMode] = useState<Mode>('revenue')
  const mode = !hasRevenue && selectedMode === 'revenue' ? 'packaged' : selectedMode
  const totals = weeks.map((week) => mode === 'revenue' ? (week.packaged.revenue ?? 0) + (week.green.revenue ?? 0) : week[mode].units)
  const averages = movingAverage(totals)
  const highest = Math.max(...totals, 0)
  const lowest = Math.min(...totals, Infinity)
  const rows = weeks.map((week, index) => ({
    ...week,
    label: formatDate(week.end).slice(0, 6),
    packagedValue: mode === 'revenue' ? week.packaged.revenue : mode === 'packaged' ? week.packaged.units : 0,
    greenValue: mode === 'revenue' ? week.green.revenue : mode === 'green' ? week.green.units : 0,
    total: totals[index],
    average: averages[index],
    totalLabel: index === weeks.length - 1 || totals[index] === highest || totals[index] === lowest ? (mode === 'revenue' ? salesMoney(totals[index]) : formatNumber(totals[index])) : '',
  }))
  const revenueTotal = weeks.reduce((sum, week) => sum + (week.packaged.revenue ?? 0) + (week.green.revenue ?? 0), 0)
  const legend = <div className="sales-controls"><div className="sales-modes" role="group" aria-label="Sales metric">
    {([['revenue', 'Revenue (R$)'], ['packaged', 'Boxes'], ['green', 'Bags']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={mode === key} disabled={key === 'revenue' && !hasRevenue} onClick={() => setMode(key)}>{label}</button>)}
  </div><div className="chart-legend">{(['packaged', 'green'] as const).map((type) => <button key={type} type="button" className="legend-item" aria-pressed={activeType === type} onClick={() => onToggleType(type)}><span className="legend-swatch" style={{ background: `var(--chart-${type})` }} />{type === 'packaged' ? 'Packaged (boxes)' : 'Green coffee (bags)'}</button>)}{mode === 'revenue' && <span className="legend-note"><span className="legend-swatch" style={{ background: '#28343e' }} />Total revenue</span>}<span className="legend-note">┄ 4-week average</span></div></div>

  return <ChartTile className="span-7 sales-tile" title="Are sales growing?" subtitle="Weekly net sales · Not filtered by location or date window." source={sample ? 'sample' : hasSales ? 'uploaded' : 'none'} summary={`Twelve weeks ending ${formatDate(weeks.at(-1)?.end)}. ${hasRevenue ? `Net revenue ${salesMoney(weeks.reduce((sum, week) => sum + (week.packaged.revenue ?? 0) + (week.green.revenue ?? 0), 0))}.` : 'Revenue not supplied.'}`} legend={legend}
    readout={<>{hasSales && hasRevenue ? `12-week total ${salesMoney(revenueTotal)}. ` : ''}{sample ? 'Sample sales, not real results.' : hasSales ? 'Uploaded sales.' : 'No sales history in this view.'}{hasSales && !hasRevenue && ' Net revenue not supplied.'}</>}
    table={!hasSales ? <p className="chart-empty">No sales history loaded. <Link to="/upload">Open Upload Data</Link>.</p> : <table className="data-table"><thead><tr><th>Week ending</th><th>Boxes</th><th>Bags</th><th>Net revenue</th><th>4-week average ({mode === 'revenue' ? 'R$' : mode === 'packaged' ? 'boxes' : 'bags'})</th></tr></thead><tbody>{rows.map((week) => <tr key={week.end}><th>{formatDate(week.end)}</th><td>{week.packaged.units}</td><td>{week.green.units}</td><td>{hasRevenue ? salesMoney((week.packaged.revenue ?? 0) + (week.green.revenue ?? 0)) : 'Not supplied'}</td><td>{week.average === null ? '—' : mode === 'revenue' ? salesMoney(week.average) : formatNumber(week.average)}</td></tr>)}</tbody></table>}>
    {!hasSales ? <p className="chart-empty">No sales history loaded. <Link to="/upload">Open Upload Data</Link>.</p> : <ResponsiveContainer width="100%" height={178} initialDimension={{ width: 650, height: 178 }}>
      <LineChart data={rows} margin={{ top: 24, right: 25, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={8} tickLine={false} />
        <YAxis tick={{ fontSize: 10 }} width={48} tickFormatter={(value: number) => mode === 'revenue' && value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : String(value)} />
        <Tooltip content={({ active, payload }) => {
          const week = payload?.[0]?.payload as SalesWeek | undefined
          return active && week ? <div className="sales-tooltip"><strong>{formatDate(week.start)} – {formatDate(week.end)}</strong><div>Packaged: {week.packaged.units} boxes{hasRevenue ? ` · ${salesMoney(week.packaged.revenue ?? 0)}` : ''}</div><div>Green: {week.green.units} bags{hasRevenue ? ` · ${salesMoney(week.green.revenue ?? 0)}` : ''}</div></div> : null
        }} />
        {mode === 'revenue' && <Line dataKey="packagedValue" stroke="var(--chart-packaged)" strokeWidth={2} dot={false} isAnimationActive={false} name="Packaged revenue" />}
        {mode === 'revenue' && <Line dataKey="greenValue" stroke="var(--chart-green)" strokeWidth={2} dot={false} isAnimationActive={false} name="Green coffee revenue" />}
        <Line dataKey="total" stroke={mode === 'revenue' ? '#28343e' : `var(--chart-${mode})`} strokeWidth={2.5} dot={{ r: 2 }} isAnimationActive={false} name={mode === 'revenue' ? 'Total revenue' : mode === 'packaged' ? 'Boxes sold' : 'Bags sold'}><LabelList dataKey="totalLabel" position="top" style={{ fontSize: 10, fill: '#34414c' }} /></Line>
        <Line dataKey="average" stroke="#c27419" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} isAnimationActive={false} name="4-week moving average" />
      </LineChart>
    </ResponsiveContainer>}
  </ChartTile>
}