import { describe, expect, it } from 'vitest'
import { realStockLocations, realStockProducts, reportedSalesMonths } from './real-data'

describe('curated real workbook summaries', () => {
  it('keeps real stock by product and source warehouse without an aggregate total row', () => {
    expect(realStockProducts).toHaveLength(51)
    expect(realStockLocations).toHaveLength(8)
    expect(realStockProducts.every((product) => product.sku && product.product)).toBe(true)
    expect(realStockProducts.some((product) => /total geral/i.test(product.product))).toBe(false)
    expect(realStockLocations).toContain('Manaus - Navegam')
  })

  it('uses the updated May 2026 product-row sum, excluding report totals', () => {
    const may = reportedSalesMonths.find((month) => month.period === '2026-05')
    expect(may).toMatchObject({
      merchandiseValue: -403198.14,
      negativeMerchandiseRows: 5,
      negativeQuantityRows: 5,
    })
    expect(reportedSalesMonths).toHaveLength(29)
  })
})
