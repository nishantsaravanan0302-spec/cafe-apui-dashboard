import type { ReactNode } from 'react'
import { StatusChip, type ChipTone } from '../ui'

interface KpiCardProps {
  label: string
  value: ReactNode
  context?: ReactNode
  status: { tone: ChipTone; label: string }
}

export function KpiCard({ label, value, context, status }: KpiCardProps) {
  return (
    <article className={`kpi-card kpi-${status.tone}`}>
      <h3 className="kpi-label">{label}</h3>
      <div className="kpi-value">{value}</div>
      {context !== undefined && <p className="kpi-context">{context}</p>}
      <StatusChip tone={status.tone}>{status.label}</StatusChip>
    </article>
  )
}
