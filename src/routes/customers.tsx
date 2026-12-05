import { useEffect } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { EmptyState, MetricCard, PageHeading, Panel, TableFrame } from '../components/ui'
import { daysBetween } from '../rules'
import { useDashboardStore } from '../store'

export const Route = createFileRoute('/customers')({
  head: () => ({ meta: [{ title: 'Qualified buyers | Café Apuí' }, { name: 'description', content: 'Fictional buyer records and follow-up dates.' }] }),
  validateSearch: (search: Record<string, unknown>): { buyer?: string } => ({
    buyer: typeof search.buyer === 'string' && search.buyer ? search.buyer : undefined,
  }),
  component: CustomersRoute,
})

function CustomersRoute() {
  const { buyer } = Route.useSearch()
  const { dataset, referenceDate } = useDashboardStore()
  useEffect(() => {
    if (buyer) document.getElementById(`buyer-${buyer}`)?.scrollIntoView?.({ block: 'center' })
  }, [buyer])
  const customers = dataset.customers
  const overdue = customers?.filter((customer) => (daysBetween(customer.nextContactDate, referenceDate) ?? 0) > 0) ?? []
  const onSchedule = customers?.filter((customer) => (daysBetween(referenceDate, customer.nextContactDate) ?? -1) >= 0) ?? []

  return (
    <div className="page-stack">
      <PageHeading title="Qualified buyers" description="Fictional buyer records with date-derived follow-up status and linked stock evidence." />
      {!customers ? <EmptyState>No customer data loaded. Upload a customers file or reset to sample data.</EmptyState> : <>
        <div className="metric-grid metric-grid-three">
          <MetricCard label="Qualified buyers" value={customers.length} tone="info" detail="Records in the current dataset" />
          <MetricCard label="Overdue follow-ups" value={overdue.length} tone={overdue.length ? 'urgent' : 'safe'} detail={overdue.length ? `Oldest is ${Math.max(...overdue.map((customer) => daysBetween(customer.nextContactDate, referenceDate) ?? 0))} days overdue` : 'None overdue'} />
          <MetricCard label="On schedule" value={onSchedule.length} tone="safe" detail="Next-contact date is today or later" />
        </div>
        <Panel title="Buyer records" description="Expand a row to inspect fit, expected volume, contact date, and matching inventory facts.">
          <TableFrame><table className="data-table"><thead><tr><th>Buyer</th><th>Segment</th><th>Region</th><th>Product fit</th><th>Expected volume</th><th>Owner</th><th>Next contact</th><th>Status</th></tr></thead><tbody>
            {customers.map((customer) => {
              const overdueDays = daysBetween(customer.nextContactDate, referenceDate) ?? 0
              const lot = dataset.inventory.find((batch) => batch.lot === customer.matchingLot)
              const shelfLife = lot?.productType === 'packaged' && lot.date ? daysBetween(referenceDate, lot.date) : null
              const status = overdueDays > 0 ? `${overdueDays} days overdue` : 'On schedule'
              return <tr key={customer.name}>
                <td colSpan={8} className="customer-expand-cell"><details className={`customer-record ${buyer === customer.name ? 'is-targeted' : ''}`} id={`buyer-${customer.name}`} key={`${customer.name}-${buyer === customer.name}`} open={buyer === customer.name}>
                  <summary><span className="customer-main"><strong>{customer.name}</strong><small>{customer.segment}</small></span><span>{customer.region}</span><span>{customer.fit}</span><span>{customer.expectedVolume} {customer.expectedVolumeUnit} / {customer.expectedVolumePeriod}</span><span>{customer.owner}</span><span>{customer.nextContactDate}</span><span className={`status-label ${overdueDays > 0 ? 'status-urgent' : 'status-safe'}`}>{overdueDays > 0 ? '! ' : '✓ '}{status}</span></summary>
                  <div className="customer-detail">
                    <div><span className="detail-label">Matching stock</span>{lot ? <><strong>{lot.lot} · {lot.product}</strong><span>{lot.availableQuantity} {lot.unit} available · {lot.reservedQuantity} reserved · {lot.location}</span>{lot.productType === 'packaged' && <span>Expiry {lot.date ?? 'missing'} · {shelfLife === null ? 'shelf life unavailable' : `${shelfLife} days from reference date`}</span>}{lot.productType === 'green' && <span>Quality review {lot.date ?? 'missing'} · grade {lot.qualityGrade ?? 'missing'} · cupping {lot.cuppingApproved ? 'approved' : 'pending'}</span>}<Link className="record-link" to="/inventory" search={{ lot: lot.lot }}>View inventory lot {lot.lot} <span aria-hidden="true">↗</span></Link></> : <span>No matching stock record in the current dataset.</span>}</div>
                    <div><span className="detail-label">Data caveat</span><p>{customer.caveat || 'No caveat was provided in this customer dataset.'}</p></div>
                    <div><span className="detail-label">Next contact date</span><strong>{customer.nextContactDate}</strong><span>{overdueDays > 0 ? `${overdueDays} days before reference date` : 'Today or a future date relative to the reference date'}</span></div>
                  </div>
                </details></td>
              </tr>
            })}
          </tbody></table></TableFrame>
        </Panel>
      </>}
      {dataset.isSample && <p className="sample-footnote">All buyer names and records are fictional sample data.</p>}
    </div>
  )
}