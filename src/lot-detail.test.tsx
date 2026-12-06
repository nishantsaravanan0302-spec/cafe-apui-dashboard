import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LotDetail } from './components/inventory/LotDetail'
import type { DashboardIssue } from './model'
import { deriveDashboard } from './rules'
import { sampleDataset, SAMPLE_REFERENCE_DATE } from './sample-data'
import { defaultThresholds } from './store'

const issues = deriveDashboard(sampleDataset, SAMPLE_REFERENCE_DATE, defaultThresholds).issues
const issuesByLot = new Map<string, DashboardIssue[]>()
for (const issue of issues.filter((item) => item.recordKind === 'inventory')) {
  issuesByLot.set(issue.recordId, [...(issuesByLot.get(issue.recordId) ?? []), issue])
}
const batch = sampleDataset.inventory.find((item) => item.lot === 'CA25018')!

function renderLot(sales = sampleDataset.sales) {
  return render(<LotDetail batch={batch} batches={sampleDataset.inventory} issuesByLot={issuesByLot} sales={sales} isSample={sales !== null} referenceDate={SAMPLE_REFERENCE_DATE} thresholds={defaultThresholds} onBack={vi.fn()} />)
}

describe('inventory lot metrics', () => {
  it('opens a metric comparison, sorts the table and closes with Escape', () => {
    renderLot()
    const trigger = screen.getByRole('button', { name: /Available stock: 100 boxes/ })
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Available stock' })
    expect(dialog).toHaveFocus()
    expect(within(dialog).getByText(/Comparing lots measured in boxes/)).toBeInTheDocument()
    expect(within(dialog).getByRole('row', { name: /CA25018/ })).toHaveTextContent('100 boxes')
    expect(within(dialog).queryByText('GC26007')).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: /Lot/ }))
    expect(within(dialog).getByRole('columnheader', { name: /Lot/ })).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('keeps expiry dates and quality-review dates separate', () => {
    renderLot()
    fireEvent.click(screen.getByRole('button', { name: /Days remaining/ }))
    const dialog = screen.getByRole('dialog', { name: 'Days remaining' })
    expect(within(dialog).getByText('Comparing expiry dates only.')).toBeInTheDocument()
    expect(within(dialog).queryByText('GC26007')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Export CSV/ })).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close metric detail' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('uses sales-derived value only when sales are available, without inventing forecasts', () => {
    renderLot(null)
    expect(screen.queryByRole('button', { name: /Stock value at risk/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/forecast|expected waste|supplier lead time/i)).not.toBeInTheDocument()
  })

  it('shows sample value at risk with its source clearly labelled', () => {
    renderLot()
    const value = screen.getByRole('button', { name: /Stock value at risk/ })
    expect(value).toHaveTextContent('R$ 24.000')
    expect(value).toHaveTextContent('Sample sales, not real results')
    fireEvent.click(value)
    expect(screen.getByRole('dialog')).toHaveTextContent('Sample sales, not real results')
  })

  it('opens and closes every available metric', () => {
    renderLot()
    for (const label of ['Recorded on-hand', 'Days remaining', 'Available stock', 'Reserved stock', 'Rule findings', 'Stock value at risk']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}:`) }))
      const dialog = screen.getByRole('dialog', { name: label })
      expect(within(dialog).getByRole('table')).toBeInTheDocument()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close metric detail' }))
    }
  })

  it('does not present a blocked lot as having zero value at risk', () => {
    const blocked = sampleDataset.inventory.find((item) => item.lot === 'CA25037')!
    render(<LotDetail batch={blocked} batches={sampleDataset.inventory} issuesByLot={issuesByLot} sales={sampleDataset.sales} isSample referenceDate={SAMPLE_REFERENCE_DATE} thresholds={defaultThresholds} onBack={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Stock value at risk/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Days remaining: Unavailable/ })).toBeInTheDocument()
  })
})