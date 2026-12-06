import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { sampleDataset } from './sample-data'
import { DashboardProvider } from './store'
import type { DashboardDataset } from './model'
import { ExecutiveDashboard } from './components/dashboard/ExecutiveDashboard'
import { realAndSampleDataset } from './real-data'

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

const uploaded: DashboardDataset = { ...sampleDataset, isSample: false, sales: null, customers: null, orders: null, routeCosts: null, transferAssumptions: [], pilotMeasures: null }

describe('executive overview', () => {
  it('uses the real monthly report and real stock names alongside explicitly sample-only metrics', () => {
    renderDashboard(realAndSampleDataset)
    expect(screen.getByText('Real + sample data')).toBeInTheDocument()
    expect(kpi('Reported merchandise value, latest 4 months').getByText('R$ 1.250.059,18')).toBeInTheDocument()
    expect(kpi('Reported merchandise value, latest 4 months').getByText(/all invoice statuses · not affected by slicers/)).toBeInTheDocument()
    expect(kpi('Reported merchandise value, latest 4 months').getByText(/Percentage comparison withheld: source period contains negative adjustments/)).toBeInTheDocument()
    expect(kpi('Reported merchandise value, latest 4 months').queryByText(/\+93\.2%/)).not.toBeInTheDocument()
    const reportChart = within(screen.getByRole('group', { name: 'Reported merchandise value' }))
    fireEvent.click(reportChart.getByRole('button', { name: 'View as table' }))
    expect(reportChart.getByRole('row', { name: /May 26 R\$ -806\.396,28/ })).toBeInTheDocument()
    const stockChart = within(screen.getByRole('group', { name: 'Real stock by warehouse' }))
    expect(stockChart.getByText('Real data')).toBeInTheDocument()
    fireEvent.click(stockChart.getByRole('button', { name: 'View as table' }))
    expect(stockChart.getByRole('columnheader', { name: 'Warehouse' })).toBeInTheDocument()
    expect(stockChart.getAllByText('Manaus - Navegam').length).toBeGreaterThan(0)
    expect(stockChart.getByText('Café verde Agroflorestal · CVAE-C72')).toBeInTheDocument()
    expect(kpi('Units sold (sample)').getByText('Sample')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk (sample dates)').getByText('Sample assumptions')).toBeInTheDocument()
  })

  it('shows the six key figures from sample data without the removed headline or reference date', () => {
    renderDashboard()
    expect(screen.getByRole('heading', { name: 'Executive overview', level: 1 })).toBeInTheDocument()
    expect(screen.queryByText(/Revenue is flat \(\+0.8%/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Reference date 29 Sep 2026/)).not.toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText('R$ 223.980')).toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText(/R\$ 222.240/)).toBeInTheDocument()
    expect(kpi('Units sold, last 4 weeks').getByText('247 boxes')).toBeInTheDocument()
    expect(kpi('Units sold, last 4 weeks').getByText('122 bags')).toBeInTheDocument()
    expect(kpi('Stock cover').getByText('5.9 wk boxes')).toBeInTheDocument()
    expect(kpi('Stock cover').getByText('16.7 wk bags')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('458 units')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText(/208 boxes by expiry date/)).toHaveTextContent('R$ 387.420')
    expect(kpi('Urgent batches').getByText('3')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Blocked records|Data completeness|Stock already reserved/ })).not.toBeInTheDocument()
    expect(kpi('Overdue follow-ups').getByText('2')).toBeInTheDocument()
    expect(screen.getByText('Sample data only')).toBeInTheDocument()
    expect([...document.querySelectorAll('.data-source-label')].map((badge) => badge.textContent)).toContain('Sample data')
    expect(screen.queryByText(/No Omie connection|About this dashboard/)).not.toBeInTheDocument()
  })

  it('filters every figure from a legend click and restores them with Clear filters or Escape', () => {
    renderDashboard()
    fireEvent.click(screen.getAllByRole('button', { name: /Green coffee \(bags\)/ })[0])
    expect(kpi('Urgent batches').getByText('0')).toBeInTheDocument()
    expect(kpi('Stock at expiry risk').getByText('250 units')).toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText('R$ 164.700')).toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText(/\+1.7%/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Remove filter Series: Green coffee/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(kpi('Stock at expiry risk').getByText('458 units')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: /Packaged \(boxes\)/ })[0])
    expect(kpi('Stock at expiry risk').getByText('208 units')).toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText('R$ 59.280')).toBeInTheDocument()
    expect(kpi('Revenue, last 4 weeks').getByText(/-1.6%/)).toBeInTheDocument()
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
    const tile = within(screen.getByRole('group', { name: 'How soon does stock expire?' }))
    fireEvent.click(tile.getByRole('button', { name: 'View as table' }))
    const table = tile.getByRole('table')
    expect(within(table).getByRole('row', { name: /Total 416 510/ })).toBeInTheDocument()
  })

  it('shows each location as a share of its own product type without mixing units', () => {
    renderDashboard()
    const tile = within(screen.getByRole('group', { name: 'Where is the stock?' }))
    fireEvent.click(tile.getByRole('button', { name: 'Percentage' }))
    expect(tile.getByRole('button', { name: 'Percentage' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(tile.getByRole('button', { name: 'View as table' }))
    expect(tile.getByRole('row', { name: /São Paulo DC 64.9% 0.0%/ })).toBeInTheDocument()
    expect(tile.getByRole('row', { name: /Apuí Warehouse 0.0% 60.8%/ })).toBeInTheDocument()
    expect(tile.getByRole('row', { name: /Manaus Hub 21.6% 39.2%/ })).toBeInTheDocument()
    fireEvent.click(tile.getByRole('button', { name: 'São Paulo DC' }))
    expect(screen.getByRole('button', { name: /Remove filter Chart location: São Paulo DC/ })).toBeInTheDocument()
    expect(tile.getByRole('row', { name: /São Paulo DC 64.9%/ })).toBeInTheDocument()
    fireEvent.click(tile.getByRole('button', { name: 'Quantity' }))
    expect(tile.getByRole('row', { name: /São Paulo DC 270 0/ })).toBeInTheDocument()
  })

  it('shows n/a rather than a percentage for an empty product type', () => {
    renderDashboard()
    fireEvent.change(screen.getByLabelText('Product type'), { target: { value: 'packaged' } })
    const tile = within(screen.getByRole('group', { name: 'Where is the stock?' }))
    fireEvent.click(tile.getByRole('button', { name: 'Percentage' }))
    fireEvent.click(tile.getByRole('button', { name: 'View as table' }))
    expect(tile.getByRole('row', { name: /Total 100.0% n\/a/ })).toBeInTheDocument()
    expect(tile.queryByText(/NaN|Infinity/)).not.toBeInTheDocument()
  })

  it('shows all twelve sales weeks and keeps sales unchanged by location filters', () => {
    renderDashboard()
    const tile = within(screen.getByRole('group', { name: 'Are sales growing?' }))
    expect(tile.getByText(/12-week total R\$ 678.150/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Apuí Warehouse' } })
    expect(kpi('Revenue, last 4 weeks').getByText('R$ 223.980')).toBeInTheDocument()
    fireEvent.click(tile.getByRole('button', { name: 'View as table' }))
    expect(tile.getAllByRole('row')).toHaveLength(13)
    expect(tile.getByText('29 Sep 2026')).toBeInTheDocument()
  })

  it('shows units but hides monetary figures when uploaded revenue is incomplete', () => {
    const today = new Date()
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    renderDashboard({ ...uploaded, sales: [{ date, productType: 'packaged', units: 10, netRevenue: null }] })
    expect(screen.queryByRole('heading', { name: 'Revenue, last 4 weeks' })).not.toBeInTheDocument()
    expect(kpi('Units sold, last 4 weeks').getByText('10 boxes')).toBeInTheDocument()
    expect(screen.getAllByText(/Net revenue not supplied/).length).toBeGreaterThan(0)
    expect(kpi('Stock at expiry risk').queryByText(/R\$/)).not.toBeInTheDocument()
  })

  it('lists the five top batches and expands the full issue list on request', () => {
    renderDashboard()
    const top = within(screen.getByRole('heading', { name: 'Which batches need attention first?' }).closest('section')!)
    expect(top.queryByText(/missing|blocked|data gap/i)).not.toBeInTheDocument()
    expect(top.queryByText('CA25037')).not.toBeInTheDocument()
    expect(top.getByText('CA25009')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Issues detected' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /View all issues/ }))
    expect(screen.getByRole('heading', { name: 'Issues detected' })).toBeInTheDocument()
  })

  it('shows buyers, the editable route table and pilot measures for the sample', () => {
    renderDashboard()
    expect(screen.getByText('3 qualified buyers, demand of 60 boxes per month and 52 bags per quarter')).toBeInTheDocument()
    expect(screen.getByText('3 days overdue')).toBeInTheDocument()
    expect(screen.getByText('On schedule')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Logistics route assumptions' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Freight (R$)' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Route A freight in Brazilian reais' })).toHaveValue(4600)
    expect(screen.queryByText('How do the routes compare?')).not.toBeInTheDocument()
    expect(screen.getByText('vs 6.5 h before, down 3 h (46%)')).toBeInTheDocument()
  })

  it('reads route values from the current dataset', () => {
    renderDashboard({ ...sampleDataset, routeCosts: sampleDataset.routeCosts!.map((route) => route.route === 'Route B' ? { ...route, freight: 9000 } : route) })
    expect(screen.getByRole('spinbutton', { name: 'Route B freight in Brazilian reais' })).toHaveValue(9000)
  })

  it('recalculates the route table when an input changes', () => {
    renderDashboard()
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Route A freight in Brazilian reais' }), { target: { value: '5000' } })
    expect(screen.getByText('R$ 20,00 / bag')).toBeInTheDocument()
  })

  it('shows empty states, never sample values, for uploaded data without customers, routes or pilot results', () => {
    renderDashboard(uploaded)
    expect(screen.getByText('Your uploaded data')).toBeInTheDocument()
    expect([...document.querySelectorAll('.data-source-label')].map((badge) => badge.textContent)).toContain('No data')
    expect(screen.getByText(/No customer data uploaded/)).toBeInTheDocument()
    expect(screen.getByText(/No route cost data loaded/)).toBeInTheDocument()
    expect(screen.getByText('Pilot measures are not part of uploaded data.')).toBeInTheDocument()
    expect(kpi('Overdue follow-ups').getByText('n/a')).toBeInTheDocument()
    expect(screen.queryByText('122 boxes')).not.toBeInTheDocument()
  })

  it('does not use unit cost or sample sales for uploaded inventory', () => {
    renderDashboard(uploaded)
    expect(kpi('Revenue, last 4 weeks').getAllByText('n/a').length).toBeGreaterThan(0)
    expect(kpi('Stock cover').getByText('n/a')).toBeInTheDocument()
    expect(screen.queryByText(/R\$ 678.150/)).not.toBeInTheDocument()
    expect(screen.getByText(/No sales history loaded/)).toBeInTheDocument()
    expect([...document.querySelectorAll('.data-source-label')].map((element) => element.textContent)).toContain('No data')
  })

  it('uses no action wording', () => {
    const { container } = renderDashboard()
    expect(container.textContent).not.toMatch(/\b(recommend\w*|approve|escalate|assign|you should|please|next action|take action|prototype)\b/i)
    expect(container.textContent).not.toMatch(/Sample sales, not real results\. Ageing stock moved is a separate pilot measure/)
    expect(container.textContent).not.toContain('Pilot measures · illustrative sample values, not connected to operating systems')
  })
})
