import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber, formatSalesMoney } from '../../format'
import type { ReportedSalesMonth } from '../../model'
import { ChartTile } from './ChartTile'

function monthLabel(period: string) {
  const [year, month] = period.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
}

export function ReportedSalesChart({ months }: { months: ReportedSalesMonth[] }) {
  const rows = months.map((month) => ({
    ...month,
    label: monthLabel(month.period),
    marker: month.period === months.at(-1)?.period || month.period === months.reduce((best, item) => item.merchandiseValue > best.merchandiseValue ? item : best, months[0]!).period
      || month.period === months.reduce((best, item) => item.merchandiseValue < best.merchandiseValue ? item : best, months[0]!).period,
  }))
  const total = months.reduce((sum, month) => sum + month.merchandiseValue, 0)
  const latest = months.at(-1)

  return <ChartTile
    className="span-7 sales-tile"
    title="Reported merchandise value"
    subtitle="Monthly merchandise totals for all product rows · all source statuses · not affected by slicers"
    source="real"
    summary={`${months.length} monthly source periods from ${monthLabel(months[0]?.period ?? '')} through ${monthLabel(latest?.period ?? '')}. Amounts include the invoice statuses selected in the source workbook.`}
    readout={<>Source reported {formatSalesMoney(total)} across {months.length} months. Includes returned, partially returned, rejected, denied and voided statuses selected in the workbook. Negative monthly adjustments are preserved.</>}
    table={<table className="data-table"><thead><tr><th>Month</th><th className="numeric">Total de Mercadoria (R$)</th><th className="numeric">Source quantity*</th><th className="numeric">Negative rows</th></tr></thead><tbody>
      {rows.map((row) => <tr key={row.period}><th>{monthLabel(row.period)}</th><td className="numeric">{formatSalesMoney(row.merchandiseValue)}</td><td className="numeric">{formatNumber(row.sourceQuantity)}</td><td className="numeric">{row.negativeMerchandiseRows}</td></tr>)}
    </tbody></table>}
  >
    <ResponsiveContainer width="100%" height={178} initialDimension={{ width: 650, height: 178 }}>
      <LineChart data={rows} margin={{ top: 20, right: 24, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={Math.max(0, Math.ceil(rows.length / 10) - 1)} minTickGap={4} tickLine={false} />
        <YAxis tick={{ fontSize: 10 }} width={52} tickFormatter={(value: number) => value < 0 ? `-${Math.round(Math.abs(value) / 1000)}k` : value >= 1000 ? `${Number((value / 1000).toFixed(1))}k` : String(value)} />
        <Tooltip content={({ active, payload }) => {
          const month = payload?.[0]?.payload as ReportedSalesMonth & { label: string } | undefined
          return active && month ? <div className="sales-tooltip"><strong>{monthLabel(month.period)}</strong><div>{formatSalesMoney(month.merchandiseValue)} reported merchandise</div><div>{formatNumber(month.sourceQuantity)} source quantity units (not standardized)</div><div>{month.negativeMerchandiseRows} negative product rows</div></div> : null
        }} />
        <Line dataKey="merchandiseValue" stroke="#315d73" strokeWidth={2.5} dot={{ r: 2 }} isAnimationActive={false} name="Reported merchandise value">
          <LabelList dataKey="marker" content={({ x, y, value, index }: { x?: string | number; y?: string | number; value?: unknown; index?: number }) => {
            if (!value || x === undefined || y === undefined || index === undefined) return null
            const amount = rows[index]?.merchandiseValue
            const pointX = Number(x)
            const pointY = Number(y)
            return amount === undefined || !Number.isFinite(pointX) || !Number.isFinite(pointY) ? null : <text x={pointX} y={pointY - 9} textAnchor="middle" className="bar-value">{formatSalesMoney(amount)}</text>
          }} />
        </Line>
      </LineChart>
    </ResponsiveContainer>
    <p className="source-quantity-note">*Source quantities combine product-specific units and are not summed as a comparable unit.</p>
  </ChartTile>
}