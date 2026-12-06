import data from './real-data.json'
import { sampleDataset } from './sample-data'
import type { DashboardDataset, RealStockProduct, ReportedSalesMonth } from './model'

export const realStockProducts = data.inventory.products as unknown as RealStockProduct[]
export const realStockLocations = data.inventory.locations as string[]
export const reportedSalesMonths = data.sales.monthly as ReportedSalesMonth[]
export const realDataNotes = {
  stockUnitMissing: data.inventory.unitOfMeasure === null,
  stockDatesMissing: data.inventory.lotDates === null,
  stockReservationsMissing: data.inventory.reservedQuantities === null,
  salesIncludesAllStatuses: data.sales.includesReturnsAndOtherStatuses,
  salesSourceFile: data.sales.sourceFile,
  stockSourceFile: data.inventory.sourceFile,
}

export const realAndSampleDataset: DashboardDataset = {
  ...sampleDataset,
  realStock: realStockProducts,
  reportedSales: reportedSalesMonths,
}