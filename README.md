<<<<<<< HEAD
# Café Apuí: Inventory Intelligence Dashboard

A fictional, browser-only dashboard for inventory exceptions, expiry/quality-review dates, FEFO analysis, buyer follow-ups, and illustrative route costs. The app does not load or use the real Excel exports in the workspace.

## Run and test

Requirements: Node.js 24+.

```sh
npm install
npm run dev
npm test
npm run lint
npm run build
```

The app uses TanStack Start file routes, React, TypeScript, Tailwind CSS, Papa Parse, and the official SheetJS 0.20.3 browser package.

## Dashboard behavior

- Opens on Overview with fictional sample data and the fixed reference date 29 September 2026.
- The persistent date field recalculates issue ages, urgency, overdue follow-ups, timeline buckets, and FEFO results from one shared reference date.
- Five primary routes: Overview, Inventory, Customers, Costs & Results, and Upload Data. About this dashboard is linked from the footer only.
- Uploads accept CSV and XLSX up to 5 MB. Files are parsed in the browser, are not sent to a server, and are not persisted; refreshing restores sample data.
- Inventory is required before optional customer, order, and route-cost data can be applied. Applying uploaded data clears the sample records rather than mixing datasets.
- Use fictional or anonymized customer data. Do not upload personal customer information to this dashboard.

## Upload schemas

The Upload Data page provides CSV templates, field mapping, validation counts, a 20-row preview, and rejected-row export. Dates accept `YYYY-MM-DD` and `DD/MM/YYYY`; slash-formatted dates are explicitly reported as day-first. Required-field, duplicate-lot, quantity, date, and product/date-type mismatches are surfaced before import. Errors reject rows; warnings are retained.

For FEFO, packaged coffee uses expiry dates; green coffee uses quality-review dates and cupping approval. Quantities retain their supplied unit. The stock-at-risk figure is explicitly a sample aggregate with boxes and bags broken out separately. FEFO checks never reserve stock or update Omie.

## Boundaries

No Omie integration, messaging, reservation, production database, authentication, server-side file processing, autonomous pricing/discount/disposal, automatic customer outreach, or complete demand forecasting is included. Uploaded data exists only in in-memory session state. The original workspace workbooks are preserved but are not imported into this prototype.
=======
# cafe-apui-dashboard
>>>>>>> 479bb920565f220d1d9899b61cacaa483995f4a1
