import type {
  DashboardIssue,
  DashboardMetrics,
  FefoCheck,
  FefoResult,
  InventoryBatch,
  OrderScenario,
  DashboardDataset,
  Severity,
  Thresholds,
  TransferAssumption,
} from './model'
import { formatDate } from './format'

export const severityOrder: Record<Severity, number> = { Urgent: 0, Review: 1, Info: 2 }

export function daysBetween(startDate: string, endDate: string): number | null {
  const start = parseIsoDate(startDate)
  const end = parseIsoDate(endDate)
  if (!start || !end) return null
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date
}

export function requiredBatchGaps(batch: InventoryBatch) {
  const gaps: string[] = []
  if (!batch.lot.trim()) gaps.push('Lot')
  if (!batch.sku.trim()) gaps.push('SKU')
  if (!batch.product.trim()) gaps.push('Product')
  if (!batch.location.trim()) gaps.push('Location')
  if (!Number.isFinite(batch.availableQuantity) || batch.availableQuantity < 0) gaps.push('Available quantity')
  if (!Number.isFinite(batch.reservedQuantity) || batch.reservedQuantity < 0) gaps.push('Reserved quantity')
  if (!batch.unit.trim()) gaps.push('Unit')

  if (batch.productType === 'packaged') {
    if (batch.dateType !== 'expiry' || !parseIsoDate(batch.date)) gaps.push('Expiry date')
    if (!parseIsoDate(batch.manufacturingDate)) gaps.push('Manufacturing date')
  } else {
    if (batch.dateType !== 'quality-review' || !parseIsoDate(batch.date)) gaps.push('Quality-review date')
    if (!batch.cropYear) gaps.push('Crop year')
  }
  return [...new Set(gaps)]
}

export function recommendedBatchGaps(batch: InventoryBatch) {
  const gaps: string[] = []
  if (!batch.detailedInventoryLocation) gaps.push('Detailed inventory location')
  if (batch.productType === 'green') {
    if (!batch.qualityGrade) gaps.push('Quality grade')
    if (!batch.cuppingApproved) gaps.push('Cupping approval')
    if (!batch.qualitySheet) gaps.push('Quality sheet')
    if (!batch.samplesAvailable) gaps.push('Samples availability')
  }
  return gaps
}

export function batchDaysRemaining(batch: InventoryBatch, referenceDate: string) {
  if (requiredBatchGaps(batch).some((gap) => gap === 'Expiry date' || gap === 'Quality-review date')) return null
  return batch.date ? daysBetween(referenceDate, batch.date) : null
}

function inventoryEvidence(batch: InventoryBatch, daysRemaining: number | null) {
  const dateLabel = batch.dateType === 'expiry' ? 'expiry' : 'quality-review'
  const date = batch.date && daysRemaining !== null ? `${dateLabel} ${formatDate(batch.date)}` : `${dateLabel} date missing`
  const remaining = daysRemaining === null ? '' : ` · ${daysRemaining} days remaining`
  return `${batch.lot} · ${batch.product} · ${batch.availableQuantity} ${batch.unit} available · ${batch.reservedQuantity} reserved · ${date}${remaining}`
}

function makeIssue(issue: Omit<DashboardIssue, 'id'>): DashboardIssue {
  return { ...issue, id: `${issue.type}:${issue.recordId}` }
}

