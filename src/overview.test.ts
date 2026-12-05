import { describe, expect, it } from 'vitest'
import { sampleDataset } from './sample-data'
import { deriveDashboard } from './rules'
import {
  EMPTY_FILTERS,
  buyerPipeline,
  expiryBuckets,
  filterBatches,
  filterChips,
  headlineSentence,
  inventoryKpis,
  locationSeries,
  pilotSummary,
  productSeries,
  routeComparison,
  topIssues,
  typeUnits,
  type DashboardFilters,
} from './overview'
import { percent } from './format'
import type { Thresholds } from './model'

const referenceDate = '2026-09-29'
const thresholds: Thresholds = { urgentDays: 30, riskWindowDays: 60, minimumShelfLifeDays: 30 }
const inventory = sampleDataset.inventory

const kpisFor = (filters: DashboardFilters = EMPTY_FILTERS) =>
  inventoryKpis(filterBatches(inventory, filters, referenceDate), referenceDate, thresholds)

describe('executive dashboard sample values', () => {
  it('derives the KPI row from the data', () => {
    const kpis = kpisFor()
    expect(kpis.atRisk.total).toBe(458)
    expect(kpis.atRisk.groups.map((group) => [group.productType, group.unit, group.quantity])).toEqual([
      ['packaged', 'boxes', 208],
      ['green', 'bags', 250],
    ])
    expect(kpis.urgent).toMatchObject({ count: 3, lots: ['CA25009', 'CA25031', 'CA25014'] })
    expect(kpis.blocked).toMatchObject({ count: 1, lots: ['CA25037'], quantities: [{ unit: 'boxes', quantity: 54 }] })
    expect(kpis.completeness).toMatchObject({ complete: 9, total: 12 })
    expect(Math.round(kpis.completeness.percent ?? 0)).toBe(75)
    expect(kpis.completeness.gapKinds).toEqual(expect.arrayContaining(['missing dates', 'missing quality grade', 'missing location detail']))
    expect(kpis.reserved.map((row) => [row.unit, row.reserved, row.available])).toEqual([['boxes', 70, 416], ['bags', 85, 510]])
    expect(kpis.reserved.map((row) => Math.round(row.share ?? 0))).toEqual([14, 14])
    expect(kpis.atRisk.valueAtRisk).toBeNull()
  })

  it('takes overdue follow-ups from the shared rules engine', () => {
    const metrics = deriveDashboard(sampleDataset, referenceDate, thresholds)
    expect([metrics.overdueFollowUps, metrics.oldestOverdueDays, metrics.onScheduleFollowUps]).toEqual([2, 3, 1])
  })

  it('splits available stock into expiry buckets that total 416 boxes and 510 bags', () => {
    const rows = expiryBuckets(inventory, referenceDate)
    const byKey = Object.fromEntries(rows.map((row) => [row.key, [row.packaged, row.green]]))
    expect(byKey).toEqual({ '0-30': [84, 0], '31-60': [124, 250], '61-90': [154, 60], '90+': [0, 200], none: [54, 0] })
    expect(rows.reduce((sum, row) => sum + row.packaged, 0)).toBe(416)
    expect(rows.reduce((sum, row) => sum + row.green, 0)).toBe(510)
  })

  it('summarises stock by location and by product', () => {
    const locations = Object.fromEntries(locationSeries(inventory).map((row) => [row.key, [row.packaged, row.green]]))
    expect(locations).toEqual({
      'Apuí Warehouse': [0, 310], 'São Paulo DC': [270, 0], 'Campinas Depot': [56, 0], 'Manaus Hub': [90, 200],
    })
    const products = productSeries(inventory)
    expect(products.map((row) => [row.label, row.available, row.reserved])).toEqual([
      ['Roasted 500g', 242, 54],
      ['Roasted 250g', 86, 6],
      ['Ground 1kg', 88, 10],
      ['Green Specialty Arabica', 160, 15],
      ['Green Robusta Amazônica', 350, 70],
    ])
    expect(typeUnits(inventory)).toEqual({ packaged: 'boxes', green: 'bags' })
  })

  it('lists the five highest-severity issues, one row per batch', () => {
    const { issues } = deriveDashboard(sampleDataset, referenceDate, thresholds)
    const top = topIssues(issues, null, 5)
    expect(top.map((issue) => [issue.recordId, issue.type, issue.daysRemaining])).toEqual([
      ['CA25037', 'blocked-data', null],
      ['CA25009', 'fully-reserved', 6],
      ['CA25031', 'urgent-date', 10],
      ['CA25014', 'urgent-date', 19],
      ['GC26007', 'quality-pending', 45],
    ])
  })

  it('writes a one-sentence headline without action wording', () => {
    const sentence = headlineSentence(kpisFor(), thresholds)
    expect(sentence).toBe('3 batches expire within 30 days and 1 record is blocked by missing dates.')
    expect(sentence).not.toMatch(/should|recommend|approve|assign|escalate/i)
  })
})

