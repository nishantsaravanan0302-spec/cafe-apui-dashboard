import { formatNumber } from '../../format'
import type { RealStockProduct } from '../../model'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { EmptyState } from '../ui'
import { ChartTile } from './ChartTile'

export function RealStockSnapshot({ products, locations }: { products: RealStockProduct[]; locations: string[] }) {
  const rows = products.flatMap((product) => locations
    .filter((location) => product.locationQuantities[location] !== undefined)
    .map((location) => ({ product, location, quantity: product.locationQuantities[location] })))
  const locationRows = locations.map((location) => ({
    location,
    productRows: rows.filter((row) => row.location === location).length,
  })).sort((left, right) => right.productRows - left.productRows)
  const summary = `${products.length} real product records across ${locations.length} source locations. Each bar counts product-location entries with a recorded quantity; units are absent, so quantities are not summed.`

  return <ChartTile
    className="span-12 real-stock-chart"
    title="Real stock by warehouse"
    subtitle="Product-location records · quantities are per SKU and not summed"
    source="real"
    summary={summary}
    readout={<>Bars count product-location entries with a quantity in the real stock workbook. The report does not include units, snapshot date, lots, expiry dates or reservations.</>}
    table={products.length ? <table className="data-table"><thead><tr><th>Product</th><th>SKU</th><th>Family</th><th>Warehouse</th><th className="numeric">Reported quantity*</th></tr></thead><tbody>
      {rows.map((row, index) => <tr key={`${row.product.sku}-${row.location}-${index}`}><td>{row.product.product}</td><td>{row.product.sku}</td><td>{row.product.family ?? 'Not recorded'}</td><td>{row.location}</td><td className="numeric">{formatNumber(row.quantity)}</td></tr>)}
    </tbody></table> : <EmptyState>No real stock rows are available.</EmptyState>}
  >
    {products.length ? <ResponsiveContainer width="100%" height={210} initialDimension={{ width: 360, height: 210 }}>
      <BarChart data={locationRows} layout="vertical" margin={{ top: 4, right: 25, bottom: 0, left: 0 }} barCategoryGap="22%">
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
        <YAxis type="category" dataKey="location" width={150} tick={{ fontSize: 10 }} interval={0} />
        <Bar dataKey="productRows" fill="var(--chart-green)" isAnimationActive={false}>
          <LabelList dataKey="productRows" position="right" style={{ fontSize: 10, fill: '#34414c' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer> : <p className="chart-empty">No real stock data loaded.</p>}
  </ChartTile>
}