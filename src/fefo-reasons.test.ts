import { describe, expect, it } from 'vitest'
import { sampleDataset, SAMPLE_REFERENCE_DATE } from './sample-data'
import { evaluateFefo, fefoOutcome, fefoReason } from './rules'

const order = sampleDataset.orders![0]
const results = evaluateFefo(sampleDataset.inventory, order, SAMPLE_REFERENCE_DATE, sampleDataset.transferAssumptions)
const byLot = (lot: string) => results.find((result) => result.batch.lot === lot)!

describe('FEFO per-batch outcome and reason for SO-1048', () => {
  it('names the earliest-expiring eligible batch', () => {
    expect(results.find((result) => result.eligible)?.batch.lot).toBe('CA25018')
  })

  it.each([
    ['CA25009', 'not-eligible', 'All stock reserved; 1 shelf-life day on delivery.'],
    ['CA25014', 'not-eligible', '14 shelf-life days on delivery, below the 30-day minimum.'],
    ['CA25018', 'eligible', '100 boxes available, 34 shelf-life days on delivery, 1-day transfer from São Paulo DC, complete data.'],
    ['CA25022', 'not-eligible', '57 shelf-life days and enough stock, but the 6-day transfer misses the delivery date.'],
    ['CA25037', 'blocked', 'Missing manufacturing and expiry dates, and SKU is CA-R250, not CA-R500.'],
  ])('%s is %s', (lot, outcome, reason) => {
    expect(fefoOutcome(byLot(lot))).toBe(outcome)
    expect(fefoReason(byLot(lot), order)).toBe(reason)
  })
})
