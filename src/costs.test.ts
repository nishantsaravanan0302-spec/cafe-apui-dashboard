import { describe, expect, it } from 'vitest'
import { costPerBag, formatBRL } from './costs'

describe('logistics cost calculations', () => {
  it('recalculates per-bag cost and formats Brazilian currency', () => {
    expect(costPerBag(4600, 250)).toBe(18.4)
    expect(costPerBag(3800, 250)).toBe(15.2)
    expect(formatBRL(costPerBag(4600, 250))).toContain('18,40')
  })

  it('blocks negative values and handles zero bags as n/a', () => {
    expect(costPerBag(-1, 250)).toBeNull()
    expect(costPerBag(10, -1)).toBeNull()
    expect(costPerBag(100, 0)).toBeNull()
    expect(formatBRL(null)).toBe('n/a')
  })
})