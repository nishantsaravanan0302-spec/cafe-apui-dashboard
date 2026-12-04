import { describe, expect, it } from 'vitest'
import { sampleDataset } from './sample-data'
import { daysBetween, deriveDashboard, evaluateFefo, expiryTimeline } from './rules'
import type { Thresholds } from './model'

const thresholds: Thresholds = { urgentDays: 30, riskWindowDays: 60, minimumShelfLifeDays: 30 }
const referenceDate = '2026-09-29'

describe('shared sample rules', () => {
  it('calculates summary figures and unit-separated risk from dates', () => {
    const metrics = deriveDashboard(sampleDataset, referenceDate, thresholds)

    expect(metrics.inventory.packagedAvailableAtRisk).toBe(208)
    expect(metrics.inventory.greenBagsAtRisk).toBe(250)
    expect(metrics.inventory.packagedAvailableAtRisk + metrics.inventory.greenBagsAtRisk).toBe(458)
    expect(metrics.inventory.urgentBatches).toBe(3)
    expect(metrics.inventory.blockedRecords).toBe(1)
    expect(metrics.inventory.dataGapRecords).toBe(3)
    expect(metrics.overdueFollowUps).toBe(2)
    expect(metrics.oldestOverdueDays).toBe(3)
    expect(metrics.onScheduleFollowUps).toBe(1)
  })

  it('computes dates across month and year boundaries', () => {
    expect(daysBetween('2026-09-29', '2026-10-05')).toBe(6)
    expect(daysBetween('2026-09-29', '2026-11-13')).toBe(45)
    expect(daysBetween('2026-09-29', '2027-02-10')).toBe(134)
    expect(daysBetween('not-a-date', '2026-10-05')).toBeNull()
  })

  it('keeps the expiry timeline separated by packaged and green dates', () => {
    expect(expiryTimeline(sampleDataset, referenceDate)).toEqual([
      { key: '0–30 days', min: 0, max: 30, packaged: 3, green: 0 },
      { key: '31–60 days', min: 31, max: 60, packaged: 2, green: 2 },
      { key: '61–90 days', min: 61, max: 90, packaged: 2, green: 1 },
      { key: 'Over 90 days', min: 91, max: Infinity, packaged: 0, green: 1 },
    ])
  })

  it('evaluates every SO-1048 eligibility check independently', () => {
    const order = sampleDataset.orders![0]
    const results = evaluateFefo(sampleDataset.inventory, order, referenceDate, sampleDataset.transferAssumptions)
    const byLot = new Map(results.map((result) => [result.batch.lot, result]))

    expect(byLot.get('CA25009')?.shelfLifeDays).toBe(1)
    expect(byLot.get('CA25009')?.checks.find((check) => check.key === 'quantity')?.passed).toBe(false)
    expect(byLot.get('CA25014')?.shelfLifeDays).toBe(14)
    expect(byLot.get('CA25014')?.checks.find((check) => check.key === 'shelf-life')?.passed).toBe(false)
    expect(byLot.get('CA25018')?.shelfLifeDays).toBe(34)
    expect(byLot.get('CA25018')?.eligible).toBe(true)
    expect(byLot.get('CA25022')?.shelfLifeDays).toBe(57)
    expect(byLot.get('CA25022')?.checks.find((check) => check.key === 'transfer')?.passed).toBe(false)
    expect(byLot.get('CA25037')?.eligible).toBe(false)
    expect(byLot.get('CA25037')?.checks.find((check) => check.key === 'sku')?.passed).toBe(false)
    expect(results.filter((result) => result.eligible).map((result) => result.batch.lot)).toEqual(['CA25018'])
  })

  it('recomputes eligibility when the order delivery date changes', () => {
    const original = sampleDataset.orders![0]
    const movedDelivery = { ...original, deliveryDate: '2026-10-10' }
    const results = evaluateFefo(sampleDataset.inventory, movedDelivery, referenceDate, sampleDataset.transferAssumptions)
    expect(results.filter((result) => result.eligible).map((result) => result.batch.lot)).toEqual(['CA25022'])
  })
})