import type {
  CostRoute,
  CustomerRecord,
  DashboardIssue,
  InventoryBatch,
  InventoryProductType,
  IssueType,
  PilotMeasures,
  Severity,
  Thresholds,
} from './model'
import { costPerBag } from './costs'
import { formatNumber, percent, plural } from './format'
import {
  atRiskBatches,
  atRiskGroups,
  batchDaysRemaining,
  daysBetween,
  recommendedBatchGaps,
  requiredBatchGaps,
  severityOrder,
  type AtRiskGroup,
} from './rules'

/* ---------- filters ---------- */

export function daysLeftText(days: number | null) {
  if (days === null) return 'date unavailable'
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} past`
  return `${days} ${days === 1 ? 'day' : 'days'} left`
}

export function dateLabel(batch: InventoryBatch) {
  return batch.dateType === 'expiry' ? 'Expiry' : 'Quality review'
}

export type DateWindow = 'all' | 30 | 60 | 90
export type BucketKey = 'past' | '0-30' | '31-60' | '61-90' | '90+' | 'none'

export const TYPE_LABEL: Record<InventoryProductType, string> = { packaged: 'Packaged', green: 'Green coffee' }

export const BUCKET_LABEL: Record<BucketKey, string> = {
  past: 'Past date',
  '0-30': '0–30 days',
  '31-60': '31–60 days',
  '61-90': '61–90 days',
  '90+': 'Over 90 days',
  none: 'No date',
}

export interface DashboardFilters {
  location: string | null
  productType: InventoryProductType | null
  window: DateWindow
  chartBucket: BucketKey | null
  chartLocation: string | null
  chartProduct: string | null
  chartType: InventoryProductType | null
}

export const EMPTY_FILTERS: DashboardFilters = {
  location: null,
  productType: null,
  window: 'all',
  chartBucket: null,
  chartLocation: null,
  chartProduct: null,
  chartType: null,
}

/** A chart ignores its own dimension so the clicked chart still shows every category. */
export type FilterIgnore = 'chartBucket' | 'chartLocation' | 'chartProduct'

export function bucketOf(days: number | null): BucketKey {
  if (days === null) return 'none'
  if (days < 0) return 'past'
  if (days <= 30) return '0-30'
  if (days <= 60) return '31-60'
  if (days <= 90) return '61-90'
  return '90+'
}

export function filterBatches(
  batches: InventoryBatch[],
  filters: DashboardFilters,
  referenceDate: string,
  ignore: FilterIgnore[] = [],
) {
  return batches.filter((batch) => {
    const days = batchDaysRemaining(batch, referenceDate)
    if (filters.location && batch.location !== filters.location) return false
    if (filters.productType && batch.productType !== filters.productType) return false
    if (filters.window !== 'all' && (days === null || days > filters.window)) return false
    if (!ignore.includes('chartBucket') && filters.chartBucket && bucketOf(days) !== filters.chartBucket) return false
    if (!ignore.includes('chartLocation') && filters.chartLocation && batch.location !== filters.chartLocation) return false
    if (!ignore.includes('chartProduct') && filters.chartProduct && batch.product !== filters.chartProduct) return false
    if (filters.chartType && batch.productType !== filters.chartType) return false
    return true
  })
}

export function hasActiveFilters(filters: DashboardFilters) {
  return (Object.keys(EMPTY_FILTERS) as Array<keyof DashboardFilters>).some((key) => filters[key] !== EMPTY_FILTERS[key])
}

export function filterChips(filters: DashboardFilters) {
  const chips: Array<{ id: keyof DashboardFilters; label: string }> = []
  if (filters.location) chips.push({ id: 'location', label: `Location: ${filters.location}` })
  if (filters.productType) chips.push({ id: 'productType', label: `Product type: ${TYPE_LABEL[filters.productType]}` })
  if (filters.window !== 'all') chips.push({ id: 'window', label: `Date window: ${filters.window} days` })
  if (filters.chartBucket) chips.push({ id: 'chartBucket', label: `Days remaining: ${BUCKET_LABEL[filters.chartBucket]}` })
  if (filters.chartLocation) chips.push({ id: 'chartLocation', label: `Chart location: ${filters.chartLocation}` })
  if (filters.chartProduct) chips.push({ id: 'chartProduct', label: `Product: ${filters.chartProduct}` })
  if (filters.chartType) chips.push({ id: 'chartType', label: `Series: ${TYPE_LABEL[filters.chartType]}` })
  return chips
}

/** Unit label per product type, taken from the loaded data (never assumed). */
export function typeUnits(batches: InventoryBatch[]): Record<InventoryProductType, string> {
  const result: Record<InventoryProductType, string> = { packaged: 'units', green: 'units' }
  for (const type of ['packaged', 'green'] as const) {
    const units = [...new Set(batches.filter((batch) => batch.productType === type).map((batch) => batch.unit.trim()).filter(Boolean))]
    if (units.length) result[type] = units.join(' / ')
  }
  return result
}

/* ---------- KPIs ---------- */

export interface InventoryKpis {
  atRisk: { total: number; groups: AtRiskGroup[]; valueAtRisk: number | null }
  urgent: { count: number; lots: string[]; allPackaged: boolean }
  blocked: { count: number; lots: string[]; quantities: Array<{ unit: string; quantity: number }>; missing: string[] }
  completeness: { percent: number | null; complete: number; total: number; gapKinds: string[] }
  reserved: Array<{ unit: string; available: number; reserved: number; share: number | null }>
}

function gapKind(gap: string) {
  if (/date/i.test(gap)) return 'missing dates'
  if (gap === 'Quality grade') return 'missing quality grade'
  if (gap === 'Cupping approval') return 'cupping approval pending'
  if (gap === 'Detailed inventory location') return 'missing location detail'
  return `missing ${gap.toLowerCase()}`
}

const GAP_PRIORITY = ['missing dates', 'missing quality grade', 'missing location detail']
function gapRank(kind: string) {
  const index = GAP_PRIORITY.indexOf(kind)
  return index === -1 ? GAP_PRIORITY.length : index
}

export function inventoryKpis(batches: InventoryBatch[], referenceDate: string, thresholds: Thresholds): InventoryKpis {
  const groups = atRiskGroups(batches, referenceDate, thresholds)
  const atRiskWithCost = atRiskBatches(batches, referenceDate, thresholds)
  const hasCost = batches.some((batch) => typeof batch.unitCost === 'number')
  const valueAtRisk = hasCost
    ? atRiskWithCost.reduce((sum, batch) => sum + batch.availableQuantity * (batch.unitCost ?? 0), 0)
    : null

  const evaluated = batches.map((batch) => ({
    batch,
    days: batchDaysRemaining(batch, referenceDate),
    blocked: requiredBatchGaps(batch).length > 0,
  }))
  const urgent = evaluated
    .filter(({ blocked, days }) => !blocked && days !== null && days <= thresholds.urgentDays)
    .sort((left, right) => (left.days ?? 0) - (right.days ?? 0))
  const blocked = evaluated.filter((item) => item.blocked).map((item) => item.batch)

  const blockedQuantities = new Map<string, number>()
  for (const batch of blocked) blockedQuantities.set(batch.unit, (blockedQuantities.get(batch.unit) ?? 0) + batch.availableQuantity)

  const gapBatches = batches.filter((batch) => requiredBatchGaps(batch).length || recommendedBatchGaps(batch).length)
  const gapKinds = [...new Set(gapBatches.flatMap((batch) => [...requiredBatchGaps(batch), ...recommendedBatchGaps(batch)].map(gapKind)))]
    .sort((left, right) => gapRank(left) - gapRank(right))
    .slice(0, 3)
  const complete = batches.length - gapBatches.length

  const byUnit = new Map<string, { available: number; reserved: number }>()
  for (const batch of batches) {
    const entry = byUnit.get(batch.unit) ?? { available: 0, reserved: 0 }
    entry.available += batch.availableQuantity
    entry.reserved += batch.reservedQuantity
    byUnit.set(batch.unit, entry)
  }

  return {
    atRisk: { total: groups.reduce((sum, group) => sum + group.quantity, 0), groups, valueAtRisk },
    urgent: {
      count: urgent.length,
      lots: urgent.map((item) => item.batch.lot),
      allPackaged: urgent.every((item) => item.batch.productType === 'packaged'),
    },
    blocked: {
      count: blocked.length,
      lots: blocked.map((batch) => batch.lot),
      quantities: [...blockedQuantities.entries()].map(([unit, quantity]) => ({ unit, quantity })),
      missing: [...new Set(blocked.flatMap((batch) => requiredBatchGaps(batch)))],
    },
    completeness: { percent: percent(complete, batches.length), complete, total: batches.length, gapKinds },
    reserved: [...byUnit.entries()].map(([unit, entry]) => ({
      unit,
      ...entry,
      share: percent(entry.reserved, entry.available + entry.reserved),
    })),
  }
}

export function missingSummary(missing: string[]) {
  if (!missing.length) return ''
  const dates = missing.filter((gap) => /date/i.test(gap)).map((gap) => gap.replace(/ date$/i, '').toLowerCase())
  const others = missing.filter((gap) => !/date/i.test(gap)).map((gap) => gap.toLowerCase())
  const ordered = ['manufacturing', 'expiry', 'quality-review'].filter((name) => dates.includes(name))
  const parts = []
  if (ordered.length) parts.push(`${ordered.join(' and ')} ${ordered.length === 1 ? 'date' : 'dates'}`)
  parts.push(...others)
  return parts.join(', ')
}

export function headlineSentence(kpis: InventoryKpis, thresholds: Thresholds) {
  const parts: string[] = []
  if (kpis.urgent.count > 0) {
    const verb = kpis.urgent.allPackaged
      ? (kpis.urgent.count === 1 ? 'expires' : 'expire')
      : (kpis.urgent.count === 1 ? 'reaches its expiry or quality-review date' : 'reach their expiry or quality-review dates')
    parts.push(`${plural(kpis.urgent.count, 'batch', 'batches')} ${verb} within ${thresholds.urgentDays} days`)
  }
  if (kpis.blocked.count > 0) {
    const onlyDates = kpis.blocked.missing.every((gap) => /date/i.test(gap))
    parts.push(
      `${plural(kpis.blocked.count, 'record')} ${kpis.blocked.count === 1 ? 'is' : 'are'} blocked by missing ${onlyDates ? 'dates' : 'required data'}`,
    )
  }
  if (!parts.length) return 'No batches are urgent and no records are blocked in this view.'
  return `${parts.join(' and ')}.`.replace(/^./, (character) => character.toUpperCase())
}

/* ---------- chart series ---------- */

export interface BucketRow {
  key: BucketKey
  label: string
  packaged: number
  green: number
  packagedLots: string[]
  greenLots: string[]
}

export function expiryBuckets(batches: InventoryBatch[], referenceDate: string): BucketRow[] {
  const order: BucketKey[] = ['0-30', '31-60', '61-90', '90+', 'none']
  const days = new Map(batches.map((batch) => [batch.lot, batchDaysRemaining(batch, referenceDate)]))
  if (batches.some((batch) => bucketOf(days.get(batch.lot) ?? null) === 'past')) order.unshift('past')
  const rows = new Map<BucketKey, BucketRow>(
    order.map((key) => [key, { key, label: BUCKET_LABEL[key], packaged: 0, green: 0, packagedLots: [], greenLots: [] }]),
  )
  for (const batch of batches) {
    if (batch.availableQuantity <= 0) continue
    const row = rows.get(bucketOf(days.get(batch.lot) ?? null))
    if (!row) continue
    row[batch.productType] += batch.availableQuantity
    row[batch.productType === 'packaged' ? 'packagedLots' : 'greenLots'].push(batch.lot)
  }
  return order.map((key) => rows.get(key)!)
}

export interface LocationRow {
  key: string
  label: string
  packaged: number
  green: number
  packagedReserved: number
  greenReserved: number
  packagedLots: string[]
  greenLots: string[]
}

export function locationSeries(batches: InventoryBatch[]): LocationRow[] {
  const rows = new Map<string, LocationRow>()
  for (const batch of batches) {
    const row = rows.get(batch.location) ?? {
      key: batch.location, label: batch.location, packaged: 0, green: 0,
      packagedReserved: 0, greenReserved: 0, packagedLots: [], greenLots: [],
    }
    row[batch.productType] += batch.availableQuantity
    if (batch.productType === 'packaged') {
      row.packagedReserved += batch.reservedQuantity
      if (batch.availableQuantity + batch.reservedQuantity > 0) row.packagedLots.push(batch.lot)
    } else {
      row.greenReserved += batch.reservedQuantity
      if (batch.availableQuantity + batch.reservedQuantity > 0) row.greenLots.push(batch.lot)
    }
    rows.set(batch.location, row)
  }
  return [...rows.values()].sort((left, right) => right.packaged + right.green - (left.packaged + left.green))
}

export interface ProductRow {
  key: string
  label: string
  productType: InventoryProductType
  unit: string
  available: number
  reserved: number
  lots: string[]
  earliest: string | null
}

export function productSeries(batches: InventoryBatch[]): ProductRow[] {
  const rows = new Map<string, ProductRow>()
  for (const batch of batches) {
    const row = rows.get(batch.product) ?? {
      key: batch.product, label: batch.product, productType: batch.productType, unit: batch.unit,
      available: 0, reserved: 0, lots: [], earliest: null,
    }
    row.available += batch.availableQuantity
    row.reserved += batch.reservedQuantity
    row.lots.push(batch.lot)
    if (batch.date && (!row.earliest || batch.date < row.earliest)) row.earliest = batch.date
    rows.set(batch.product, row)
  }
  return [...rows.values()].sort((left, right) => {
    if (left.productType !== right.productType) return left.productType === 'packaged' ? -1 : 1
    return (left.earliest ?? '9999').localeCompare(right.earliest ?? '9999')
  })
}

/* ---------- issues ---------- */

const ISSUE_PRIORITY: IssueType[] = ['blocked-data', 'date-past', 'fully-reserved', 'urgent-date', 'quality-pending', 'risk-window', 'data-gap']

export function representativeIssue(issues: DashboardIssue[]) {
  return [...issues].sort((left, right) =>
    severityOrder[left.severity] - severityOrder[right.severity] ||
    ISSUE_PRIORITY.indexOf(left.type) - ISSUE_PRIORITY.indexOf(right.type),
  )[0]
}

export const EXCEPTION_TYPES: IssueType[] = ['blocked-data', 'date-past', 'fully-reserved', 'urgent-date', 'quality-pending']

/** One row per batch (its most important finding), ordered by severity, then days remaining. */
export function topIssues(
  issues: DashboardIssue[],
  visibleLots: Set<string> | null,
  limit = 5,
  include: IssueType[] = ISSUE_PRIORITY,
) {
  const byLot = new Map<string, DashboardIssue[]>()
  for (const issue of issues) {
    if (issue.recordKind !== 'inventory' || !include.includes(issue.type)) continue
    if (visibleLots && !visibleLots.has(issue.recordId)) continue
    byLot.set(issue.recordId, [...(byLot.get(issue.recordId) ?? []), issue])
  }
  return [...byLot.values()]
    .map((group) => representativeIssue(group))
    .sort((left, right) => {
      const severity = severityOrder[left.severity] - severityOrder[right.severity]
      if (severity) return severity
      const leftBlocked = left.type === 'blocked-data' ? 0 : 1
      const rightBlocked = right.type === 'blocked-data' ? 0 : 1
      if (leftBlocked !== rightBlocked) return leftBlocked - rightBlocked
      return (left.daysRemaining ?? Number.MAX_SAFE_INTEGER) - (right.daysRemaining ?? Number.MAX_SAFE_INTEGER)
    })
    .slice(0, limit)
}

export interface BatchStatus {
  label: string
  tone: Severity | 'OK'
}

export function batchStatus(batchIssues: DashboardIssue[]): BatchStatus {
  const issue = batchIssues.length ? representativeIssue(batchIssues.filter((item) => item.type !== 'fefo-ineligible')) : undefined
  if (!issue) return { label: 'OK', tone: 'OK' }
  if (issue.type === 'blocked-data') return { label: 'Blocked', tone: 'Urgent' }
  if (issue.severity === 'Urgent') return { label: 'Urgent', tone: 'Urgent' }
  if (issue.severity === 'Review') return { label: 'Review', tone: 'Review' }
  return { label: 'Within window', tone: 'Info' }
}

/* ---------- buyers, routes, pilot ---------- */

export interface BuyerRow {
  name: string
  segment: string
  fit: string
  volume: string
  statusText: string
  tone: 'urgent' | 'review' | 'safe'
  overdueDays: number
}

export function buyerPipeline(customers: CustomerRecord[], referenceDate: string) {
  const rows: BuyerRow[] = customers.map((customer) => {
    const overdueDays = Math.max(0, daysBetween(customer.nextContactDate, referenceDate) ?? 0)
    return {
      name: customer.name,
      segment: customer.segment,
      fit: customer.fit,
      volume: `${formatNumber(customer.expectedVolume)} ${customer.expectedVolumeUnit} / ${customer.expectedVolumePeriod}`,
      statusText: overdueDays > 0 ? `${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} overdue` : 'On schedule',
      tone: overdueDays >= 3 ? 'urgent' : overdueDays > 0 ? 'review' : 'safe',
      overdueDays,
    }
  })
  const demand = new Map<string, number>()
  for (const customer of customers) {
    const key = `${customer.expectedVolumeUnit} per ${customer.expectedVolumePeriod}`
    demand.set(key, (demand.get(key) ?? 0) + customer.expectedVolume)
  }
  return {
    rows,
    demand: [...demand.entries()].map(([key, total]) => `${formatNumber(total)} ${key}`),
  }
}

export interface RouteRow {
  route: string
  path: string
  mode: string
  costPerBag: number | null
  transitDays: number
  handlingSteps: number
}

export function routeComparison(routes: CostRoute[]) {
  const rows: RouteRow[] = routes.map((route) => ({
    route: route.route,
    path: `${route.from} → ${route.to}`,
    mode: route.mode,
    costPerBag: costPerBag(route.freight, route.bags),
    transitDays: route.transitDays,
    handlingSteps: route.handlingSteps,
  }))
  const priced = rows.filter((row): row is RouteRow & { costPerBag: number } => row.costPerBag !== null)
  const cheapest = priced.length > 1 ? priced.reduce((best, row) => (row.costPerBag < best.costPerBag ? row : best)) : null
  const others = cheapest ? rows.filter((row) => row !== cheapest) : []
  const tradeOff = cheapest && others.every((row) => cheapest.handlingSteps > row.handlingSteps && cheapest.transitDays > row.transitDays)
  const note = tradeOff
    ? `${cheapest.route} has the lower cost per bag, with more handling steps and longer transit.`
    : 'Cost per bag, handling steps and transit days differ across routes; no route is ranked.'
  return { rows, note }
}

export function pilotSummary(measures: PilotMeasures) {
  const hoursSaved = measures.reportingHoursBefore - measures.reportingHoursCurrent
  return { hoursSaved, percentSaved: percent(hoursSaved, measures.reportingHoursBefore) }
}
