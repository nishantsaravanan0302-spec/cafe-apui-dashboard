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
      <p className="about-copy">The default view combines real, aggregated stock and product-sales workbook data with explicitly labeled sample lot, expiry, customer follow-up, order, route, and pilot scenarios. Real workbook data supplies product/SKU names, warehouse names, per-product quantities, and monthly merchandise totals.</p>
      <p className="about-copy">The real sales and stock reports are shown independently because they do not provide a verified shared unit, snapshot date, or lot-to-product relationship. Sample lot and CRM scenarios do not assert actual expiry risk or customer status. People retain responsibility for approvals, transfers, offers, customer outreach, and negotiations.</p>
    </Panel>
    <Panel title="Data and privacy">
      <ul className="plain-list"><li>The stock workbook does not include snapshot date, unit of measure, lot expiry/review dates, or reserved quantities. Real quantities are shown per product/location and are not summed across products.</li><li>The monthly product-sales workbook includes all invoice statuses selected in its source report, including returns and rejected/voided entries. Values are reported merchandise totals, not reconciled net revenue; negative adjustments are preserved.</li><li>Invoice-level customer identifiers are not imported into the dashboard.</li><li>Uploaded CSV and XLSX files are parsed in the browser, are not sent to a server, and are not persisted. Refreshing restores the default blended view.</li></ul>
    </Panel>
    <Panel title="Explicitly outside scope">
      <ul className="plain-list"><li>Omie integration, production database, authentication, server-side processing, and company-wide deployment.</li><li>Autonomous pricing, discounts, disposal, customer outreach, stock reservations, or Omie updates.</li><li>Lot-level expiry risk and FEFO from the real stock workbook; those views currently use sample lot assumptions.</li><li>Complete demand forecasting or automatic operational recommendations.</li></ul>
    </Panel>
  </div>
}