import Papa from 'papaparse'
import { read, utils } from 'xlsx'
import type {
  CostRoute,
  CustomerRecord,
  InventoryBatch,
  OrderScenario,
  UploadFieldDefinition,
  UploadValidationResult,
  UploadValidationRow,
  SalesRecord,
} from './model'
import { buildWeeks } from './rules'

export type UploadDatasetType = 'inventory' | 'customers' | 'orders' | 'routeCosts' | 'sales'
export type UploadedRows = InventoryBatch[] | CustomerRecord[] | OrderScenario[] | CostRoute[] | SalesRecord[]

export interface ParsedUpload {
  fileName: string
  headers: string[]
  rows: Array<Record<string, unknown>>
}

export function rejectedRowsCsv(rows: UploadValidationRow[]) {
  return Papa.unparse(rows.map((row) => ({ rowNumber: row.rowNumber, error: row.message, ...row.source })))
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export const uploadSchemas: Record<UploadDatasetType, UploadFieldDefinition[]> = {
  inventory: [
    { key: 'lot', label: 'Lot', required: true, description: 'Unique lot or batch identifier.', synonyms: ['lot', 'batch', 'lote', 'lote id', 'batch id'] },
    { key: 'sku', label: 'SKU', required: true, description: 'Product SKU used to match orders.', synonyms: ['sku', 'product code', 'codigo', 'código', 'item code'] },
    { key: 'product', label: 'Product', required: true, description: 'Product description.', synonyms: ['product', 'description', 'produto', 'descricao', 'descrição'] },
    { key: 'productType', label: 'Product type', required: true, description: 'packaged or green.', synonyms: ['product type', 'type', 'tipo', 'tipo produto'] },
    { key: 'location', label: 'Location', required: true, description: 'Warehouse, depot, or hub.', synonyms: ['location', 'warehouse', 'local', 'deposito', 'depósito', 'warehouse name'] },
    { key: 'detailedInventoryLocation', label: 'Detailed inventory location', required: false, description: 'Aisle, rack, bay, or bin.', synonyms: ['detailed location', 'bin', 'rack', 'aisle', 'localizacao detalhada', 'localização detalhada'] },
    { key: 'dateType', label: 'Date type', required: true, description: 'expiry for packaged coffee; quality-review for green coffee.', synonyms: ['date type', 'type of date', 'tipo de data', 'tipo data'] },
    { key: 'date', label: 'Expiry / quality-review date', required: true, description: 'YYYY-MM-DD or DD/MM/YYYY; interpreted as DD/MM/YYYY when slashes are used.', synonyms: ['date', 'expiry', 'expiry date', 'validade', 'data', 'quality review', 'quality review date', 'revisao qualidade', 'revisão qualidade'] },
    { key: 'manufacturingDate', label: 'Manufacturing date', required: false, description: 'Required for packaged coffee FEFO analysis.', synonyms: ['manufacturing date', 'production date', 'data fabricacao', 'data fabricação', 'fabricacao', 'fabricação'] },
    { key: 'availableQuantity', label: 'Available quantity', required: true, description: 'Unreserved quantity in the unit shown.', synonyms: ['available', 'available quantity', 'saldo', 'saldo disponivel', 'saldo disponível', 'available stock'] },
    { key: 'reservedQuantity', label: 'Reserved quantity', required: true, description: 'Quantity reserved for existing demand.', synonyms: ['reserved', 'reserved quantity', 'reservado', 'reservada', 'reservations'] },
    { key: 'totalQuantity', label: 'Total quantity (optional)', required: false, description: 'Optional on-hand total for reservation consistency checks.', synonyms: ['total', 'total quantity', 'on hand', 'on hand quantity', 'quantidade total'] },
    { key: 'unit', label: 'Unit', required: true, description: 'For example boxes, bags, or units; never inferred.', synonyms: ['unit', 'uom', 'unidade', 'un', 'measure'] },
    { key: 'unitCost', label: 'Unit cost (optional)', required: false, description: 'Optional cost per unit from the source file.', synonyms: ['unit cost', 'cost per unit', 'cost', 'custo unitario', 'custo unitário', 'custo'] },
    { key: 'cropYear', label: 'Crop year', required: false, description: 'Green coffee crop year.', synonyms: ['crop year', 'harvest year', 'safra', 'ano safra', 'ano da safra'] },
    { key: 'qualityGrade', label: 'Quality grade', required: false, description: 'Green coffee grade.', synonyms: ['quality grade', 'grade', 'quality', 'qualidade', 'classificacao', 'classificação'] },
    { key: 'cuppingApproved', label: 'Cupping approved', required: false, description: 'true/false or yes/no.', synonyms: ['cupping approved', 'cupping', 'approved', 'aprovacao cupping', 'aprovação cupping'] },
    { key: 'qualitySheet', label: 'Quality sheet', required: false, description: 'Whether a quality sheet is available.', synonyms: ['quality sheet', 'quality report', 'laudo', 'ficha de qualidade'] },
    { key: 'samplesAvailable', label: 'Samples available', required: false, description: 'Whether green coffee samples are available.', synonyms: ['samples available', 'samples', 'amostras', 'amostras disponiveis', 'amostras disponíveis'] },
  ],
  customers: [
    { key: 'name', label: 'Customer name', required: true, description: 'Fictional or anonymized customer name.', synonyms: ['customer', 'customer name', 'name', 'cliente', 'nome', 'nome cliente'] },
    { key: 'segment', label: 'Segment', required: true, description: 'Buyer segment.', synonyms: ['segment', 'customer type', 'segmento', 'tipo cliente'] },
    { key: 'region', label: 'Region', required: true, description: 'Customer region.', synonyms: ['region', 'state', 'region', 'regiao', 'região', 'estado'] },
    { key: 'fit', label: 'Product fit', required: true, description: 'Product or category of interest.', synonyms: ['fit', 'product fit', 'product interest', 'produto', 'interesse'] },
    { key: 'expectedVolume', label: 'Expected volume', required: true, description: 'Expected quantity, kept with its unit.', synonyms: ['expected volume', 'volume', 'volume esperado', 'quantidade esperada'] },
    { key: 'expectedVolumeUnit', label: 'Expected volume unit', required: true, description: 'For example boxes or bags.', synonyms: ['volume unit', 'unit', 'unidade volume', 'unidade'] },
    { key: 'expectedVolumePeriod', label: 'Expected volume period', required: true, description: 'For example month or quarter.', synonyms: ['period', 'frequency', 'periodo', 'período', 'frequencia', 'frequência'] },
    { key: 'owner', label: 'Owner / contact role', required: true, description: 'Role or fictional owner label.', synonyms: ['owner', 'salesperson', 'contact owner', 'responsavel', 'responsável', 'vendedor'] },
    { key: 'nextContactDate', label: 'Next contact date', required: true, description: 'YYYY-MM-DD or DD/MM/YYYY.', synonyms: ['next contact', 'next contact date', 'follow up date', 'proximo contato', 'próximo contato', 'data contato'] },
    { key: 'matchingLot', label: 'Matching lot', required: true, description: 'Inventory lot identifier.', synonyms: ['matching lot', 'lot', 'batch', 'lote'] },
    { key: 'caveat', label: 'Caveat', required: false, description: 'Neutral stock or quality context.', synonyms: ['caveat', 'notes', 'context', 'observacao', 'observação', 'nota'] },
  ],
  orders: [
    { key: 'orderId', label: 'Order ID', required: true, description: 'Order or scenario identifier.', synonyms: ['order', 'order id', 'sales order', 'pedido', 'numero pedido', 'número pedido'] },
    { key: 'customer', label: 'Customer', required: true, description: 'Customer or fictional buyer.', synonyms: ['customer', 'customer name', 'cliente'] },
    { key: 'sku', label: 'SKU', required: true, description: 'Requested SKU.', synonyms: ['sku', 'product code', 'codigo', 'código'] },
    { key: 'product', label: 'Product', required: true, description: 'Requested product description.', synonyms: ['product', 'description', 'produto'] },
    { key: 'quantity', label: 'Quantity', required: true, description: 'Requested quantity.', synonyms: ['quantity', 'qty', 'quantidade'] },
    { key: 'unit', label: 'Unit', required: true, description: 'Requested unit; not inferred.', synonyms: ['unit', 'uom', 'unidade'] },
    { key: 'deliveryDate', label: 'Delivery date', required: true, description: 'YYYY-MM-DD or DD/MM/YYYY.', synonyms: ['delivery date', 'delivery', 'data entrega', 'entrega'] },
    { key: 'destination', label: 'Destination', required: true, description: 'Delivery destination.', synonyms: ['destination', 'destino', 'delivery location'] },
    { key: 'minimumShelfLifeDays', label: 'Minimum shelf life days', required: true, description: 'Minimum days remaining on delivery.', synonyms: ['minimum shelf life', 'shelf life days', 'vida util minima', 'vida útil mínima', 'dias validade'] },
  ],
  routeCosts: [
    { key: 'route', label: 'Route', required: true, description: 'Route label.', synonyms: ['route', 'route name', 'rota'] },
    { key: 'from', label: 'From', required: true, description: 'Origin location.', synonyms: ['from', 'origin', 'origem', 'de'] },
    { key: 'to', label: 'To', required: true, description: 'Destination location.', synonyms: ['to', 'destination', 'destino', 'para'] },
    { key: 'mode', label: 'Mode', required: true, description: 'Transport mode.', synonyms: ['mode', 'transport', 'modal', 'transporte'] },
    { key: 'freight', label: 'Freight (R$)', required: true, description: 'Illustrative freight cost.', synonyms: ['freight', 'freight cost', 'custo frete', 'frete'] },
    { key: 'bags', label: 'Bags', required: true, description: 'Bag count for the quote.', synonyms: ['bags', 'bag count', 'sacas', 'sacos'] },
    { key: 'handlingSteps', label: 'Handling steps', required: true, description: 'Number of handling steps.', synonyms: ['handling', 'handling steps', 'manuseio', 'etapas manuseio'] },
    { key: 'transitDays', label: 'Transit days', required: true, description: 'Transit time in days.', synonyms: ['transit', 'transit days', 'prazo', 'dias transito', 'dias trânsito'] },
  ],
  sales: [
    { key: 'date', label: 'Date or week ending', required: true, description: 'Sale date or week ending, YYYY-MM-DD or DD/MM/YYYY.', synonyms: ['date', 'week ending', 'sales date', 'data', 'data venda', 'data vendas'] },
    { key: 'productType', label: 'Product type', required: false, description: 'Packaged or green; required when SKU is not supplied.', synonyms: ['product type', 'type', 'tipo', 'tipo produto'] },
    { key: 'sku', label: 'SKU', required: false, description: 'Inventory SKU, used when product type is not supplied.', synonyms: ['sku', 'product code', 'codigo', 'código'] },
    { key: 'units', label: 'Units sold', required: true, description: 'Non-negative quantity sold: boxes for packaged coffee, bags for green coffee.', synonyms: ['units', 'units sold', 'quantity', 'quantidade', 'venda', 'vendas'] },
    { key: 'netRevenue', label: 'Net revenue (R$)', required: false, description: 'Optional non-negative net revenue in Brazilian reais.', synonyms: ['net revenue', 'revenue', 'sales revenue', 'receita', 'faturamento', 'valor liquido', 'valor líquido'] },
  ],
}

export const uploadTemplates: Record<UploadDatasetType, { headers: string[]; rows: string[][] }> = {
  sales: {
    headers: ['date', 'productType', 'sku', 'units', 'netRevenue'],
    rows: [
      ['2026-09-15', 'packaged', '', '60', '14400'],
      ['2026-09-22', 'green', '', '32', '43200'],
      ['2026-09-29', 'packaged', '', '66', '15840'],
    ],
  },
  inventory: {
    headers: ['lot', 'sku', 'product', 'productType', 'location', 'detailedInventoryLocation', 'dateType', 'date', 'manufacturingDate', 'availableQuantity', 'reservedQuantity', 'totalQuantity', 'unit', 'unitCost', 'cropYear', 'qualityGrade', 'cuppingApproved', 'qualitySheet', 'samplesAvailable'],
    rows: [
      ['DEMO-PACK-01', 'SKU-ROAST-01', 'Roasted coffee 500g', 'packaged', 'São Paulo DC', 'Rack A1', 'expiry', '2026-10-15', '2026-06-15', '24', '4', '28', 'boxes', '', '', '', '', '', ''],
      ['DEMO-GREEN-01', 'SKU-GREEN-01', 'Green coffee Arabica', 'green', 'Apuí Warehouse', 'Bay 2', 'quality-review', '2026-11-20', '', '40', '0', '40', 'bags', '', '2026', 'Specialty', 'true', 'true', 'true'],
    ],
  },
  customers: {
    headers: ['name', 'segment', 'region', 'fit', 'expectedVolume', 'expectedVolumeUnit', 'expectedVolumePeriod', 'owner', 'nextContactDate', 'matchingLot', 'caveat'],
    rows: [
      ['Fictional Buyer One', 'Specialty retailer', 'São Paulo', 'Roasted coffee 500g', '20', 'boxes', 'month', 'Sales A', '2026-10-05', 'DEMO-PACK-01', 'Example only'],
      ['Fictional Buyer Two', 'Micro-roaster', 'Amazonas', 'Green coffee Arabica', '8', 'bags', 'quarter', 'Sales B', '2026-10-12', 'DEMO-GREEN-01', 'Example only'],
    ],
  },
  orders: {
    headers: ['orderId', 'customer', 'sku', 'product', 'quantity', 'unit', 'deliveryDate', 'destination', 'minimumShelfLifeDays'],
    rows: [
      ['DEMO-ORDER-01', 'Fictional Buyer One', 'SKU-ROAST-01', 'Roasted coffee 500g', '10', 'boxes', '2026-10-20', 'Campinas, SP', '30'],
      ['DEMO-ORDER-02', 'Fictional Buyer Two', 'SKU-GREEN-01', 'Green coffee Arabica', '8', 'bags', '2026-11-25', 'Apuí Warehouse', '0'],
    ],
  },
  routeCosts: {
    headers: ['route', 'from', 'to', 'mode', 'freight', 'bags', 'handlingSteps', 'transitDays'],
    rows: [
      ['Illustrative Route A', 'Apuí', 'São Paulo DC', 'Road', '4600', '250', '2', '4'],
      ['Illustrative Route B', 'Apuí', 'Campinas, SP', 'River + road', '3800', '250', '4', '9'],
    ],
  },
}

const MAX_FILE_BYTES = 5 * 1024 * 1024

function normalizedHeader(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Exact matches claim headers first; remaining headers match whole words, longest synonym first, so `unit_cost` never becomes `unit`. */
export function autoMapHeaders(headers: string[], dataset: UploadDatasetType) {
  const schema = uploadSchemas[dataset]
  const mapping: Record<string, string> = Object.fromEntries(schema.map((field) => [field.key, '']))
  const synonymsOf = (field: (typeof schema)[number]) => [field.key, field.label, ...field.synonyms].map(normalizedHeader).filter(Boolean)
  const claimed = new Set<string>()
  for (const field of schema) {
    const synonyms = synonymsOf(field)
    const exact = headers.find((header) => !claimed.has(header) && synonyms.includes(normalizedHeader(header)))
    if (exact) { mapping[field.key] = exact; claimed.add(exact) }
  }
  for (const header of headers) {
    if (claimed.has(header)) continue
    const padded = ` ${normalizedHeader(header)} `
    let best: { key: string; length: number } | null = null
    for (const field of schema) {
      if (mapping[field.key]) continue
      for (const synonym of synonymsOf(field)) {
        if (padded.includes(` ${synonym} `) && (!best || synonym.length > best.length)) best = { key: field.key, length: synonym.length }
      }
    }
    if (best) { mapping[best.key] = header; claimed.add(header) }
  }
  return mapping
}

export async function parseUploadFile(file: File): Promise<ParsedUpload> {
  if (file.size > MAX_FILE_BYTES) throw new Error('File exceeds the 5 MB limit.')
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (extension === 'csv') {
    const parsed = Papa.parse<Record<string, unknown>>(await file.text(), { header: true, skipEmptyLines: 'greedy', transformHeader: (header) => header.trim() })
    if (parsed.errors.length) throw new Error(`CSV parsing failed: ${parsed.errors[0].message}`)
    return { fileName: file.name, headers: parsed.meta.fields ?? [], rows: parsed.data }
  }
  if (extension === 'xlsx') {
    const workbook = read(await file.arrayBuffer(), { cellDates: true })
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
    if (!firstSheet) throw new Error('Workbook contains no worksheets.')
    const rows = utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', raw: true })
    if (!rows.length) throw new Error('Workbook contains no header row.')
    const headers = rows[0].map((cell) => String(cell ?? '').trim())
    const records = rows.slice(1).filter((row) => row.some((cell) => String(cell ?? '').trim())).map((row) =>
      Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ''])),
    )
    return { fileName: file.name, headers, rows: records }
  }
  throw new Error('Choose a .csv or .xlsx file.')
}

