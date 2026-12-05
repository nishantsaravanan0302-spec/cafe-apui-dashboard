import { describe, expect, it } from 'vitest'
import { autoMapHeaders, parseFlexibleDate, parseUploadFile, rejectedRowsCsv, uploadTemplates, validateInventoryUpload, validateSalesUpload } from './upload'
import * as XLSX from 'xlsx'
import { sampleInventory } from './sample-data'
import { aggregateSales, buildWeeks } from './rules'

describe('local upload helpers', () => {
  it('maps Portuguese sales headers without confusing quantity and revenue', () => {
    expect(autoMapHeaders(['data venda', 'tipo', 'quantidade', 'valor liquido'], 'sales')).toMatchObject({ date: 'data venda', productType: 'tipo', units: 'quantidade', netRevenue: 'valor liquido' })
    expect(autoMapHeaders(['data', 'vendas', 'receita'], 'sales')).toMatchObject({ date: 'data', units: 'vendas', netRevenue: 'receita' })
    expect(autoMapHeaders(['data', 'quantidade', 'faturamento'], 'sales').netRevenue).toBe('faturamento')
    expect(uploadTemplates.sales.rows).toHaveLength(3)
  })

  it('validates sales by row and aggregates valid dates into inclusive weeks', () => {
    const mapping = { date: 'date', productType: 'type', sku: 'sku', units: 'units', netRevenue: 'revenue' }
    const rows = [
      { date: '23/09/2026', type: 'packaged', units: '2', revenue: '480' },
      { date: '2026-09-29', sku: 'CA-R500', units: '3', revenue: '720' },
      { date: '2026-09-22', type: 'green', units: '4', revenue: '' },
      { date: '2026-10-01', type: 'green', units: '1', revenue: '3' },
      { date: 'not-a-date', type: 'green', units: '1', revenue: '3' },
      { date: '2026-09-29', sku: 'UNKNOWN', units: '1', revenue: '3' },
      { date: '2026-09-29', type: 'green', units: '-1', revenue: '3' },
      { date: '2026-09-29', type: 'green', units: 'bad', revenue: '-3' },
      { date: '2026-09-29', type: 'green', units: '1', revenue: 'bad' },
    ]
    const result = validateSalesUpload(rows, mapping, sampleInventory, '2026-09-29')
    expect(result.validRows).toHaveLength(3)
    expect(result.warningRows).toMatchObject([{ rowNumber: 5, message: expect.stringContaining('ignored') }])
    expect(result.rejectedRows.map((row) => row.rowNumber)).toEqual([6, 7, 8, 9, 9, 10])
    expect(result.dateAssumptions[0]).toContain('DD/MM/YYYY')
    const weeks = aggregateSales(result.validRows, buildWeeks('2026-09-29', 12))
    expect(weeks[11].packaged).toEqual({ units: 5, revenue: 1200 })
    expect(weeks[10].green).toEqual({ units: 4, revenue: null })
  })
  it('auto-maps common English and Portuguese headers', () => {
    const mapping = autoMapHeaders(['Lote', 'Código', 'Produto', 'Tipo', 'Local', 'Validade', 'Saldo', 'Reservado', 'Unidade'], 'inventory')
    expect(mapping.lot).toBe('Lote')
    expect(mapping.sku).toBe('Código')
    expect(mapping.date).toBe('Validade')
    expect(mapping.availableQuantity).toBe('Saldo')
    expect(mapping.reservedQuantity).toBe('Reservado')
  })

  it('never maps a unit-cost column to the unit field', () => {
    const headers = ['lot', 'sku', 'product', 'unit_cost', 'availableQuantity', 'Unit']
    const mapping = autoMapHeaders(headers, 'inventory')
    expect(mapping.unit).toBe('Unit')
    expect(mapping.unitCost).toBe('unit_cost')
    expect(mapping.availableQuantity).toBe('availableQuantity')

    const onlyCost = autoMapHeaders(['lot', 'Unit Cost (R$)'], 'inventory')
    expect(onlyCost.unit).toBe('')
    expect(onlyCost.unitCost).toBe('Unit Cost (R$)')
  })

  it('keeps an optional unit cost and ignores an invalid one with a warning', () => {
    const headers = ['lot', 'sku', 'product', 'productType', 'location', 'dateType', 'date', 'manufacturingDate', 'availableQuantity', 'reservedQuantity', 'unit', 'unitCost']
    const mapping = Object.fromEntries(headers.map((header) => [header, header]))
    const base = { sku: 'S', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'expiry', date: '2026-10-10', manufacturingDate: '2026-06-10', availableQuantity: '4', reservedQuantity: '1', unit: 'boxes' }
    const result = validateInventoryUpload([
      { ...base, lot: 'COST-1', unitCost: '42.5' },
      { ...base, lot: 'COST-2', unitCost: '' },
      { ...base, lot: 'COST-3', unitCost: 'n/a' },
    ], mapping)
    expect(result.validRows.map((row) => row.unitCost)).toEqual([42.5, null, null])
    expect(result.warningRows.map((row) => row.message)).toEqual(['Unit cost is not a non-negative number and was ignored.'])
  })

  it('normalizes ISO and DD/MM/YYYY dates and states the slash-date assumption', () => {
    expect(parseFlexibleDate('2026-10-05')).toEqual({ iso: '2026-10-05', assumption: null })
    expect(parseFlexibleDate('05/10/2026')).toEqual({ iso: '2026-10-05', assumption: 'Interpreted 05/10/2026 as DD/MM/YYYY.' })
    expect(parseFlexibleDate('31/02/2026').iso).toBeNull()
  })

  it('parses CSV and XLSX files locally', async () => {
    const csvFile = {
      name: 'batches.csv',
      size: 19,
      text: async () => 'lot,sku\nDEMO-1,SKU-1',
    } as File
    expect(await parseUploadFile(csvFile)).toMatchObject({ fileName: 'batches.csv', headers: ['lot', 'sku'], rows: [{ lot: 'DEMO-1', sku: 'SKU-1' }] })

    const workbook = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet([['lote', 'saldo'], ['DEMO-2', 12]])
    XLSX.utils.book_append_sheet(workbook, sheet, 'Inventory')
    const array = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
    const xlsxFile = { name: 'batches.xlsx', size: array.byteLength, arrayBuffer: async () => array } as File
    expect(await parseUploadFile(xlsxFile)).toMatchObject({ fileName: 'batches.xlsx', headers: ['lote', 'saldo'], rows: [{ lote: 'DEMO-2', saldo: 12 }] })
  })

  it('rejects duplicate lots, negative quantities and missing required dates, while warning on date-type mismatch', () => {
    const headers = ['lot', 'sku', 'product', 'productType', 'location', 'dateType', 'date', 'manufacturingDate', 'availableQuantity', 'reservedQuantity', 'totalQuantity', 'unit']
    const mapping = Object.fromEntries(headers.map((header) => [header, header]))
    const rows = [
      { lot: 'DUP-1', sku: 'SKU-A', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'expiry', date: '2026-10-10', manufacturingDate: '2026-06-10', availableQuantity: '4', reservedQuantity: '1', unit: 'boxes' },
      { lot: 'DUP-1', sku: 'SKU-A', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'expiry', date: '2026-10-10', manufacturingDate: '2026-06-10', availableQuantity: '4', reservedQuantity: '1', unit: 'boxes' },
      { lot: 'BAD-2', sku: 'SKU-B', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'quality-review', date: '', manufacturingDate: '', availableQuantity: '-2', reservedQuantity: '0', totalQuantity: '0', unit: 'boxes' },
      { lot: 'BAD-3', sku: 'SKU-C', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'expiry', date: '2026-99-32', manufacturingDate: '2026-06-10', availableQuantity: 'not-a-number', reservedQuantity: '5', totalQuantity: '2', unit: 'boxes' },
      { lot: 'BAD-4', sku: '', product: 'Fictional coffee', productType: 'packaged', location: 'Depot', dateType: 'expiry', date: '2026-10-10', manufacturingDate: '2026-06-10', availableQuantity: '1', reservedQuantity: '0', totalQuantity: '1', unit: 'boxes' },
    ]
    const result = validateInventoryUpload(rows, mapping)
    expect(result.validRows).toHaveLength(0)
    expect(result.rejectedRows.some((row) => row.message.includes('Duplicate lot'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('negative'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('Manufacturing date'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('unparseable'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('non-numeric'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('greater than total'))).toBe(true)
    expect(result.rejectedRows.some((row) => row.message.includes('required SKU'))).toBe(true)
    expect(result.warningRows.some((row) => row.message.includes('expected expiry'))).toBe(true)
    expect(rejectedRowsCsv(result.rejectedRows)).toContain('rowNumber,error,lot')
    expect(uploadTemplates.orders.rows.length).toBeGreaterThanOrEqual(2)
  })
})