# Café Apuí: Inventory Intelligence Dashboard

A browser-only dashboard combining real workbook summaries with clearly labeled sample scenarios. The real stock and product-sales extracts retain actual product/SKU names, warehouse names, source quantities and monthly merchandise totals.

## Run and test

Requirements: Node.js 24+.

```sh
npm install
npm run refresh:real-data
npm run dev
npm test
npm run lint
npm run build
```

The app uses TanStack Start file routes, React, TypeScript, Tailwind CSS, Papa Parse, and the official SheetJS 0.20.3 browser package.

## Dashboard behavior

- Opens on Overview with real stock/sales summaries plus sample lot-level, customer, route and pilot scenarios.
- The real sales report is monthly. It uses `Total de Mercadoria` as reported and preserves negative adjustments; it is not presented as reconciled net revenue.
- The real inventory extract has product/SKU names, warehouse names and per-product location quantities. It has no snapshot date, unit of measure, lot dates or reserved quantities; values are not summed across products.
- Lot-level expiry/quality-review dates, reservations, FEFO scenarios, buyer follow-ups, routes and pilot measures are sample-only.
- Uploads accept CSV and XLSX up to 5 MB. Files are parsed in the browser, are not sent to a server, and are not persisted; refreshing restores the default blended data.
- Applying an upload clears the default real-plus-sample dataset before using the uploaded dataset. Inventory is required before optional customer, order, route-cost and sales uploads.
- Use fictional or anonymized customer data. Do not upload personal customer information to this dashboard.

## Upload schemas

The Upload Data page provides CSV templates, field mapping, validation counts, a 20-row preview, and rejected-row export. Dates accept `YYYY-MM-DD` and `DD/MM/YYYY`; slash-formatted dates are explicitly reported as day-first. Required-field, duplicate-lot, quantity, date, and product/date-type mismatches are surfaced before import. Errors reject rows; warnings are retained.

The source reports are tracked in the workspace. `npm run refresh:real-data` regenerates a curated summary containing no invoice-level customer identifiers. The monthly product-sales report filter includes authorized, returned, partially returned, rejected, denied and voided statuses; negative values are preserved. The real stock snapshot does not contain units, batch expiry dates or reservations.

In the sample FEFO analysis, packaged coffee uses expiry dates and green coffee uses quality-review dates and cupping approval. The sample stock-at-risk figure is a mixed-unit aggregate with boxes and bags shown separately. FEFO checks never reserve stock or update Omie.

## Boundaries

No Omie integration, production database, authentication, server-side file processing, autonomous pricing/discount/disposal, automatic customer outreach, or complete demand forecasting is included. Uploaded data exists only in in-memory session state.
