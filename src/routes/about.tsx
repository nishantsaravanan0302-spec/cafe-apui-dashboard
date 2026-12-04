import { createFileRoute } from '@tanstack/react-router'
import { PageHeading, Panel } from '../components/ui'

export const Route = createFileRoute('/about')({
  head: () => ({ meta: [{ title: 'About this dashboard | Café Apuí' }, { name: 'description', content: 'Scope and limitations of the Café Apuí dashboard.' }] }),
  component: AboutRoute,
})

function AboutRoute() {
  return <div className="page-stack">
    <PageHeading title="About this dashboard" description="Scope, inputs, and explicit boundaries." />
    <Panel title="Why this dashboard exists">
      <p className="about-copy">Café Apuí operations information can be spread across Omie, CRM, inventory, logistics, and sales reports. This concept explores manually consolidating those reports to surface expiry, stock-by-location, customer follow-up, and route-cost evidence. Omie remains a proposed future source of truth.</p>
      <p className="about-copy">It can surface signals that inventory may be growing faster than sell-through, without asserting a conclusion when the available data is incomplete. People retain responsibility for approvals, transfers, offers, customer outreach, and negotiations.</p>
    </Panel>
    <Panel title="Data and privacy">
      <ul className="plain-list"><li>The default records are fictional and use a fixed demo date of 29 September 2026.</li><li>Uploaded CSV and XLSX files are parsed in the browser, are not sent to a server, and are not persisted.</li><li>Refreshing the page restores the original fictional sample data.</li><li>No connection to Omie or any other company system is made.</li></ul>
    </Panel>
    <Panel title="Explicitly outside scope">
      <ul className="plain-list"><li>Real Omie integration, production database, authentication, server-side processing, and company-wide deployment.</li><li>Autonomous pricing, discounts, disposal, customer outreach, stock reservations, or Omie updates.</li><li>Complete demand forecasting or automatic operational recommendations.</li></ul>
    </Panel>
  </div>
}