export function parseFlexibleDate(value: unknown): { iso: string | null; assumption: string | null } {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return { iso: value.toISOString().slice(0, 10), assumption: null }
  const text = String(value ?? '').trim()
  if (!text) return { iso: null, assumption: null }
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (isoMatch) {
    const iso = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`
    const date = new Date(`${iso}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? { iso, assumption: null } : { iso: null, assumption: null }
  }
  const dmy = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (!dmy) return { iso: null, assumption: null }
  const day = Number(dmy[1])
  const month = Number(dmy[2])
  const year = Number(dmy[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return { iso: null, assumption: null }
  return { iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, assumption: `Interpreted ${text} as DD/MM/YYYY.` }
}

function getValue(row: Record<string, unknown>, mapping: Record<string, string>, field: string) {
  return mapping[field] ? row[mapping[field]] : ''
}

function text(value: unknown) {
  return String(value ?? '').trim()
}

function number(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  let raw = text(value).replace(/\s/g, '')
  if (!raw) return null
  if (raw.includes(',') && raw.includes('.')) raw = raw.lastIndexOf(',') > raw.lastIndexOf('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(/,/g, '')
  else raw = raw.replace(',', '.')
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

function booleanValue(value: unknown): boolean | null {
  const normalized = text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (['true', '1', 'yes', 'y', 'sim', 's', 'approved', 'aprovado', 'aprovada'].includes(normalized)) return true
  if (['false', '0', 'no', 'n', 'nao', 'pending', 'pendente', ''].includes(normalized)) return false
  return null
}

function productType(value: unknown): 'packaged' | 'green' | null {
  const normalized = text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (['packaged', 'package', 'packaged coffee', 'embalado', 'embalada'].includes(normalized)) return 'packaged'
  if (['green', 'green coffee', 'cafe verde', 'coffee green'].includes(normalized)) return 'green'
  return null
}

function dateType(value: unknown): 'expiry' | 'quality-review' | null {
  const normalized = text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (['expiry', 'expiry date', 'validade', 'expiracao'].includes(normalized)) return 'expiry'
  if (['quality-review', 'quality review', 'quality review date', 'revisao de qualidade', 'revisao qualidade'].includes(normalized)) return 'quality-review'
  return null
}

export function validateInventoryUpload(
  rows: Array<Record<string, unknown>>,
  mapping: Record<string, string>,
): UploadValidationResult<InventoryBatch> {
  const rejectedRows: UploadValidationRow[] = []
  const warningRows: UploadValidationRow[] = []
  const validRows: InventoryBatch[] = []
  const dateAssumptions: string[] = []
  const lotCounts = new Map<string, number>()
  rows.forEach((row) => {
    const lot = text(getValue(row, mapping, 'lot'))
    if (lot) lotCounts.set(lot, (lotCounts.get(lot) ?? 0) + 1)
  })

  rows.forEach((row, index) => {
    const rowNumber = index + 2
    const errors: string[] = []
    const warnings: string[] = []
    const lot = text(getValue(row, mapping, 'lot'))
    const sku = text(getValue(row, mapping, 'sku'))
    const product = text(getValue(row, mapping, 'product'))
    const kind = productType(getValue(row, mapping, 'productType'))
    const location = text(getValue(row, mapping, 'location'))
    const rawDateType = dateType(getValue(row, mapping, 'dateType'))
    const parsedDate = parseFlexibleDate(getValue(row, mapping, 'date'))
    const parsedManufacturing = parseFlexibleDate(getValue(row, mapping, 'manufacturingDate'))
    const available = number(getValue(row, mapping, 'availableQuantity'))
    const reserved = number(getValue(row, mapping, 'reservedQuantity'))
    const total = number(getValue(row, mapping, 'totalQuantity'))
    const unit = text(getValue(row, mapping, 'unit'))
    const unitCostText = text(getValue(row, mapping, 'unitCost'))
    const unitCost = unitCostText ? number(getValue(row, mapping, 'unitCost')) : null

    if (!lot) errors.push('Missing required lot.')
    if (lot && (lotCounts.get(lot) ?? 0) > 1) errors.push(`Duplicate lot ${lot}.`)
    if (!sku) errors.push('Missing required SKU.')
    if (!product) errors.push('Missing required product description.')
    if (!kind) errors.push('Product type must be packaged or green.')
    if (!location) errors.push('Missing required location.')
    if (!rawDateType) errors.push('Date type must be expiry or quality-review.')
    if (!text(getValue(row, mapping, 'date'))) errors.push('Missing required date.')
    else if (!parsedDate.iso) errors.push('Date is unparseable; use YYYY-MM-DD or DD/MM/YYYY.')
    if (available === null) errors.push('Available quantity is missing or non-numeric.')
    if (reserved === null) errors.push('Reserved quantity is missing or non-numeric.')
    if (available !== null && available < 0) errors.push('Available quantity cannot be negative.')
    if (reserved !== null && reserved < 0) errors.push('Reserved quantity cannot be negative.')
    if (total !== null && reserved !== null && reserved > total) errors.push('Reserved quantity is greater than total on-hand quantity.')
    if (total !== null && reserved !== null && available !== null && available + reserved > total) warnings.push('Available plus reserved exceeds the supplied total quantity.')
    if (!unit) errors.push('Missing required unit; units are not inferred.')
    if (kind === 'packaged' && !text(getValue(row, mapping, 'manufacturingDate'))) errors.push('Manufacturing date is required for packaged coffee FEFO analysis.')
    else if (text(getValue(row, mapping, 'manufacturingDate')) && !parsedManufacturing.iso) errors.push('Manufacturing date is unparseable.')
    if (kind === 'green' && !text(getValue(row, mapping, 'cropYear'))) errors.push('Green coffee requires a crop year.')
    if (kind === 'packaged' && rawDateType === 'quality-review') warnings.push('Packaged row has a quality-review date type; expected expiry.')
    if (kind === 'green' && rawDateType === 'expiry') warnings.push('Green row has an expiry date type; expected quality-review.')
    if (kind === 'green' && booleanValue(getValue(row, mapping, 'cuppingApproved')) === null && text(getValue(row, mapping, 'cuppingApproved'))) warnings.push('Cupping approval value is not recognized.')

    if (unitCostText && (unitCost === null || unitCost < 0)) warnings.push('Unit cost is not a non-negative number and was ignored.')
    if (parsedDate.assumption) dateAssumptions.push(`Row ${rowNumber}: ${parsedDate.assumption}`)
    if (parsedManufacturing.assumption) dateAssumptions.push(`Row ${rowNumber} manufacturing date: ${parsedManufacturing.assumption}`)
    warnings.forEach((message) => warningRows.push({ rowNumber, severity: 'warning', message, source: row }))
    if (errors.length) {
      errors.forEach((message) => rejectedRows.push({ rowNumber, severity: 'error', message, source: row }))
      return
    }
    validRows.push({
      lot, sku, product, productType: kind!, location,
      detailedInventoryLocation: text(getValue(row, mapping, 'detailedInventoryLocation')) || null,
      dateType: rawDateType!, date: parsedDate.iso, manufacturingDate: parsedManufacturing.iso,
      unitCost: unitCost !== null && unitCost >= 0 ? unitCost : null,
      availableQuantity: available!, reservedQuantity: reserved!, unit,
      cropYear: number(getValue(row, mapping, 'cropYear')),
      qualityGrade: text(getValue(row, mapping, 'qualityGrade')) || null,
      cuppingApproved: booleanValue(getValue(row, mapping, 'cuppingApproved')),
      qualitySheet: booleanValue(getValue(row, mapping, 'qualitySheet')) ?? false,
      samplesAvailable: booleanValue(getValue(row, mapping, 'samplesAvailable')) ?? false,
      extraFields: row,
    })
  })
  return { validRows, warningRows, rejectedRows, dateAssumptions }
}

export function validateCustomerUpload(rows: Array<Record<string, unknown>>, mapping: Record<string, string>) {
  const rejectedRows: UploadValidationRow[] = []
  const warningRows: UploadValidationRow[] = []
  const validRows: CustomerRecord[] = []
  rows.forEach((row, index) => {
    const rowNumber = index + 2
    const required = ['name', 'segment', 'region', 'fit', 'expectedVolumeUnit', 'expectedVolumePeriod', 'owner', 'nextContactDate', 'matchingLot']
    const errors = required.filter((key) => !text(getValue(row, mapping, key))).map((key) => `Missing required ${uploadSchemas.customers.find((field) => field.key === key)?.label ?? key}.`)
    const volume = number(getValue(row, mapping, 'expectedVolume'))
    const contact = parseFlexibleDate(getValue(row, mapping, 'nextContactDate'))
    if (volume === null || volume < 0) errors.push('Expected volume must be a non-negative number.')
    if (!contact.iso) errors.push('Next-contact date is unparseable.')
    if (errors.length) {
      errors.forEach((message) => rejectedRows.push({ rowNumber, severity: 'error', message, source: row }))
      return
    }
    if (contact.assumption) warningRows.push({ rowNumber, severity: 'warning', message: contact.assumption, source: row })
    validRows.push({
      name: text(getValue(row, mapping, 'name')), segment: text(getValue(row, mapping, 'segment')),
      region: text(getValue(row, mapping, 'region')), fit: text(getValue(row, mapping, 'fit')),
      expectedVolume: volume!, expectedVolumeUnit: text(getValue(row, mapping, 'expectedVolumeUnit')),
      expectedVolumePeriod: text(getValue(row, mapping, 'expectedVolumePeriod')), owner: text(getValue(row, mapping, 'owner')),
      nextContactDate: contact.iso!, matchingLot: text(getValue(row, mapping, 'matchingLot')),
      caveat: text(getValue(row, mapping, 'caveat')),
    })
  })
  return { validRows, warningRows, rejectedRows, dateAssumptions: [] }
}

export function validateOrderUpload(rows: Array<Record<string, unknown>>, mapping: Record<string, string>) {
  const rejectedRows: UploadValidationRow[] = []
  const warningRows: UploadValidationRow[] = []
  const validRows: OrderScenario[] = []
  rows.forEach((row, index) => {
    const rowNumber = index + 2
    const required = ['orderId', 'customer', 'sku', 'product', 'unit', 'destination']
    const errors = required.filter((key) => !text(getValue(row, mapping, key))).map((key) => `Missing required ${uploadSchemas.orders.find((field) => field.key === key)?.label ?? key}.`)
    const quantity = number(getValue(row, mapping, 'quantity'))
    const shelf = number(getValue(row, mapping, 'minimumShelfLifeDays'))
    const delivery = parseFlexibleDate(getValue(row, mapping, 'deliveryDate'))
    if (quantity === null || quantity <= 0) errors.push('Order quantity must be greater than zero.')
    if (shelf === null || shelf < 0) errors.push('Minimum shelf life must be non-negative.')
    if (!delivery.iso) errors.push('Delivery date is unparseable.')
    if (errors.length) {
      errors.forEach((message) => rejectedRows.push({ rowNumber, severity: 'error', message, source: row }))
      return
    }
    if (delivery.assumption) warningRows.push({ rowNumber, severity: 'warning', message: delivery.assumption, source: row })
    validRows.push({
      orderId: text(getValue(row, mapping, 'orderId')), customer: text(getValue(row, mapping, 'customer')),
      sku: text(getValue(row, mapping, 'sku')), product: text(getValue(row, mapping, 'product')),
      quantity: quantity!, unit: text(getValue(row, mapping, 'unit')), deliveryDate: delivery.iso!,
      destination: text(getValue(row, mapping, 'destination')), minimumShelfLifeDays: shelf!,
    })
  })
  return { validRows, warningRows, rejectedRows, dateAssumptions: [] }
}

export function validateRouteCostUpload(rows: Array<Record<string, unknown>>, mapping: Record<string, string>) {
  const rejectedRows: UploadValidationRow[] = []
  const warningRows: UploadValidationRow[] = []
  const validRows: CostRoute[] = []
  rows.forEach((row, index) => {
    const rowNumber = index + 2
    const required = ['route', 'from', 'to', 'mode']
    const errors = required.filter((key) => !text(getValue(row, mapping, key))).map((key) => `Missing required ${uploadSchemas.routeCosts.find((field) => field.key === key)?.label ?? key}.`)
    const freight = number(getValue(row, mapping, 'freight'))
    const bags = number(getValue(row, mapping, 'bags'))
    const handling = number(getValue(row, mapping, 'handlingSteps'))
    const transit = number(getValue(row, mapping, 'transitDays'))
    if ([freight, bags, handling, transit].some((value) => value === null || value < 0)) errors.push('Route numeric values must be non-negative numbers.')
    if (errors.length) {
      errors.forEach((message) => rejectedRows.push({ rowNumber, severity: 'error', message, source: row }))
      return
    }
    validRows.push({ route: text(getValue(row, mapping, 'route')), from: text(getValue(row, mapping, 'from')), to: text(getValue(row, mapping, 'to')), mode: text(getValue(row, mapping, 'mode')), freight: freight!, bags: bags!, handlingSteps: handling!, transitDays: transit! })
  })
  return { validRows, warningRows, rejectedRows, dateAssumptions: [] }
}

export function validateSalesUpload(rows: Array<Record<string, unknown>>, mapping: Record<string, string>, inventory: InventoryBatch[], referenceDate: string): UploadValidationResult<SalesRecord> {
  const validRows: SalesRecord[] = []
  const warningRows: UploadValidationRow[] = []
  const rejectedRows: UploadValidationRow[] = []
  const dateAssumptions: string[] = []
  const weeks = buildWeeks(referenceDate, 12)
  rows.forEach((row, index) => {
    const rowNumber = index + 2
    const errors: string[] = []
    const date = parseFlexibleDate(getValue(row, mapping, 'date'))
    const rawType = text(getValue(row, mapping, 'productType'))
    const sku = text(getValue(row, mapping, 'sku'))
    const matches = inventory.filter((batch) => batch.sku.toLowerCase() === sku.toLowerCase())
    const types = [...new Set(matches.map((batch) => batch.productType))]
    const type = rawType ? productType(rawType) : types.length === 1 ? types[0] : null
    const units = number(getValue(row, mapping, 'units'))
    const rawRevenue = text(getValue(row, mapping, 'netRevenue'))
    const revenue = rawRevenue ? number(getValue(row, mapping, 'netRevenue')) : null
    if (!date.iso) errors.push('Date is unparseable; use YYYY-MM-DD or DD/MM/YYYY.')
    if (!type) errors.push(rawType ? 'Product type must be packaged or green.' : 'SKU not found in inventory or has ambiguous product types.')
    if (units === null || units < 0 || units > Number.MAX_SAFE_INTEGER) errors.push('Units must be a non-negative number within the supported range.')
    if (rawRevenue && (revenue === null || revenue < 0 || revenue > Number.MAX_SAFE_INTEGER)) errors.push('Net revenue must be a non-negative number within the supported range.')
    if (date.assumption) dateAssumptions.push(`Row ${rowNumber}: ${date.assumption}`)
    if (errors.length) {
      errors.forEach((message) => rejectedRows.push({ rowNumber, severity: 'error', message, source: row }))
      return
    }
    if (!weeks.length || date.iso! < weeks[0].start || date.iso! > weeks[weeks.length - 1].end) {
      warningRows.push({ rowNumber, severity: 'warning', message: 'Outside the 12-week window; row ignored.', source: row })
      return
    }
    validRows.push({ date: date.iso!, productType: type!, units: units!, netRevenue: revenue })
  })
  return { validRows, warningRows, rejectedRows, dateAssumptions }
}

export function validateRows(dataset: UploadDatasetType, rows: Array<Record<string, unknown>>, mapping: Record<string, string>, inventory: InventoryBatch[] = [], referenceDate = '') {
  if (dataset === 'inventory') return validateInventoryUpload(rows, mapping)
  if (dataset === 'customers') return validateCustomerUpload(rows, mapping)
  if (dataset === 'orders') return validateOrderUpload(rows, mapping)
  if (dataset === 'sales') return validateSalesUpload(rows, mapping, inventory, referenceDate)
  return validateRouteCostUpload(rows, mapping)
}