import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { BatchTable } from '../components/inventory/BatchTable'
import { ExceptionList } from '../components/inventory/ExceptionList'
import { FefoPanel } from '../components/inventory/FefoPanel'
import { LotDetail } from '../components/inventory/LotDetail'
import { KpiCard } from '../components/dashboard/KpiCard'
import { EmptyState, PageHeading, Panel } from '../components/ui'
import { formatNumber } from '../format'
import { EXCEPTION_TYPES, inventoryKpis, missingSummary, topIssues } from '../overview'
import { deriveDashboard } from '../rules'
import { useDashboardStore } from '../store'
import type { DashboardIssue } from '../model'

export const Route = createFileRoute('/inventory')({
  head: () => ({ meta: [{ title: 'Inventory | Café Apuí' }, { name: 'description', content: 'Inventory exceptions, rule evidence and FEFO analysis.' }] }),
  validateSearch: (search: Record<string, unknown>): { lot?: string } => ({
    lot: typeof search.lot === 'string' && search.lot ? search.lot : undefined,
  }),
  component: InventoryRoute,
})

function InventoryRoute() {
  const { lot: targetLot } = Route.useSearch()
  const [selectedLot, setSelectedLot] = useState<string | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const { dataset, referenceDate, thresholds, updateTransfer } = useDashboardStore()

  useEffect(() => {
    if (!selectedLot && returnFocus.current) {
      returnFocus.current.focus()
      returnFocus.current = null
    }
  }, [selectedLot])

  const metrics = useMemo(() => deriveDashboard(dataset, referenceDate, thresholds), [dataset, referenceDate, thresholds])
  const kpis = useMemo(() => inventoryKpis(dataset.inventory, referenceDate, thresholds), [dataset.inventory, referenceDate, thresholds])
  const exceptions = useMemo(() => topIssues(metrics.issues, null, Number.MAX_SAFE_INTEGER, EXCEPTION_TYPES), [metrics.issues])
  const issuesByLot = useMemo(() => {
    const map = new Map<string, DashboardIssue[]>()
    for (const issue of metrics.issues) {
      if (issue.recordKind !== 'inventory') continue
      map.set(issue.recordId, [...(map.get(issue.recordId) ?? []), issue])
    }
    return map
  }, [metrics.issues])

  const { atRisk, urgent, blocked } = kpis
  const selectedBatch = dataset.inventory.find((batch) => batch.lot === selectedLot)

  function inspectLot(lot: string) {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSelectedLot(lot)
    window.scrollTo({ top: 0 })
  }

  function returnToInventory() {
    setSelectedLot(null)
  }

  return (
    <>
    <div className="page-stack" style={{ display: selectedBatch ? 'none' : undefined }}>
      <PageHeading title="Inventory exceptions and FEFO analysis" description={dataset.realStock?.length ? 'The lot dates, reserved quantities, customer orders and FEFO checks shown here are sample scenarios. The real stock workbook is summarized on Overview and does not include units, lot dates or reservations.' : 'Packaged coffee is assessed by expiry date; green coffee by quality-review date and cupping approval. Every finding shows the evidence behind it.'} />

      {!dataset.inventory.length ? <EmptyState>No inventory data loaded. Upload an inventory file or reset to sample data.</EmptyState> : <>
        <section className="kpi-row kpi-row-three" aria-label="Inventory key figures">
          <KpiCard
            label="Stock at expiry risk"
            value={`${formatNumber(atRisk.total)} units`}
            context={atRisk.groups.length
              ? atRisk.groups.map((group) => `${formatNumber(group.quantity)} ${group.unit} by ${group.productType === 'packaged' ? 'expiry date' : 'quality-review date'}`).join(' · ')
              : `Nothing available within ${thresholds.riskWindowDays} days`}
            status={{ tone: atRisk.total ? 'urgent' : 'safe', label: atRisk.total ? `Within ${thresholds.riskWindowDays} days` : 'None at risk' }}
          />
          <KpiCard
            label="Urgent batches"
            value={urgent.count}
            context={urgent.count ? urgent.lots.join(', ') : `None within ${thresholds.urgentDays} days`}
            status={{ tone: urgent.count ? 'urgent' : 'safe', label: urgent.count ? `Within ${thresholds.urgentDays} days` : 'None urgent' }}
          />
          <KpiCard
            label="Blocked records"
            value={blocked.count}
            context={blocked.count ? `${blocked.lots.join(', ')} · ${missingSummary(blocked.missing)} missing` : 'No required data missing'}
            status={{ tone: blocked.count ? 'urgent' : 'safe', label: blocked.count ? 'Allocation analysis blocked' : 'None blocked' }}
          />
        </section>

        <Panel
          title="Exceptions"
          description={`${exceptions.length} ${exceptions.length === 1 ? 'batch has' : 'batches have'} a blocked record, a date that has passed or falls within ${thresholds.urgentDays} days, no available stock, or a pending quality review. Expand a row for the lot record and every rule that flagged it.`}
        >
          {exceptions.length
            ? <ExceptionList exceptions={exceptions} batches={dataset.inventory} issuesByLot={issuesByLot} referenceDate={referenceDate} targetLot={targetLot} onInspect={inspectLot} />
            : <EmptyState>No exceptions found in the current data.</EmptyState>}
        </Panel>

        <FefoPanel key={`${dataset.isSample}-${dataset.orders?.[0]?.orderId ?? 'blank'}`} dataset={dataset} referenceDate={referenceDate} onUpdateTransfer={updateTransfer} />

        <BatchTable batches={dataset.inventory} issuesByLot={issuesByLot} referenceDate={referenceDate} targetLot={targetLot} onInspect={inspectLot} />
      </>}
    </div>
    {selectedBatch && <LotDetail key={selectedBatch.lot} batch={selectedBatch} batches={dataset.inventory} issuesByLot={issuesByLot} sales={dataset.sales} isSample={dataset.isSample} referenceDate={referenceDate} thresholds={thresholds} onBack={returnToInventory} />}
    </>
  )
}
