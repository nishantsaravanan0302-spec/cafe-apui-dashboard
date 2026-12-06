import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DashboardProvider, useDashboardStore } from './store'

function StoreProbe() {
  const { dataset, referenceDate, applyInventory, resetToSample } = useDashboardStore()
  return <div>
    <output data-testid="badge">{dataset.realStock?.length && dataset.isSample ? 'real+sample' : dataset.isSample ? 'sample' : 'uploaded'}</output>
    <output data-testid="customers">{dataset.customers?.length ?? 'empty'}</output>
    <output data-testid="sales">{dataset.sales?.length ?? 'empty'}</output>
    <output data-testid="real-stock">{dataset.realStock?.length ?? 'empty'}</output>
    <output data-testid="reported-sales">{dataset.reportedSales?.length ?? 'empty'}</output>
    <output data-testid="reference-date">{referenceDate}</output>
    <button onClick={() => applyInventory([])}>Apply uploaded inventory</button>
    <button onClick={resetToSample}>Reset sample</button>
  </div>
}

describe('in-memory dashboard data store', () => {
  it('replaces every sample dataset when uploaded data is applied', () => {
    render(<DashboardProvider><StoreProbe /></DashboardProvider>)
    expect(screen.getByTestId('badge')).toHaveTextContent('real+sample')
    expect(screen.getByTestId('customers')).toHaveTextContent('3')
    expect(screen.getByTestId('real-stock')).toHaveTextContent('51')
    expect(screen.getByTestId('reported-sales')).toHaveTextContent('29')

    fireEvent.click(screen.getByRole('button', { name: 'Apply uploaded inventory' }))

    expect(screen.getByTestId('badge')).toHaveTextContent('uploaded')
    expect(screen.getByTestId('customers')).toHaveTextContent('empty')
    expect(screen.getByTestId('sales')).toHaveTextContent('empty')
    expect(screen.getByTestId('real-stock')).toHaveTextContent('empty')
    expect(screen.getByTestId('reported-sales')).toHaveTextContent('empty')
    expect(screen.getByTestId('reference-date')).not.toHaveTextContent('2026-09-29')
  })

  it('resets every dataset and the reference date to the fictional sample', () => {
    render(<DashboardProvider><StoreProbe /></DashboardProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Apply uploaded inventory' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset sample' }))

    expect(screen.getByTestId('badge')).toHaveTextContent('sample')
    expect(screen.getByTestId('customers')).toHaveTextContent('3')
    expect(screen.getByTestId('real-stock')).toHaveTextContent('empty')
    expect(screen.getByTestId('reported-sales')).toHaveTextContent('empty')
    expect(screen.getByTestId('reference-date')).toHaveTextContent('2026-09-29')
  })
})