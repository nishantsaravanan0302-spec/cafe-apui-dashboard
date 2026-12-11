import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as XLSX from 'xlsx'

const root = process.cwd()
const stockPath = resolve(root, 'Relatório de Estoque (1).xlsx')
const productSalesPath = resolve(root, 'Relatório de Venda por Produto_Janeiro24 até Outubro26 (1).xlsx')
const outputPath = resolve(root, 'src/real-data.json')

function rowsFrom(path) {
  const workbook = XLSX.read(readFileSync(path), { cellDates: false })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  if (!sheet) throw new Error(`No worksheet found in ${path}`)
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true })
}

function isTotalRow(row) {
  return /^total(?:\s|$)/i.test(String(row[0] ?? '').trim())
}

const monthNumber = new Map([
  ['janeiro', '01'], ['fevereiro', '02'], ['março', '03'], ['abril', '04'],
  ['maio', '05'], ['junho', '06'], ['julho', '07'], ['agosto', '08'],
  ['setembro', '09'], ['outubro', '10'], ['novembro', '11'], ['dezembro', '12'],
])

const salesRows = rowsFrom(productSalesPath)
const reportMonthColumns = []
let year = null
for (let column = 2; column <= 30; column++) {
  if (salesRows[7]?.[column]) year = Number(salesRows[7][column])
  const month = monthNumber.get(String(salesRows[8]?.[column] ?? '').trim().toLowerCase())
  if (year && month) reportMonthColumns.push({ column, period: `${year}-${month}` })
}

const reportedSales = reportMonthColumns.map(({ column, period }) => {
  let merchandiseValue = 0
  let sourceQuantity = 0
  let negativeMerchandiseRows = 0
  let negativeQuantityRows = 0
  for (const row of salesRows.slice(9)) {
    if (!String(row[0] ?? '').trim() || isTotalRow(row)) continue
    const merchandise = Number(row[column]) || 0
    const quantity = Number(row[column + 60]) || 0
    merchandiseValue += merchandise
    sourceQuantity += quantity
    if (merchandise < 0) negativeMerchandiseRows++
    if (quantity < 0) negativeQuantityRows++
  }
  return { period, merchandiseValue, sourceQuantity, negativeMerchandiseRows, negativeQuantityRows }
})

const stockRows = rowsFrom(stockPath)
const stockHeaders = stockRows[8] ?? []
const locations = stockHeaders.slice(3).map((value) => String(value).trim()).filter(Boolean)
const stockCodes = new Set(stockRows.slice(9).map((row) => String(row[2] ?? '').trim()).filter(Boolean))
const commercialNamesByCode = new Map()
for (const row of salesRows.slice(9)) {
  if (isTotalRow(row)) continue
  const match = String(row[0] ?? '').trim().match(/^([A-Za-z0-9]+)\s*-\s*(.+)$/)
  if (match && stockCodes.has(match[1])) commercialNamesByCode.set(match[1], match[2].trim())
}
const stockProducts = []
let family = ''
let negativeStockCells = 0
for (const row of stockRows.slice(9)) {
  const sku = String(row[2] ?? '').trim()
  const description = String(row[1] ?? '').trim()
  const rowFamily = String(row[0] ?? '').trim()
  if (isTotalRow(row)) break
  if (rowFamily) family = rowFamily
  if (!sku || !description) continue
  const isRawCoffee = /mat[eé]ria prima.*caf[eé] verde/i.test(family)
  const containsLotOrSupplierDetails = /\||\blote\b/i.test(description)
  const product = commercialNamesByCode.get(sku) ?? (isRawCoffee || containsLotOrSupplierDetails
    ? `${family.replace(/^mat[eé]ria prima\s*-\s*/i, '') || 'Coffee stock'} · ${sku}`
    : description)

  const locationQuantities = {}
  locations.forEach((location, index) => {
    const value = Number(row[index + 3])
    if (Number.isFinite(value) && value !== 0) {
      locationQuantities[location] = value
      if (value < 0) negativeStockCells++
    }
  })
  stockProducts.push({ sku, product, family: family || null, locationQuantities })
}

const data = {
  sourceLabel: 'Real data from Café Apuí workbooks',
  inventory: {
    sourceFile: 'Relatório de Estoque (1).xlsx',
    snapshotDate: null,
    unitOfMeasure: null,
    lotDates: null,
    reservedQuantities: null,
    locations,
    negativeQuantityCells: negativeStockCells,
    products: stockProducts,
  },
  sales: {
    sourceFile: 'Relatório de Venda por Produto_Janeiro24 até Outubro26 (1).xlsx',
    grain: 'monthly',
    amountField: 'Total de Mercadoria',
    statusFilter: ['Devolvido', 'Devolvido Parcialmente', 'Denegado', 'Autorizado', 'Rejeitado', 'Inutilizado'],
    includesReturnsAndOtherStatuses: true,
    monthly: reportedSales,
  },
}

writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`)
console.log(`Generated ${outputPath}: ${stockProducts.length} product rows, ${locations.length} stock locations, ${reportedSales.length} sales months.`)
