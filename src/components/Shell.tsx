import { Link, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useDashboardStore } from '../store'

const tabs = [
  { to: '/', label: 'Overview' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/customers', label: 'Customers' },
  { to: '/costs', label: 'Costs & Results' },
  { to: '/upload', label: 'Upload Data' },
] as const

export function Shell({ children }: Readonly<{ children: ReactNode }>) {
  const { dataset, referenceDate, setReferenceDate } = useDashboardStore()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <Link to="/" className="brand-home" aria-label="Café Apuí overview"><img className="brand-logo" src="/cafe-apui-logo.png" alt="Café Apuí Agroflorestal" /></Link>
          <div className="brand-subtitle">Inventory intelligence + sales visibility</div>
          <span className={`data-status-badge ${dataset.isSample ? 'badge-sample' : 'badge-upload'}`}>
            {dataset.isSample ? 'Sample data only' : 'Your uploaded data'}
          </span>
        </div>
        <label className="reference-date"><span>Reference date</span><input aria-label="Reference date" type="date" value={referenceDate} onChange={(event) => setReferenceDate(event.target.value)} /></label>
        <nav className="primary-tabs" aria-label="Primary navigation">
          {tabs.map((tab) => <Link key={tab.to} to={tab.to} className={`primary-tab ${pathname === tab.to ? 'is-active' : ''}`} aria-current={pathname === tab.to ? 'page' : undefined}>{tab.label}</Link>)}
        </nav>
      </header>
      <main className="main-content">{children}</main>
      <footer className="app-footer"><span>No Omie connection · No messages · No stock reservation</span><Link to="/about">About this dashboard</Link></footer>
    </div>
  )
}