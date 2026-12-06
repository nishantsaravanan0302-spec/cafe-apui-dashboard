export type InventoryProductType = 'packaged' | 'green'
export type InventoryDateType = 'expiry' | 'quality-review'
export type Severity = 'Urgent' | 'Review' | 'Info'
export type DataProvenance = 'real' | 'sample' | 'mixed' | 'uploaded' | 'none'

export interface InventoryBatch {
  lot: string
  sku: string
  product: string
  productType: InventoryProductType
  location: string
  detailedInventoryLocation: string | null
  dateType: InventoryDateType
  date: string | null
  manufacturingDate: string | null
  availableQuantity: number
  reservedQuantity: number
  unit: string
  cropYear: number | null
  qualityGrade: string | null
  cuppingApproved: boolean | null
  qualitySheet: boolean
  samplesAvailable: boolean
  unitCost?: number | null
  extraFields?: Record<string, unknown>
}

export interface CustomerRecord {
  name: string
  segment: string
  region: string
  fit: string
  expectedVolume: number
  expectedVolumeUnit: string
  expectedVolumePeriod: string
  owner: string
  nextContactDate: string
  matchingLot: string
  caveat: string
}

export interface OrderScenario {
  orderId: string
  customer: string
  sku: string
  product: string
  quantity: number
  unit: string
  deliveryDate: string
  destination: string
  minimumShelfLifeDays: number
}

export interface CostRoute {
  route: string
  from: string
  to: string
  mode: string
  freight: number
  bags: number
  handlingSteps: number
  transitDays: number
}

export interface TransferAssumption {
  from: string
  to: string
  transitDays: number
}

export interface PilotMeasures {
  ageingStockMovedBoxes: number
  followUpsCompleted: number
  overdueFollowUps: number
  logisticsCostPerBag: number
  reportingHoursCurrent: number
  reportingHoursBefore: number
}

export interface SalesRecord {
  date: string
  productType: InventoryProductType
  units: number
  netRevenue: number | null
}

export interface RealStockProduct {
  sku: string
  product: string
  family: string | null
  locationQuantities: Record<string, number>
}

export interface ReportedSalesMonth {
  period: string
  merchandiseValue: number
  sourceQuantity: number
  negativeMerchandiseRows: number
  negativeQuantityRows: number
}

export interface DashboardDataset {
  isSample: boolean
  inventory: InventoryBatch[]
  customers: CustomerRecord[] | null
  orders: OrderScenario[] | null
  routeCosts: CostRoute[] | null
  transferAssumptions: TransferAssumption[]
  pilotMeasures: PilotMeasures | null
  sales: SalesRecord[] | null
  realStock: RealStockProduct[] | null
  reportedSales: ReportedSalesMonth[] | null
}

export interface Thresholds {
  urgentDays: number
  riskWindowDays: number
  minimumShelfLifeDays: number
}

export type IssueType =
  | 'urgent-date'
  | 'risk-window'
  | 'fully-reserved'
  | 'blocked-data'
  | 'data-gap'
  | 'quality-pending'
  | 'date-past'
  | 'overdue-follow-up'
  | 'fefo-ineligible'

export interface DashboardIssue {
  id: string
  type: IssueType
  severity: Severity
  recordId: string
  recordKind: 'inventory' | 'customer'
  headline: string
  evidence: string
  whyItMatters: string
  daysRemaining: number | null
}

export interface InventoryMetrics {
  packagedAvailableAtRisk: number
  greenBagsAtRisk: number
  urgentBatches: number
  blockedRecords: number
  dataGapRecords: number
}

export interface DashboardMetrics {
  inventory: InventoryMetrics
  overdueFollowUps: number
  oldestOverdueDays: number
  onScheduleFollowUps: number
  qualifiedBuyers: number
  issues: DashboardIssue[]
}

export interface FefoCheck {
  key: 'sku' | 'complete' | 'quantity' | 'shelf-life' | 'transfer'
  label: string
  passed: boolean
  detail: string
}

export interface FefoResult {
  batch: InventoryBatch
  checks: FefoCheck[]
  shelfLifeDays: number | null
  transferDays: number | null
  eligible: boolean
}

export interface UploadFieldDefinition {
  key: string
  label: string
  required: boolean
  description: string
  synonyms: string[]
}

export interface UploadValidationRow {
  rowNumber: number
  severity: 'error' | 'warning'
  message: string
  source: Record<string, unknown>
}

export interface UploadValidationResult<T> {
  validRows: T[]
  warningRows: UploadValidationRow[]
  rejectedRows: UploadValidationRow[]
  dateAssumptions: string[]
}