function inventoryIssues(batch: InventoryBatch, referenceDate: string, thresholds: Thresholds): DashboardIssue[] {
  const issues: DashboardIssue[] = []
  const daysRemaining = batchDaysRemaining(batch, referenceDate)
  const requiredGaps = requiredBatchGaps(batch)
  const recommendedGaps = recommendedBatchGaps(batch)
  const evidence = inventoryEvidence(batch, daysRemaining)
  const dateLabel = batch.dateType === 'expiry' ? 'expiry' : 'quality-review'

  if (requiredGaps.length) {
    issues.push(makeIssue({
      type: 'blocked-data', severity: 'Urgent', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} is blocked from allocation analysis`, evidence: `${evidence} · missing: ${requiredGaps.join(', ')}`,
      whyItMatters: 'Required lot dates or identifiers are incomplete, so eligibility cannot be evaluated.', daysRemaining,
    }))
  }

  if (!requiredGaps.length && daysRemaining !== null && daysRemaining < 0) {
    issues.push(makeIssue({
      type: 'date-past', severity: 'Urgent', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} is past its ${dateLabel} date`, evidence,
      whyItMatters: 'The date used for packaged expiry or green-lot quality review is before the reference date.', daysRemaining,
    }))
  } else if (!requiredGaps.length && daysRemaining !== null && daysRemaining <= thresholds.urgentDays) {
    issues.push(makeIssue({
      type: 'urgent-date', severity: 'Urgent', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} reaches ${dateLabel} within ${thresholds.urgentDays} days`, evidence,
      whyItMatters: `This lot reaches its ${dateLabel} date in ${daysRemaining} days; the available quantity is ${batch.availableQuantity} ${batch.unit}.`, daysRemaining,
    }))
  } else if (!requiredGaps.length && daysRemaining !== null && daysRemaining <= thresholds.riskWindowDays) {
    issues.push(makeIssue({
      type: 'risk-window', severity: 'Info', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} is within the ${thresholds.riskWindowDays}-day ${dateLabel} window`, evidence,
      whyItMatters: `${batch.availableQuantity} ${batch.unit} are available before the lot reaches its ${dateLabel} date.`, daysRemaining,
    }))
  }

  if (batch.reservedQuantity > 0 && batch.availableQuantity === 0) {
    issues.push(makeIssue({
      type: 'fully-reserved', severity: daysRemaining !== null && daysRemaining <= thresholds.urgentDays ? 'Urgent' : 'Review',
      recordId: batch.lot, recordKind: 'inventory', headline: `${batch.lot} is fully reserved`, evidence,
      whyItMatters: `All recorded stock is reserved; ${batch.reservedQuantity} ${batch.unit} are not available for a new allocation.`, daysRemaining,
    }))
  }

  if (requiredGaps.length || recommendedGaps.length) {
    issues.push(makeIssue({
      type: 'data-gap', severity: 'Review', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} has ${requiredGaps.length + recommendedGaps.length} data gap${requiredGaps.length + recommendedGaps.length === 1 ? '' : 's'}`,
      evidence: `${evidence} · missing or pending: ${[...requiredGaps, ...recommendedGaps].join(', ')}`,
      whyItMatters: 'The missing fields reduce the completeness of lot, location, or quality analysis.', daysRemaining,
    }))
  }

  if (batch.productType === 'green' && (!batch.qualityGrade || batch.cuppingApproved !== true)) {
    const pending = [!batch.qualityGrade && 'quality grade', batch.cuppingApproved !== true && 'cupping approval'].filter(Boolean).join(' and ')
    issues.push(makeIssue({
      type: 'quality-pending', severity: 'Review', recordId: batch.lot, recordKind: 'inventory',
      headline: `${batch.lot} has pending green-coffee quality checks`, evidence: `${evidence} · pending ${pending}`,
      whyItMatters: 'Green coffee is assessed by quality-review date and cupping status, not packaged-product expiry.', daysRemaining,
    }))
  }
  return issues
}

/** Unblocked batches with available stock whose date falls inside the risk window. */
export function atRiskBatches(batches: InventoryBatch[], referenceDate: string, thresholds: Thresholds) {
  return batches.filter((batch) => {
    if (requiredBatchGaps(batch).length || batch.availableQuantity <= 0) return false
    const days = batchDaysRemaining(batch, referenceDate)
    return days !== null && days >= 0 && days <= thresholds.riskWindowDays
  })
}

export interface AtRiskGroup {
  productType: InventoryBatch['productType']
  unit: string
  quantity: number
  lots: string[]
}

/** At-risk stock grouped by product type and unit so boxes and bags are never merged. */
export function atRiskGroups(batches: InventoryBatch[], referenceDate: string, thresholds: Thresholds): AtRiskGroup[] {
  const groups = new Map<string, AtRiskGroup>()
  for (const batch of atRiskBatches(batches, referenceDate, thresholds)) {
    const key = `${batch.productType}|${batch.unit}`
    const group = groups.get(key) ?? { productType: batch.productType, unit: batch.unit, quantity: 0, lots: [] }
    group.quantity += batch.availableQuantity
    group.lots.push(batch.lot)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export function deriveDashboard(
  dataset: DashboardDataset,
  referenceDate: string,
  thresholds: Thresholds,
): DashboardMetrics {
  const days = dataset.inventory.map((batch) => ({
    batch,
    days: batchDaysRemaining(batch, referenceDate),
    blocked: requiredBatchGaps(batch).length > 0,
  }))
  const atRiskTotals = atRiskGroups(dataset.inventory, referenceDate, thresholds)
  const packagedAvailableAtRisk = atRiskTotals
    .filter((group) => group.productType === 'packaged')
    .reduce((sum, group) => sum + group.quantity, 0)
  const greenBagsAtRisk = atRiskTotals
    .filter((group) => group.productType === 'green')
    .reduce((sum, group) => sum + group.quantity, 0)
  const urgentBatches = days.filter(({ days: remaining, blocked }) =>
    !blocked && remaining !== null && remaining <= thresholds.urgentDays,
  ).length
  const blockedRecords = days.filter(({ blocked }) => blocked).length
  const dataGapRecords = dataset.inventory.filter((batch) =>
    requiredBatchGaps(batch).length > 0 || recommendedBatchGaps(batch).length > 0,
  ).length
  const overdueDays = (dataset.customers ?? [])
    .map((customer) => daysBetween(customer.nextContactDate, referenceDate))
    .filter((value): value is number => value !== null && value > 0)
  const onScheduleFollowUps = (dataset.customers ?? []).filter((customer) => {
    const delta = daysBetween(referenceDate, customer.nextContactDate)
    return delta !== null && delta >= 0
  }).length
  const scenarioIssues = (dataset.orders ?? []).flatMap((order) =>
    fefoIssues(evaluateFefo(dataset.inventory, order, referenceDate, dataset.transferAssumptions)),
  )
  const issues = [
    ...dataset.inventory.flatMap((batch) => inventoryIssues(batch, referenceDate, thresholds)),
    ...(dataset.customers ?? []).flatMap((customer) => {
      const overdue = daysBetween(customer.nextContactDate, referenceDate)
      if (overdue === null || overdue <= 0) return []
      return [makeIssue({
        type: 'overdue-follow-up', severity: overdue >= 3 ? 'Urgent' : 'Review',
        recordId: customer.name, recordKind: 'customer', headline: `${customer.name} follow-up is ${overdue} day${overdue === 1 ? '' : 's'} overdue`,
        evidence: `${customer.owner} · next contact ${customer.nextContactDate} · ${overdue} days overdue · ${customer.fit}`,
        whyItMatters: 'The recorded next-contact date is before the current reference date.', daysRemaining: -overdue,
      })]
    }),
    ...scenarioIssues,
  ].sort((left, right) => severityOrder[left.severity] - severityOrder[right.severity] || (left.daysRemaining ?? 99999) - (right.daysRemaining ?? 99999))

  return {
    inventory: { packagedAvailableAtRisk, greenBagsAtRisk, urgentBatches, blockedRecords, dataGapRecords },
    overdueFollowUps: overdueDays.length,
    oldestOverdueDays: overdueDays.length ? Math.max(...overdueDays) : 0,
    onScheduleFollowUps,
    qualifiedBuyers: dataset.customers?.length ?? 0,
    issues,
  }
}

export function expiryTimeline(dataset: DashboardDataset, referenceDate: string) {
  const buckets = [
    { key: '0–30 days', min: 0, max: 30, packaged: 0, green: 0 },
    { key: '31–60 days', min: 31, max: 60, packaged: 0, green: 0 },
    { key: '61–90 days', min: 61, max: 90, packaged: 0, green: 0 },
    { key: 'Over 90 days', min: 91, max: Infinity, packaged: 0, green: 0 },
  ]
  for (const batch of dataset.inventory) {
    if (requiredBatchGaps(batch).length) continue
    const days = batchDaysRemaining(batch, referenceDate)
    if (days === null || days < 0) continue
    const bucket = buckets.find((item) => days >= item.min && days <= item.max)
    if (!bucket) continue
    if (batch.productType === 'packaged') bucket.packaged += 1
    else bucket.green += 1
  }
  return buckets
}

export function evaluateFefo(
  inventory: InventoryBatch[],
  order: OrderScenario,
  referenceDate: string,
  transferAssumptions: TransferAssumption[],
): FefoResult[] {
  const deliveryLeadDays = daysBetween(referenceDate, order.deliveryDate)
  return inventory.map((batch) => {
    const missingRequired = requiredBatchGaps(batch)
    const skuMatch = batch.sku === order.sku
    const complete = missingRequired.length === 0 &&
      (batch.productType !== 'green' || (Boolean(batch.qualityGrade) && batch.cuppingApproved === true))
    const quantity = batch.availableQuantity >= order.quantity
    let shelfLifeDays: number | null = null
    let shelfLifeCheck: FefoCheck
    if (batch.productType === 'packaged' && batch.dateType === 'expiry' && batch.date) {
      shelfLifeDays = daysBetween(order.deliveryDate, batch.date)
      const shelfPass = shelfLifeDays !== null && shelfLifeDays >= order.minimumShelfLifeDays
      shelfLifeCheck = {
        key: 'shelf-life', label: 'Shelf life on delivery', passed: shelfPass,
        detail: shelfLifeDays === null ? 'Expiry date cannot be calculated.' : `${dayCount(shelfLifeDays, 'day')} on delivery${shelfPass ? `; minimum is ${order.minimumShelfLifeDays}` : `; below ${order.minimumShelfLifeDays}-day minimum`}.`,
      }
    } else if (batch.productType === 'green') {
      const reviewDays = batch.date ? daysBetween(order.deliveryDate, batch.date) : null
      const validReview = batch.dateType === 'quality-review' && reviewDays !== null && reviewDays >= 0
      const qualityPass = validReview && Boolean(batch.qualityGrade) && batch.cuppingApproved === true
      shelfLifeCheck = {
        key: 'shelf-life', label: 'Quality review on delivery', passed: qualityPass,
        detail: qualityPass ? `Quality review remains valid through ${batch.date}.` : 'Green coffee uses quality-review date and cupping approval, not packaged shelf life.',
      }
    } else {
      shelfLifeCheck = { key: 'shelf-life', label: 'Shelf life on delivery', passed: false, detail: 'Expiry date is missing or does not match the product type.' }
    }
    const transfer = transferAssumptions.find((assumption) =>
      assumption.from === batch.location && assumption.to.toLowerCase() === order.destination.toLowerCase(),
    )
    const transferPass = Boolean(transfer && deliveryLeadDays !== null && transfer.transitDays <= deliveryLeadDays)
    const transferCheck: FefoCheck = {
      key: 'transfer', label: 'Transfer time', passed: transferPass,
      detail: !transfer
        ? `No transfer-time assumption for ${batch.location} to ${order.destination}.`
        : transferPass
          ? `${transfer.transitDays}-day transfer fits within ${deliveryLeadDays} days to delivery.`
          : `${transfer.transitDays}-day transfer exceeds the ${deliveryLeadDays}-day delivery lead time.`,
    }
    const greenQualityMissing = batch.productType === 'green'
      ? [!batch.qualityGrade && 'quality grade', batch.cuppingApproved !== true && 'cupping approval'].filter(Boolean) as string[]
      : []
    const completeDetails = [...missingRequired, ...greenQualityMissing]
    const checks: FefoCheck[] = [
      { key: 'sku', label: 'SKU match', passed: skuMatch, detail: skuMatch ? `Matches ${order.sku}.` : `${batch.sku} does not match ${order.sku}.` },
      { key: 'complete', label: 'Complete lot data', passed: complete, detail: complete ? 'Required lot fields are present.' : `Missing or pending: ${completeDetails.join(', ') || 'required lot data'}.` },
      { key: 'quantity', label: 'Available stock', passed: quantity, detail: `${batch.availableQuantity} ${batch.unit} available; ${order.quantity} requested.` },
      shelfLifeCheck,
      transferCheck,
    ]
    return {
      batch,
      checks,
      shelfLifeDays,
      transferDays: transfer?.transitDays ?? null,
      eligible: checks.every((check) => check.passed),
    }
  }).sort((left, right) => {
    if (left.eligible !== right.eligible) return left.eligible ? -1 : 1
    return (left.batch.date ?? '9999-12-31').localeCompare(right.batch.date ?? '9999-12-31')
  })
}

export type FefoOutcome = 'eligible' | 'not-eligible' | 'blocked'

export function fefoOutcome(result: FefoResult): FefoOutcome {
  if (requiredBatchGaps(result.batch).length) return 'blocked'
  return result.eligible ? 'eligible' : 'not-eligible'
}

const DATE_GAP_ORDER = ['manufacturing', 'expiry', 'quality-review']

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function dayCount(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** One neutral sentence explaining the outcome of every check for a batch. */
export function fefoReason(result: FefoResult, order: OrderScenario): string {
  const { batch } = result
  const checks = new Map(result.checks.map((check) => [check.key, check]))
  const failing = result.checks.filter((check) => !check.passed)
  const skuText = `SKU is ${batch.sku}, not ${order.sku}`
  const gaps = requiredBatchGaps(batch)

  if (gaps.length) {
    const dateGaps = gaps
      .filter((gap) => /date/i.test(gap))
      .map((gap) => gap.replace(/ date$/i, '').toLowerCase())
      .sort((left, right) => DATE_GAP_ORDER.indexOf(left) - DATE_GAP_ORDER.indexOf(right))
    const otherGaps = gaps.filter((gap) => !/date/i.test(gap)).map((gap) => gap.toLowerCase())
    const missing = [
      dateGaps.length ? `${dateGaps.join(' and ')} ${dateGaps.length === 1 ? 'date' : 'dates'}` : '',
      ...otherGaps,
    ].filter(Boolean).join(', ')
    return `Missing ${missing}${checks.get('sku')?.passed === false ? `, and ${skuText}` : ''}.`
  }

  if (result.eligible) {
    const shelf = batch.productType === 'packaged' && result.shelfLifeDays !== null
      ? `${dayCount(result.shelfLifeDays, 'shelf-life day')} on delivery`
      : `quality review valid through ${formatDate(batch.date)}`
    return `${batch.availableQuantity} ${batch.unit} available, ${shelf}, ${result.transferDays}-day transfer from ${batch.location}, complete data.`
  }

  const phrase = (key: FefoCheck['key']) => {
    if (key === 'sku') return skuText
    if (key === 'complete') return 'lot data is incomplete or quality approval is pending'
    if (key === 'quantity') {
      return batch.reservedQuantity > 0 && batch.availableQuantity === 0
        ? 'all stock reserved'
        : `only ${batch.availableQuantity} ${batch.unit} available, ${order.quantity} requested`
    }
    if (key === 'shelf-life') {
      if (batch.productType === 'green') return 'quality review is not valid on the delivery date'
      if (result.shelfLifeDays === null) return 'expiry date unavailable'
      const base = `${dayCount(result.shelfLifeDays, 'shelf-life day')} on delivery`
      return failing.length === 1 ? `${base}, below the ${order.minimumShelfLifeDays}-day minimum` : base
    }
    return result.transferDays === null
      ? `no transfer-time assumption for ${batch.location} to ${order.destination}`
      : `the ${result.transferDays}-day transfer misses the delivery date`
  }

  const onlyTransfer = failing.length === 1 && failing[0].key === 'transfer'
  if (onlyTransfer && checks.get('shelf-life')?.passed && checks.get('quantity')?.passed && result.shelfLifeDays !== null) {
    return `${dayCount(result.shelfLifeDays, 'shelf-life day')} and enough stock, but ${phrase('transfer')}.`
  }
  return `${capitalize(failing.map((check) => phrase(check.key)).join('; '))}.`
}

export function fefoIssues(results: FefoResult[]): DashboardIssue[] {
  return results.filter((result) => !result.eligible).map((result) => {
    const reasons = result.checks.filter((check) => !check.passed).map((check) => check.detail)
    return makeIssue({
      type: 'fefo-ineligible', severity: requiredBatchGaps(result.batch).length ? 'Urgent' : 'Review',
      recordId: result.batch.lot, recordKind: 'inventory',
      headline: `${result.batch.lot} does not pass this order scenario`,
      evidence: `${result.batch.sku} · ${result.batch.availableQuantity} ${result.batch.unit} available · ${reasons.join(' ')}`,
      whyItMatters: 'At least one scenario eligibility check does not pass.', daysRemaining: null,
    })
  })
}