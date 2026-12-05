import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { sampleDataset } from './sample-data'
import { DashboardProvider } from './store'
import type { DashboardDataset } from './model'
import { ExecutiveDashboard } from './components/dashboard/ExecutiveDashboard'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => <a href={to} className={className}>{children}</a>,
  useNavigate: () => vi.fn(),
}))

function renderDashboard(dataset: DashboardDataset = sampleDataset) {
  return render(<DashboardProvider initialDataset={dataset}><ExecutiveDashboard /></DashboardProvider>)
}

function kpi(label: string) {
  return within(screen.getByRole('heading', { name: label, level: 3 }).closest('article')!)
}

const uploaded: DashboardDataset = { ...sampleDataset, isSample: false, customers: null, orders: null, routeCosts: null, transferAssumptions: [], pilotMeasures: null }

describe('executive overview', () => {
  it('shows the headline and the six key figures from the sample data', () => {
    renderDashboard()
    expect(screen.getByRole('heading', { name: 'Executive overview', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('3 batches expire within 30 days and 1 record is blocked by missing dates.')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('458 units')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('208 boxes by expiry date · 250 bags by quality-review date')).toBeInTheDocument()
    expect(kpi('Urgent batches').getByText('3')).toBeInTheDocument()
    expect(kpi('Blocked records').getByText(/CA25037 · 54 boxes/)).toBeInTheDocument()
    expect(kpi('Data completeness').getByText('75%')).toBeInTheDocument()
    expect(kpi('Stock already reserved').getByText('70 boxes')).toBeInTheDocument()
    expect(kpi('Stock already reserved').getByText('85 bags')).toBeInTheDocument()
    expect(kpi('Overdue follow-ups').getByText('2')).toBeInTheDocument()
    expect(screen.getByText('Sample data only')).toBeInTheDocument()
  })

  it('filters every figure from a legend click and restores them with Clear filters or Escape', () => {
    renderDashboard()
    fireEvent.click(screen.getAllByRole('button', { name: /Green coffee \(bags\)/ })[0])
    expect(kpi('Urgent batches').getByText('0')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('250 units')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Remove filter Series: Green coffee/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(kpi('Stock at expiry risk').getByText('458 units')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: /Packaged \(boxes\)/ })[0])
    expect(kpi('Stock at expiry risk').getByText('208 units')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(kpi('Stock at expiry risk').getByText('458 units')).toBeInTheDocument()
  })

  it('filters from the table alternative of a chart, which is the keyboard-accessible path', () => {
    renderDashboard()
    const tile = () => within(screen.getByRole('group', { name: 'How soon does stock expire?' }))
    fireEvent.click(tile().getByRole('button', { name: 'View as table' }))
    fireEvent.click(tile().getByRole('button', { name: '0–30 days' }))
    expect(screen.getByRole('button', { name: /Remove filter Days remaining: 0–30 days/ })).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('84 units')).toBeInTheDocument()
    expect(tile().getByRole('button', { name: '0–30 days' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('explains an empty selection and offers a way back', () => {
    renderDashboard()
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Apuí Warehouse' } })
    fireEvent.change(screen.getByLabelText('Date window'), { target: { value: '30' } })
    expect(screen.getByRole('status')).toHaveTextContent('No batches match these filters.')
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Clear filters' }))
    expect(screen.queryByText('No batches match these filters.')).not.toBeInTheDocument()
  })

  it('offers each chart as a table with totals', () => {
    renderDashboard()
    fireEvent.click(screen.getAllByRole('button', { name: 'View as table' })[0])
    const table = within(screen.getByRole('group', { name: 'How soon does stock expire?' })).getByRole('table')
    expect(within(table).getByRole('row', { name: /Total 416 510/ })).toBeInTheDocument()
  })

  it('lists the five top batches and expands the full issue list on request', () => {
    renderDashboard()
    const top = within(screen.getByRole('heading', { name: 'Which batches need attention first?' }).closest('section')!)
    expect(top.getAllByRole('link').map((link) => link.textContent)).toEqual(['CA25037', 'CA25009', 'CA25031', 'CA25014', 'GC26007'])
    expect(screen.queryByRole('heading', { name: 'Issues detected' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /View all issues/ }))
    expect(screen.getByRole('heading', { name: 'Issues detected' })).toBeInTheDocument()
  })

  it('summarises buyers, routes and pilot measures for the sample', () => {
    renderDashboard()
    expect(screen.getByText('3 qualified buyers, demand of 60 boxes per month and 52 bags per quarter')).toBeInTheDocument()
    expect(screen.getByText('3 days overdue')).toBeInTheDocument()
    expect(screen.getByText('On schedule')).toBeInTheDocument()
    expect(screen.getByText('Route B has the lower cost per bag, with more handling steps and longer transit.')).toBeInTheDocument()
    expect(screen.getByText('vs 6.5 h before, down 3 h (46%)')).toBeInTheDocument()
  })

  it('reads route values from the dataset, so edits on Costs change the tile', () => {
    renderDashboard({ ...sampleDataset, routeCosts: sampleDataset.routeCosts!.map((route) => route.route === 'Route B' ? { ...route, freight: 9000 } : route) })
    expect(screen.queryByText(/has the lower cost per bag/)).not.toBeInTheDocument()
    expect(screen.getByText(/no route is ranked/)).toBeInTheDocument()
  })

  it('shows empty states, never sample values, for uploaded data without customers, routes or pilot results', () => {
    renderDashboard(uploaded)
    expect(screen.getByText('Your uploaded data')).toBeInTheDocument()
    expect(screen.getByText(/No customer data uploaded/)).toBeInTheDocument()
    expect(screen.getByText(/No route cost data uploaded/)).toBeInTheDocument()
    expect(screen.getByText('Pilot measures are not part of uploaded data.')).toBeInTheDocument()
    expect(kpi('Overdue follow-ups').getByText('n/a')).toBeInTheDocument()
    expect(screen.queryByText('122 boxes')).not.toBeInTheDocument()
  })

  it('adds an inventory value figure only when unit cost was uploaded', () => {
    renderDashboard(uploaded)
    expect(screen.queryByRole('heading', { name: 'Inventory value at risk' })).not.toBeInTheDocument()
    cleanupAndRender({ ...uploaded, inventory: uploaded.inventory.map((batch) => ({ ...batch, unitCost: 10 })) })
    expect(screen.getByRole('heading', { name: 'Inventory value at risk' })).toBeInTheDocument()
  })

  it('uses no action wording', () => {
    const { container } = renderDashboard()
    expect(container.textContent).not.toMatch(/\b(recommend\w*|approve|escalate|assign|you should|please|next action|take action|prototype)\b/i)
  })
})

function cleanupAndRender(dataset: DashboardDataset) {
  document.body.innerHTML = ''
  renderDashboard(dataset)
}
