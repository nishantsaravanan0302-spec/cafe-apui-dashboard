import { describe, expect, it } from 'vitest'
import { sampleDataset } from './sample-data'
import { aggregateSales, averageNetPrice, buildWeeks, movingAverage, salesHeadline, salesValueAtRisk, stockCover, trailing4VsPrior4 } from './rules'
import { defaultThresholds } from './store'
import { formatSalesMoney } from './format'

describe('sales rules', () => {
  const weeks = buildWeeks('2026-09-29', 12)
  const sales = sampleDataset.sales!
  const rows = aggregateSales(sales, weeks)
  const revenues = rows.map((row) => row.packaged.revenue! + row.green.revenue!)

  it('builds twelve rolling weeks and computes revenue and moving averages', () => {
    expect(weeks).toHaveLength(12)
    expect(weeks[11]).toEqual({ start: '2026-09-23', end: '2026-09-29' })
    expect(buildWeeks('2026-09-30', 12)[11].end).toBe('2026-09-30')
    expect(revenues.reduce((sum, value) => sum + value, 0)).toBe(678150)
    expect(trailing4VsPrior4(revenues)).toMatchObject({ current: 223980, prior: 222240 })
    expect(trailing4VsPrior4(revenues).change).toBeCloseTo(0.8, 1)
    expect(movingAverage(revenues)[11]).toBe(55995)
  })

  it('keeps units and prices separate for each type', () => {
    expect(trailing4VsPrior4(rows.map((row) => row.packaged.units))).toMatchObject({ current: 247, prior: 251 })
    expect(trailing4VsPrior4(rows.map((row) => row.green.units))).toMatchObject({ current: 122, prior: 120 })
    expect(trailing4VsPrior4(rows.map((row) => row.packaged.revenue!))).toMatchObject({ current: 59280, prior: 60240 })
    expect(trailing4VsPrior4(rows.map((row) => row.green.revenue!))).toMatchObject({ current: 164700, prior: 162000 })
    expect(averageNetPrice(sales, 'packaged', weeks)).toBe(240)
    expect(averageNetPrice(sales, 'green', weeks)).toBe(1350)
    expect(stockCover(sampleDataset.inventory, rows, 'packaged')).toBeCloseTo(5.9, 1)
    expect(stockCover(sampleDataset.inventory, rows, 'green')).toBeCloseTo(16.7, 1)
    expect(stockCover(sampleDataset.inventory, aggregateSales([], weeks), 'green')).toBeNull()
    expect(stockCover(sampleDataset.inventory.map((batch) => ({ ...batch, unit: 'kg' })), rows, 'green')).toBeNull()
    expect(salesValueAtRisk(sampleDataset.inventory.map((batch) => ({ ...batch, unit: 'kg' })), sales, weeks, '2026-09-29', defaultThresholds)).toBeNull()
    expect(formatSalesMoney(1234.56)).toBe('R$ 1.234,56')
    expect(salesValueAtRisk(sampleDataset.inventory, sales, weeks, '2026-09-29', defaultThresholds)).toBe(387420)
    expect(salesHeadline(trailing4VsPrior4(revenues).change, 458, 387420, 60, true)).toBe('Revenue is flat (+0.8% versus the previous four weeks) while 458 units, worth about R$ 387.420 at sample prices, sit within 60 days of their expiry or quality-review date.')
  })
})