describe('cross-filtering', () => {
  it('changes KPI values when a chart segment is selected and restores them when cleared', () => {
    const original = kpisFor()
    const greenOnly = kpisFor({ ...EMPTY_FILTERS, chartType: 'green' })
    expect(greenOnly.atRisk.total).toBe(250)
    expect(greenOnly.urgent.count).toBe(0)
    expect(greenOnly.reserved.map((row) => row.unit)).toEqual(['bags'])

    const bucket = kpisFor({ ...EMPTY_FILTERS, chartBucket: '0-30' })
    expect(bucket.urgent.count).toBe(3)
    expect(bucket.atRisk.total).toBe(84)

    expect(kpisFor(EMPTY_FILTERS)).toEqual(original)
  })

  it('combines slicers with chart filters', () => {
    const filtered = filterBatches(inventory, { ...EMPTY_FILTERS, location: 'Manaus Hub', window: 90, chartType: 'packaged' }, referenceDate)
    expect(filtered.map((batch) => batch.lot)).toEqual(['CA25022'])
    expect(filterChips({ ...EMPTY_FILTERS, location: 'Manaus Hub', window: 90 }).map((chip) => chip.id)).toEqual(['location', 'window'])
  })

  it('lets a chart ignore its own dimension so every category stays visible', () => {
    const filters = { ...EMPTY_FILTERS, chartLocation: 'São Paulo DC' }
    const others = filterBatches(inventory, filters, referenceDate)
    const own = filterBatches(inventory, filters, referenceDate, ['chartLocation'])
    expect(locationSeries(others)).toHaveLength(1)
    expect(locationSeries(own)).toHaveLength(4)
  })

  it('returns nothing when filters match no batch', () => {
    expect(filterBatches(inventory, { ...EMPTY_FILTERS, location: 'Apuí Warehouse', window: 30 }, referenceDate)).toEqual([])
  })
})

describe('safe arithmetic and tile data', () => {
  it('handles zero denominators', () => {
    expect(percent(0, 0)).toBeNull()
    const empty = inventoryKpis([], referenceDate, thresholds)
    expect(empty.completeness.percent).toBeNull()
    expect(empty.reserved).toEqual([])
    expect(headlineSentence(empty, thresholds)).toContain('No batches are urgent')
    const noneAvailable = inventoryKpis(
      inventory.filter((batch) => batch.lot === 'CA25009').map((batch) => ({ ...batch, reservedQuantity: 0 })),
      referenceDate,
      thresholds,
    )
    expect(noneAvailable.reserved[0].share).toBeNull()
    expect(pilotSummary({ ...sampleDataset.pilotMeasures!, reportingHoursBefore: 0 }).percentSaved).toBeNull()
  })

  it('summarises the buyer pipeline from dates and volumes', () => {
    const { rows, demand } = buyerPipeline(sampleDataset.customers!, referenceDate)
    expect(rows.map((row) => row.statusText)).toEqual(['3 days overdue', '2 days overdue', 'On schedule'])
    expect(demand).toEqual(['60 boxes per month', '52 bags per quarter'])
  })

  it('reads route values live and never ranks a winner', () => {
    const base = routeComparison(sampleDataset.routeCosts!)
    expect(base.rows.map((row) => row.costPerBag)).toEqual([18.4, 15.2])
    expect(base.note).toBe('Route B has the lower cost per bag, with more handling steps and longer transit.')
    const edited = routeComparison(sampleDataset.routeCosts!.map((route) => route.route === 'Route B' ? { ...route, bags: 0 } : route))
    expect(edited.rows[1].costPerBag).toBeNull()
    expect(edited.note).toContain('no route is ranked')
  })

  it('computes the pilot reporting-time change', () => {
    const summary = pilotSummary(sampleDataset.pilotMeasures!)
    expect(summary.hoursSaved).toBe(3)
    expect(Math.round(summary.percentSaved ?? 0)).toBe(46)
  })
})
