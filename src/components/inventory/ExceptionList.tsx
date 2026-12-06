import { useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
import type { DashboardIssue, InventoryBatch } from '../../model'
import { batchDaysRemaining, recommendedBatchGaps, requiredBatchGaps } from '../../rules'
import { formatDate } from '../../format'
import { dateLabel, daysLeftText } from '../../overview'
import { SeverityBadge } from '../ui'

function factGroups(batch: InventoryBatch, referenceDate: string) {
  const days = batchDaysRemaining(batch, referenceDate)
  const groups: Array<{ title: string; facts: Array<[string, string]> }> = [
    {
      title: 'Lot record',
      facts: [
        ['Product', batch.product], ['SKU', batch.sku], ['Lot', batch.lot],
        ['Product type', batch.productType === 'packaged' ? 'Packaged' : 'Green coffee'],
        ['Location', batch.location], ['Detailed location', batch.detailedInventoryLocation ?? 'Missing'],
      ],
    },
    {
      title: 'Quantities and dates',
      facts: [
        [`${dateLabel(batch)} date`, batch.date ? formatDate(batch.date) : 'Missing'],
        ['Days remaining', days === null ? 'Unavailable' : String(days)],
        ['Manufacturing date', batch.manufacturingDate ? formatDate(batch.manufacturingDate) : batch.productType === 'green' ? 'Not applicable' : 'Missing'],
        ['Available', `${batch.availableQuantity} ${batch.unit}`], ['Reserved', `${batch.reservedQuantity} ${batch.unit}`],
        ['Total recorded', `${batch.availableQuantity + batch.reservedQuantity} ${batch.unit}`],
      ],
    },
  ]
  if (batch.productType === 'green') {
    groups.push({
      title: 'Quality',
      facts: [
        ['Crop year', batch.cropYear === null ? 'Missing' : String(batch.cropYear)],
        ['Quality grade', batch.qualityGrade ?? 'Missing'],
        ['Cupping approval', batch.cuppingApproved === null ? 'Not recorded' : batch.cuppingApproved ? 'Approved' : 'Pending'],
        ['Quality sheet', batch.qualitySheet ? 'Available' : 'Missing'],
        ['Samples', batch.samplesAvailable ? 'Available' : 'Not recorded'],
      ],
    })
  }
  groups.push({
    title: 'Data completeness',
    facts: [
      ['Required data gaps', requiredBatchGaps(batch).join(', ') || 'None'],
      ['Recommended data gaps', recommendedBatchGaps(batch).join(', ') || 'None'],
    ],
  })
  const extra = Object.entries(batch.extraFields ?? {})
  if (extra.length) groups.push({ title: 'Other fields from your file', facts: extra.map(([field, value]) => [field, String(value ?? '')]) })
  return groups
}

interface ExceptionListProps {
  exceptions: DashboardIssue[]
  batches: InventoryBatch[]
  issuesByLot: Map<string, DashboardIssue[]>
  referenceDate: string
  targetLot: string | undefined
  onInspect: (lot: string) => void
}

export function ExceptionList({ exceptions, batches, issuesByLot, referenceDate, targetLot, onInspect }: ExceptionListProps) {
  useEffect(() => {
    if (!targetLot) return
    const element = document.getElementById(`lot-${targetLot}`) ?? document.getElementById(`table-${targetLot}`)
    element?.scrollIntoView?.({ block: 'center' })
  }, [targetLot])

  return (
    <div className="exception-list">
      {exceptions.map((primary) => {
        const batch = batches.find((item) => item.lot === primary.recordId)
        if (!batch) return null
        const days = batchDaysRemaining(batch, referenceDate)
        const targeted = targetLot === batch.lot
        const flagged = issuesByLot.get(batch.lot) ?? []
        return (
          <div className="exception-wrapper" key={`${batch.lot}-${targeted}`}>
          <details className={`exception-card ${targeted ? 'is-targeted' : ''}`} id={`lot-${batch.lot}`} open={targeted}>
            <summary>
              <SeverityBadge severity={primary.severity} />
              <span className="exception-main">
                <strong>{batch.product} · lot {batch.lot}</strong>
                <span className="exception-meta">
                  {batch.location} · {dateLabel(batch)}: {batch.date && days !== null ? `${formatDate(batch.date)} (${daysLeftText(days)})` : 'date missing'} · {batch.availableQuantity} {batch.unit} available · {batch.reservedQuantity} reserved
                </span>
                <span className="exception-finding">{primary.headline}</span>
              </span>
              <ChevronDown size={18} aria-hidden="true" className="exception-chevron" />
            </summary>
            <div className="exception-body">
              <div className="fact-columns">
                {factGroups(batch, referenceDate).map((group) => (
                  <section key={group.title} aria-label={group.title}>
                    <h4>{group.title}</h4>
                    <dl>{group.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                  </section>
                ))}
              </div>
              <section aria-label={`Rules that flagged ${batch.lot}`}>
                <h4>Rules that flagged this lot ({flagged.length})</h4>
                <ul className="flag-list">
                  {flagged.map((issue) => (
                    <li key={issue.id}>
                      <div className="flag-head"><SeverityBadge severity={issue.severity} /><strong>{issue.headline}</strong></div>
                      <p><span>Evidence</span> {issue.evidence}</p>
                      <p><span>Why it matters</span> {issue.whyItMatters}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </details>
          <button type="button" className="button button-subtle exception-inspect" onClick={() => onInspect(batch.lot)}>View {batch.lot}</button>
          </div>
        )
      })}
    </div>
  )
}
