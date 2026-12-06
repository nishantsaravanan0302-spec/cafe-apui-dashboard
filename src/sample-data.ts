import type {
  CostRoute,
  CustomerRecord,
  InventoryBatch,
  OrderScenario,
  PilotMeasures,
  DashboardDataset,
  TransferAssumption,
} from './model'

export const SAMPLE_REFERENCE_DATE = '2026-09-29'

export const sampleInventory: InventoryBatch[] = [
  {
    lot: 'CA25009', sku: 'CA-R500', product: 'Roasted 500g', productType: 'packaged',
    location: 'Campinas Depot', detailedInventoryLocation: 'Aisle B · pallet 03', dateType: 'expiry',
    date: '2026-10-05', manufacturingDate: '2026-06-05', availableQuantity: 0, reservedQuantity: 22,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'CA25031', sku: 'CA-R250', product: 'Roasted 250g', productType: 'packaged',
    location: 'Campinas Depot', detailedInventoryLocation: 'Aisle A · pallet 12', dateType: 'expiry',
    date: '2026-10-09', manufacturingDate: '2026-06-09', availableQuantity: 32, reservedQuantity: 6,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'CA25014', sku: 'CA-R500', product: 'Roasted 500g', productType: 'packaged',
    location: 'São Paulo DC', detailedInventoryLocation: 'Zone 2 · rack 11', dateType: 'expiry',
    date: '2026-10-18', manufacturingDate: '2026-06-18', availableQuantity: 52, reservedQuantity: 12,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'GC26007', sku: 'GC-SA', product: 'Green Specialty Arabica', productType: 'green',
    location: 'Apuí Warehouse', detailedInventoryLocation: 'Green room · bay 4', dateType: 'quality-review',
    date: '2026-11-13', manufacturingDate: null, availableQuantity: 100, reservedQuantity: 0,
    unit: 'bags', cropYear: 2026, qualityGrade: null, cuppingApproved: false, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'CA25037', sku: 'CA-R250', product: 'Roasted 250g', productType: 'packaged',
    location: 'São Paulo DC', detailedInventoryLocation: 'Zone 1 · rack 6', dateType: 'expiry',
    date: null, manufacturingDate: null, availableQuantity: 54, reservedQuantity: 0,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'CA25018', sku: 'CA-R500', product: 'Roasted 500g', productType: 'packaged',
    location: 'São Paulo DC', detailedInventoryLocation: 'Zone 2 · rack 7', dateType: 'expiry',
    date: '2026-11-07', manufacturingDate: '2026-07-07', availableQuantity: 100, reservedQuantity: 20,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'CA25046', sku: 'CA-G1', product: 'Ground 1kg', productType: 'packaged',
    location: 'Campinas Depot', detailedInventoryLocation: null, dateType: 'expiry',
    date: '2026-11-15', manufacturingDate: '2026-07-15', availableQuantity: 24, reservedQuantity: 2,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'GC26003', sku: 'GC-RB', product: 'Green Robusta Amazônica', productType: 'green',
    location: 'Apuí Warehouse', detailedInventoryLocation: 'Green room · bay 2', dateType: 'quality-review',
    date: '2026-11-24', manufacturingDate: null, availableQuantity: 150, reservedQuantity: 30,
    unit: 'bags', cropYear: 2026, qualityGrade: 'Specialty', cuppingApproved: true, qualitySheet: true, samplesAvailable: true,
  },
  {
    lot: 'CA25022', sku: 'CA-R500', product: 'Roasted 500g', productType: 'packaged',
    location: 'Manaus Hub', detailedInventoryLocation: 'Dry store · row 9', dateType: 'expiry',
    date: '2026-11-30', manufacturingDate: '2026-07-30', availableQuantity: 90, reservedQuantity: 0,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'GC25098', sku: 'GC-SA', product: 'Green Specialty Arabica', productType: 'green',
    location: 'Apuí Warehouse', detailedInventoryLocation: 'Green room · bay 1', dateType: 'quality-review',
    date: '2026-12-05', manufacturingDate: null, availableQuantity: 60, reservedQuantity: 15,
    unit: 'bags', cropYear: 2025, qualityGrade: 'Specialty', cuppingApproved: true, qualitySheet: true, samplesAvailable: true,
  },
  {
    lot: 'CA25044', sku: 'CA-G1', product: 'Ground 1kg', productType: 'packaged',
    location: 'São Paulo DC', detailedInventoryLocation: 'Zone 3 · rack 2', dateType: 'expiry',
    date: '2026-12-22', manufacturingDate: '2026-08-22', availableQuantity: 64, reservedQuantity: 8,
    unit: 'boxes', cropYear: null, qualityGrade: null, cuppingApproved: null, qualitySheet: false, samplesAvailable: false,
  },
  {
    lot: 'GC26011', sku: 'GC-RB', product: 'Green Robusta Amazônica', productType: 'green',
    location: 'Manaus Hub', detailedInventoryLocation: 'Green store · row 3', dateType: 'quality-review',
    date: '2027-02-10', manufacturingDate: null, availableQuantity: 200, reservedQuantity: 40,
    unit: 'bags', cropYear: 2026, qualityGrade: 'Commercial', cuppingApproved: true, qualitySheet: true, samplesAvailable: true,
  },
]

