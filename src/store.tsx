import { createContext, useContext, useState, type ReactNode } from 'react'
import { sampleDataset, SAMPLE_REFERENCE_DATE } from './sample-data'
import { realAndSampleDataset } from './real-data'
import type {
  CostRoute,
  CustomerRecord,
  InventoryBatch,
  OrderScenario,
  DashboardDataset,
  Thresholds,
  TransferAssumption,
  SalesRecord,
} from './model'

export const defaultThresholds: Thresholds = {
  urgentDays: 30,
  riskWindowDays: 60,
  minimumShelfLifeDays: 30,
}

interface DashboardStoreValue {
  dataset: DashboardDataset
  referenceDate: string
  thresholds: Thresholds
  setReferenceDate: (value: string) => void
  setThreshold: (key: keyof Thresholds, value: number) => void
  applyInventory: (rows: InventoryBatch[]) => void
  applyCustomers: (rows: CustomerRecord[]) => void
  applyOrders: (rows: OrderScenario[]) => void
  applyRouteCosts: (rows: CostRoute[]) => void
  applySales: (rows: SalesRecord[]) => void
  updateRouteCost: (index: number, patch: Partial<CostRoute>) => void
  updateTransfer: (index: number, patch: Partial<TransferAssumption>) => void
  resetToSample: () => void
}

const DashboardStoreContext = createContext<DashboardStoreValue | null>(null)

function todayIso() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function DashboardProvider({ children, initialDataset = realAndSampleDataset }: Readonly<{ children: ReactNode; initialDataset?: DashboardDataset }>) {
  const [dataset, setDataset] = useState(initialDataset)
  const [referenceDate, setReferenceDate] = useState(initialDataset.isSample ? SAMPLE_REFERENCE_DATE : todayIso())
  const [thresholds, setThresholds] = useState(defaultThresholds)

  function applyRows<K extends 'inventory' | 'customers' | 'orders' | 'routeCosts' | 'sales'>(
    key: K,
    rows: K extends 'inventory' ? InventoryBatch[] : K extends 'customers' ? CustomerRecord[] : K extends 'orders' ? OrderScenario[] : K extends 'sales' ? SalesRecord[] : CostRoute[],
  ) {
    setDataset((current) => {
      const base = current.isSample
        ? { ...current, isSample: false, inventory: [], customers: null, orders: null, routeCosts: null, sales: null, realStock: null, reportedSales: null, transferAssumptions: [], pilotMeasures: null }
        : current
      if (key === 'inventory') return { ...base, inventory: rows as InventoryBatch[] }
      if (key === 'customers') return { ...base, customers: rows as CustomerRecord[] }
      if (key === 'orders') return { ...base, orders: rows as OrderScenario[] }
      if (key === 'sales') return { ...base, sales: rows as SalesRecord[] }
      const routeCosts = rows as CostRoute[]
      const transferAssumptions = routeCosts
        .filter((route) => route.from && route.to && Number.isFinite(route.transitDays) && route.transitDays >= 0)
        .map((route) => ({ from: route.from, to: route.to, transitDays: route.transitDays }))
      return { ...base, routeCosts, transferAssumptions }
    })
    if (dataset.isSample) setReferenceDate(todayIso())
  }

  function applyRouteCosts(rows: CostRoute[]) {
    applyRows('routeCosts', rows)
  }

  function updateRouteCost(index: number, patch: Partial<CostRoute>) {
    setDataset((current) => ({
      ...current,
      routeCosts: current.routeCosts?.map((route, rowIndex) => rowIndex === index ? { ...route, ...patch } : route) ?? null,
    }))
  }

  function updateTransfer(index: number, patch: Partial<TransferAssumption>) {
    setDataset((current) => ({
      ...current,
      transferAssumptions: current.transferAssumptions.map((transfer, rowIndex) => rowIndex === index ? { ...transfer, ...patch } : transfer),
    }))
  }

  function setThreshold(key: keyof Thresholds, value: number) {
    if (!Number.isFinite(value) || value < 0) return
    setThresholds((current) => ({ ...current, [key]: value }))
  }

  function resetToSample() {
    setDataset(sampleDataset)
    setReferenceDate(SAMPLE_REFERENCE_DATE)
    setThresholds(defaultThresholds)
  }

  const value: DashboardStoreValue = {
    dataset,
    referenceDate,
    thresholds,
    setReferenceDate,
    setThreshold,
    applyInventory: (rows) => applyRows('inventory', rows),
    applyCustomers: (rows) => applyRows('customers', rows),
    applyOrders: (rows) => applyRows('orders', rows),
    applyRouteCosts,
    applySales: (rows) => applyRows('sales', rows),
    updateRouteCost,
    updateTransfer,
    resetToSample,
  }

  return <DashboardStoreContext.Provider value={value}>{children}</DashboardStoreContext.Provider>
}

export function useDashboardStore() {
  const store = useContext(DashboardStoreContext)
  if (!store) throw new Error('useDashboardStore must be used inside DashboardProvider.')
  return store
}