import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { DashboardDataset, FefoCheck, OrderScenario } from '../../model'
import { evaluateFefo, fefoOutcome, fefoReason, type FefoOutcome } from '../../rules'
import { formatDate } from '../../format'
import { EmptyState, InlineNotice, Panel, TableFrame } from '../ui'

const SHORT_LABEL: Record<FefoCheck['key'], string> = {
  sku: 'SKU', complete: 'Data', quantity: 'Stock', 'shelf-life': 'Shelf life', transfer: 'Transfer',
}

const OUTCOME: Record<FefoOutcome, { mark: string; label: string }> = {
  eligible: { mark: '✓', label: 'Eligible' },
  'not-eligible': { mark: '×', label: 'Not eligible' },
  blocked: { mark: '!', label: 'Blocked' },
}

function blankOrder(): OrderScenario {
  return { orderId: '', customer: '', sku: '', product: '', quantity: 1, unit: '', deliveryDate: '', destination: '', minimumShelfLifeDays: 30 }
}

interface FefoPanelProps {
  dataset: DashboardDataset
  referenceDate: string
  onUpdateTransfer: (index: number, patch: { transitDays: number }) => void
}

export function FefoPanel({ dataset, referenceDate, onUpdateTransfer }: FefoPanelProps) {
  const orders = dataset.orders ?? []
  const [scenario, setScenario] = useState<OrderScenario>(() => orders[0] ?? blankOrder())
  const [showOtherSkus, setShowOtherSkus] = useState(false)

  const update = <K extends keyof OrderScenario>(key: K, value: OrderScenario[K]) => setScenario((current) => ({ ...current, [key]: value }))

  const ready = Boolean(scenario.sku && scenario.quantity > 0)
  const results = useMemo(
    () => (ready ? evaluateFefo(dataset.inventory, scenario, referenceDate, dataset.transferAssumptions) : []),
    [dataset.inventory, dataset.transferAssumptions, referenceDate, scenario, ready],
  )
  const earliest = results.find((result) => result.eligible)
  const matching = results.filter((result) => result.batch.sku === scenario.sku || fefoOutcome(result) === 'blocked')
  const shown = showOtherSkus ? results : matching
  const hidden = results.length - matching.length

  return (
    <Panel title="FEFO analysis" description="First Expired, First Out, subject to completeness, stock, shelf-life and transfer checks. This is analysis only.">
      <InlineNotice tone="warning">No stock reservation or Omie update occurs. Results show how each batch compares with the order requirement only.</InlineNotice>

      <div className="subsection-heading fefo-heading">
        <h3>Order requirement</h3>
        {orders.length > 1 && (
          <label className="inline-select">Load order
            <select value={scenario.orderId} onChange={(event) => setScenario(orders.find((order) => order.orderId === event.target.value) ?? scenario)}>
              {orders.map((order) => <option key={order.orderId} value={order.orderId}>{order.orderId} · {order.customer}</option>)}
            </select>
          </label>
        )}
      </div>
      {!dataset.isSample && orders.length === 0 && <p className="field-note">No order file was uploaded. This requirement starts blank and remains editable.</p>}
      <div className="scenario-grid">
        <label>Order / scenario<input value={scenario.orderId} onChange={(event) => update('orderId', event.target.value)} /></label>
        <label>Customer<input value={scenario.customer} onChange={(event) => update('customer', event.target.value)} /></label>
        <label>SKU<input value={scenario.sku} onChange={(event) => update('sku', event.target.value)} /></label>
        <label>Product<input value={scenario.product} onChange={(event) => update('product', event.target.value)} /></label>
        <label>Quantity<input type="number" min="1" value={scenario.quantity} onChange={(event) => update('quantity', Math.max(1, Number(event.target.value) || 1))} /></label>
        <label>Unit<input value={scenario.unit} onChange={(event) => update('unit', event.target.value)} /></label>
        <label>Delivery date<input type="date" value={scenario.deliveryDate} onChange={(event) => update('deliveryDate', event.target.value)} /></label>
        <label>Destination<input value={scenario.destination} onChange={(event) => update('destination', event.target.value)} /></label>
        <label>Minimum shelf life on delivery (days)<input type="number" min="0" value={scenario.minimumShelfLifeDays} onChange={(event) => update('minimumShelfLifeDays', Math.max(0, Number(event.target.value) || 0))} /></label>
      </div>

      {!ready ? <EmptyState>Enter a SKU and quantity to compare batches with an order requirement.</EmptyState> : <>
        {earliest ? (
          <div className="eligible-finding" role="status">
            <Check size={18} aria-hidden="true" />
            <div>
              <strong>Earliest-expiring eligible batch: {earliest.batch.lot}</strong>
              <span>{earliest.batch.product} · {earliest.batch.location} · {earliest.batch.availableQuantity} {earliest.batch.unit} available · expires {formatDate(earliest.batch.date)}</span>
              <ul className="finding-checks">
                {earliest.checks.map((check) => <li key={check.key}><span aria-hidden="true">✓</span> {check.detail}</li>)}
              </ul>
            </div>
          </div>
        ) : (
          <InlineNotice>No batch passes every check for this requirement. The table below shows which checks each batch did not meet.</InlineNotice>
        )}

        <div className="table-toolbar">
          <span>{shown.length} of {results.length} batches shown{!showOtherSkus && hidden > 0 ? ` · ${hidden} with a different SKU hidden` : ''}</span>
          {hidden > 0 && <button type="button" className="button button-subtle" aria-pressed={showOtherSkus} onClick={() => setShowOtherSkus((current) => !current)}>{showOtherSkus ? 'Show matching SKU only' : 'Show other SKUs'}</button>}
        </div>
        <TableFrame>
          <table className="data-table fefo-table">
            <thead><tr><th>Lot</th><th>Location</th><th>Expiry / review date</th><th className="numeric">Available</th><th className="numeric">Shelf life on delivery</th><th>Result</th><th>Checks</th><th>Why</th></tr></thead>
            <tbody>
              {shown.map((result) => {
                const outcome = fefoOutcome(result)
                const { batch } = result
                return (
                  <tr key={batch.lot} className={`fefo-row fefo-${outcome} ${earliest?.batch.lot === batch.lot ? 'fefo-earliest' : ''}`}>
                    <td className="nowrap"><strong>{batch.lot}</strong><small className="cell-sub">{batch.sku}</small></td>
                    <td>{batch.location}</td>
                    <td className="nowrap">{formatDate(batch.date)}<small className="cell-sub">{batch.dateType === 'expiry' ? 'Expiry' : 'Quality review'}</small></td>
                    <td className="numeric nowrap">{batch.availableQuantity} {batch.unit}</td>
                    <td className="numeric nowrap">{result.shelfLifeDays !== null ? `${result.shelfLifeDays} ${result.shelfLifeDays === 1 ? 'day' : 'days'}` : batch.productType === 'green' ? (result.checks.find((check) => check.key === 'shelf-life')?.passed ? 'Review valid' : 'Not valid') : '—'}</td>
                    <td><span className={`result result-${outcome}`}><span aria-hidden="true">{OUTCOME[outcome].mark}</span>{OUTCOME[outcome].label}</span></td>
                    <td><ul className="pill-row">{result.checks.map((check) => <li key={check.key} className={`pill ${check.passed ? 'pill-pass' : 'pill-fail'}`} title={check.detail}><span aria-hidden="true">{check.passed ? '✓' : '×'}</span>{SHORT_LABEL[check.key]}<span className="sr-only">{check.passed ? ' passed' : ' not met'}</span></li>)}</ul></td>
                    <td className="why-cell">{fefoReason(result, scenario)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </TableFrame>
      </>}

      <div className="subsection-heading transfer-heading">
        <h3>Transfer-time assumptions</h3>
        <p>{dataset.isSample ? 'Editable sample estimates.' : 'Values from the uploaded route file.'} Transfer days are compared with the days left before delivery.</p>
      </div>
      {dataset.transferAssumptions.length ? (
        <TableFrame>
          <table className="data-table">
            <thead><tr><th>From location</th><th>To destination</th><th>Transit days</th></tr></thead>
            <tbody>
              {dataset.transferAssumptions.map((item, index) => (
                <tr key={`${item.from}-${item.to}`}>
                  <td>{item.from}</td><td>{item.to}</td>
                  <td><label className="inline-edit"><span className="sr-only">Transit days from {item.from} to {item.to}</span><input type="number" min="0" step="1" value={item.transitDays} onChange={(event) => onUpdateTransfer(index, { transitDays: Math.max(0, Number(event.target.value) || 0) })} /></label></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableFrame>
      ) : <EmptyState>No transfer-time assumptions loaded.</EmptyState>}
    </Panel>
  )
}