export const sampleCustomers: CustomerRecord[] = [
  {
    name: 'Casa Premium Mercado', segment: 'Premium retailer', region: 'Rio de Janeiro',
    fit: 'Roasted 500g', expectedVolume: 60, expectedVolumeUnit: 'boxes', expectedVolumePeriod: 'month',
    owner: 'Sales (Camila)', nextContactDate: '2026-09-26', matchingLot: 'CA25014',
    caveat: '52 boxes are available; expiry is 18 Oct 2026. Shelf-life remaining is calculated from the reference date.',
  },
  {
    name: 'Norte Micro Roasters', segment: 'Micro-roaster', region: 'Amazonas',
    fit: 'Green Specialty Arabica', expectedVolume: 12, expectedVolumeUnit: 'bags', expectedVolumePeriod: 'quarter',
    owner: 'Sales (Bruno)', nextContactDate: '2026-09-27', matchingLot: 'GC26007',
    caveat: 'Lot GC26007 has 100 available bags; quality grade is missing and cupping approval is pending.',
  },
  {
    name: 'Roastery Verde', segment: 'Specialty roaster', region: 'São Paulo',
    fit: 'Green Robusta Amazônica', expectedVolume: 40, expectedVolumeUnit: 'bags', expectedVolumePeriod: 'quarter',
    owner: 'Sales (Camila)', nextContactDate: '2026-10-01', matchingLot: 'GC26003',
    caveat: 'Lot GC26003 has 150 available bags, a quality sheet, and samples available.',
  },
]

export const sampleOrder: OrderScenario = {
  orderId: 'SO-1048', customer: 'Roastery Verde', sku: 'CA-R500', product: 'Roasted 500g',
  quantity: 50, unit: 'boxes', deliveryDate: '2026-10-04', destination: 'Campinas, SP', minimumShelfLifeDays: 30,
}

export const sampleCostRoutes: CostRoute[] = [
  { route: 'Route A', from: 'Apuí', to: 'São Paulo DC', mode: 'Direct road', freight: 4600, bags: 250, handlingSteps: 2, transitDays: 4 },
  { route: 'Route B', from: 'Apuí', to: 'Manaus Hub → Campinas', mode: 'River + road', freight: 3800, bags: 250, handlingSteps: 4, transitDays: 9 },
]

export const sampleTransferAssumptions: TransferAssumption[] = [
  { from: 'São Paulo DC', to: 'Campinas, SP', transitDays: 1 },
  { from: 'Campinas Depot', to: 'Campinas, SP', transitDays: 0 },
  { from: 'Manaus Hub', to: 'Campinas, SP', transitDays: 6 },
]

export const samplePilotMeasures: PilotMeasures = {
  ageingStockMovedBoxes: 122,
  followUpsCompleted: 5,
  overdueFollowUps: 2,
  logisticsCostPerBag: 18.4,
  reportingHoursCurrent: 3.5,
  reportingHoursBefore: 6.5,
}

export const sampleDataset: DashboardDataset = {
  isSample: true,
  inventory: sampleInventory,
  customers: sampleCustomers,
  orders: [sampleOrder],
  routeCosts: sampleCostRoutes,
  transferAssumptions: sampleTransferAssumptions,
  pilotMeasures: samplePilotMeasures,
  sales: [
    ['2026-07-14', 62, 32], ['2026-07-21', 66, 30], ['2026-07-28', 60, 34],
    ['2026-08-04', 64, 31], ['2026-08-11', 68, 29], ['2026-08-18', 63, 33],
    ['2026-08-25', 59, 30], ['2026-09-01', 61, 28], ['2026-09-08', 57, 31],
    ['2026-09-15', 60, 29], ['2026-09-22', 64, 32], ['2026-09-29', 66, 30],
  ].flatMap(([date, boxes, bags]) => [
    { date: date as string, productType: 'packaged' as const, units: boxes as number, netRevenue: (boxes as number) * 240 },
    { date: date as string, productType: 'green' as const, units: bags as number, netRevenue: (bags as number) * 1350 },
  ]),
  realStock: null,
  reportedSales: null,
}