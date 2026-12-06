import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import Papa from 'papaparse'
import { createFileRoute } from '@tanstack/react-router'
import { AlertTriangle, Download, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react'
import { InlineNotice, PageHeading, Panel, TableFrame } from '../components/ui'
import type { CostRoute, CustomerRecord, InventoryBatch, OrderScenario, SalesRecord } from '../model'
import { aggregateSales, buildWeeks } from '../rules'
import { formatDate } from '../format'
import { formatBRL } from '../costs'
import { useDashboardStore } from '../store'
import {
  autoMapHeaders,
  parseUploadFile,
  rejectedRowsCsv,
  uploadSchemas,
  uploadTemplates,
  validateRows,
  type UploadDatasetType,
} from '../upload'

export const Route = createFileRoute('/upload')({
  head: () => ({ meta: [{ title: 'Upload data | Café Apuí' }, { name: 'description', content: 'Validate local dashboard data files.' }] }),
  component: UploadRoute,
})

function UploadRoute() {
  const { dataset, referenceDate, thresholds, applyInventory, applyCustomers, applyOrders, applyRouteCosts, applySales, resetToSample, setThreshold } = useDashboardStore()
  const [datasetType, setDatasetType] = useState<UploadDatasetType>('inventory')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const schema = uploadSchemas[datasetType]
  const validation = useMemo(() => rows.length ? validateRows(datasetType, rows, mapping, dataset.isSample ? [] : dataset.inventory, referenceDate) : null, [datasetType, rows, mapping, dataset.isSample, dataset.inventory, referenceDate])

  async function loadFile(file: File) {
    setError('')
    setNotice('')
    try {
      const parsed = await parseUploadFile(file)
      setFileName(parsed.fileName)
      setHeaders(parsed.headers)
      setRows(parsed.rows)
      setMapping(autoMapHeaders(parsed.headers, datasetType))
    } catch (caught) {
      setFileName('')
      setHeaders([])
      setRows([])
      setMapping({})
      setError(caught instanceof Error ? caught.message : 'File could not be read.')
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) void loadFile(file)
  }

  function onDropKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      fileInput.current?.click()
    }
  }

  function downloadTemplate() {
    const template = uploadTemplates[datasetType]
    const csv = Papa.unparse([template.headers, ...template.rows])
    downloadText(`${datasetType}-template.csv`, csv, 'text/csv;charset=utf-8')
  }

  function downloadRejectedRows() {
    if (!validation?.rejectedRows.length) return
    downloadText(`${datasetType}-rejected-rows.csv`, rejectedRowsCsv(validation.rejectedRows), 'text/csv;charset=utf-8')
  }

  function applyValidRows() {
    if (!validation?.validRows.length) return
    if (datasetType !== 'inventory' && (dataset.isSample || !dataset.inventory.length)) {
      setError('Inventory batches are required first. Optional datasets cannot be applied without an inventory upload.')
      return
    }
    if (datasetType === 'inventory') applyInventory(validation.validRows as InventoryBatch[])
    if (datasetType === 'customers') applyCustomers(validation.validRows as CustomerRecord[])
    if (datasetType === 'orders') applyOrders(validation.validRows as OrderScenario[])
    if (datasetType === 'routeCosts') applyRouteCosts(validation.validRows as CostRoute[])
    if (datasetType === 'sales') applySales(validation.validRows as SalesRecord[])
    setNotice(`${validation.validRows.length} valid ${datasetType} rows applied in this browser session. Rejected rows were not imported.`)
  }

  function applyThresholdValue(key: 'urgentDays' | 'riskWindowDays' | 'minimumShelfLifeDays', value: string) {
    const parsed = Number(value)
    if (Number.isFinite(parsed) && parsed >= 0) setThreshold(key, parsed)
  }

  function resetToSampleData() {
    resetToSample()
    setFileName('')
    setHeaders([])
    setRows([])
    setMapping({})
    setError('')
    setNotice('')
    if (fileInput.current) fileInput.current.value = ''
  }

  const importedCounts = [
    `Inventory lots (${dataset.isSample ? 'sample' : 'uploaded'}): ${dataset.inventory.length}`,
    `Customers (${dataset.isSample ? 'sample' : 'uploaded'}): ${dataset.customers?.length ?? 'not loaded'}`,
    `Orders (${dataset.isSample ? 'sample' : 'uploaded'}): ${dataset.orders?.length ?? 'not loaded'}`,
    `Route costs (${dataset.isSample ? 'sample' : 'uploaded'}): ${dataset.routeCosts?.length ?? 'not loaded'}`,
    `Weekly sales (${dataset.isSample ? 'sample' : 'uploaded'}): ${dataset.sales?.length ?? 'not loaded'}`,
    `Real stock report: ${dataset.realStock?.length ?? 'not loaded'} products`,
    `Reported sales: ${dataset.reportedSales?.length ?? 'not loaded'} months`,
  ]

  return (
    <div className="page-stack">
      <PageHeading title="Use your own data" description="Load fictional, anonymized, or operational data files for this browser session." />
      <InlineNotice tone="warning">Privacy: files are processed locally in this browser. Nothing is sent to a server or persisted; refreshing resets everything. Do not upload real customer personal data here.</InlineNotice>

      <Panel title="Current in-memory datasets" description={dataset.isSample && dataset.realStock?.length ? 'Real stock and product-sales reports are shown alongside clearly marked sample lot, buyer, route and pilot scenarios.' : dataset.isSample ? 'Sample data is active.' : 'Uploaded data replaces the default datasets and is not mixed with them.'}>
        <div className="dataset-counts">{importedCounts.map((count) => <span key={count}>{count}</span>)}</div>
        <button type="button" className="button button-subtle" onClick={resetToSampleData}><RotateCcw size={15} /> Reset to sample data</button>
      </Panel>

      <Panel title="Upload and validate a file" description="Maximum file size 5 MB · .csv or .xlsx · first worksheet is read">
        <div className="upload-controls">
          <label>Dataset<select value={datasetType} onChange={(event) => { setDatasetType(event.target.value as UploadDatasetType); setFileName(''); setHeaders([]); setRows([]); setMapping({}); setError(''); setNotice('') }}>
            <option value="inventory">Inventory batches (required)</option><option value="customers">Customers (optional)</option><option value="orders">Orders for FEFO (optional)</option><option value="routeCosts">Route costs (optional)</option><option value="sales">Sales history (optional)</option>
          </select></label>
          <button type="button" className="button button-subtle" onClick={downloadTemplate}><Download size={15} /> Download {datasetType} template</button>
        </div>
        <div className="template-guide"><h3>Columns in this template</h3><div className="template-fields">{schema.map((field) => <div key={field.key}><strong>{field.label}{field.required && <span className="required-mark"> · required</span>}</strong><small>{field.description}</small></div>)}</div></div>
        <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,.xlsx" aria-label="Choose a CSV or XLSX file" onChange={(event) => { const file = event.target.files?.[0]; if (file) void loadFile(file); event.currentTarget.value = '' }} />
        <div
          className={`drop-zone ${dragging ? 'drop-zone-active' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Choose or drop a CSV or XLSX file"
          onClick={() => fileInput.current?.click()}
          onKeyDown={onDropKeyDown}
          onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <FileSpreadsheet size={22} aria-hidden="true" /><strong>{fileName || 'Choose a file or drop it here'}</strong><span>CSV and XLSX · maximum 5 MB</span><span className="button button-outline"><Upload size={14} /> Browse files</span>
        </div>
        {error && <InlineNotice tone="warning"><AlertTriangle size={15} /> {error}</InlineNotice>}
        {notice && <InlineNotice>{notice}</InlineNotice>}

        {headers.length > 0 && <>
          <section className="mapping-section" aria-labelledby="mapping-title">
            <div className="subsection-heading"><div><h3 id="mapping-title">Map source columns</h3><p>Names were matched automatically where possible. Review every field before import.</p></div><span>{fileName}</span></div>
            <div className="mapping-grid">{schema.map((field) => <label key={field.key}><span>{field.label}{field.required && <b>Required</b>}</span><select value={mapping[field.key] ?? ''} onChange={(event) => setMapping((current) => ({ ...current, [field.key]: event.target.value }))}>
              <option value="">Not mapped</option>{headers.map((header) => <option value={header} key={`${field.key}-${header}`}>{header}</option>)}
            </select></label>)}</div>
          </section>

          {validation && <section className="validation-section" aria-labelledby="validation-title">
            <div className="subsection-heading"><div><h3 id="validation-title">Validation report</h3><p>{datasetType === 'sales' ? 'Errors reject rows; sales outside the 12-week window are ignored with a warning.' : 'Errors reject rows; warnings are retained and shown.'}</p></div><span>{rows.length} source rows</span></div>
            <div className="validation-counts"><ValidationCount label="Valid" count={validation.validRows.length} tone="safe" /><ValidationCount label="Warnings" count={validation.warningRows.length} tone="review" /><ValidationCount label="Rejected" count={validation.rejectedRows.length} tone="urgent" /></div>
            {validation.dateAssumptions.length > 0 && <div className="validation-messages"><strong>Date assumptions</strong>{validation.dateAssumptions.map((item) => <p key={item}>{item}</p>)}</div>}
            {validation.warningRows.length > 0 && <div className="validation-messages"><strong>Warnings</strong>{validation.warningRows.slice(0, 30).map((item, index) => <p key={`${item.rowNumber}-${index}`}>Row {item.rowNumber}: {item.message}</p>)}</div>}
            {validation.rejectedRows.length > 0 && <div className="validation-messages validation-errors"><strong>Rejected rows</strong>{validation.rejectedRows.slice(0, 30).map((item, index) => <p key={`${item.rowNumber}-${index}`}>Row {item.rowNumber}: {item.message}</p>)}<button type="button" className="button button-subtle" onClick={downloadRejectedRows}><Download size={14} /> Download rejected rows</button></div>}
            <button type="button" className="button button-primary" disabled={!validation.validRows.length} onClick={applyValidRows}>Apply data · {validation.validRows.length} valid rows</button>
          </section>}

          {datasetType === 'sales' && validation && <section className="mapping-section"><h3>Weekly sales preview</h3><TableFrame><table className="data-table"><thead><tr><th>Week ending</th><th>Boxes</th><th>Bags</th><th>Net revenue</th></tr></thead><tbody>
            {aggregateSales(validation.validRows as SalesRecord[], buildWeeks(referenceDate, 12)).map((week) => <tr key={week.end}><td>{formatDate(week.end)}</td><td>{week.packaged.units}</td><td>{week.green.units}</td><td>{week.packaged.revenue === null || week.green.revenue === null ? 'Not supplied' : formatBRL(week.packaged.revenue + week.green.revenue)}</td></tr>)}
          </tbody></table></TableFrame></section>}

          <Panel title="Parsed row preview" description={`Showing the first ${Math.min(rows.length, 20)} rows of ${rows.length}.`}>
            <TableFrame><table className="data-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>
              {rows.slice(0, 20).map((row, index) => <tr key={index}>{headers.map((header) => <td key={`${index}-${header}`}>{String(row[header] ?? '')}</td>)}</tr>)}
            </tbody></table></TableFrame>
          </Panel>
        </>}
      </Panel>

      <Panel title="Analysis thresholds" description="These values apply across Overview, Inventory, Customers, and FEFO for this session.">
        <div className="threshold-grid">
          <label>Urgent date window (days)<input type="number" min="0" value={thresholds.urgentDays} onChange={(event) => applyThresholdValue('urgentDays', event.target.value)} /></label>
          <label>Expiry-risk window (days)<input type="number" min="0" value={thresholds.riskWindowDays} onChange={(event) => applyThresholdValue('riskWindowDays', event.target.value)} /></label>
          <label>FEFO minimum shelf life (days)<input type="number" min="0" value={thresholds.minimumShelfLifeDays} onChange={(event) => applyThresholdValue('minimumShelfLifeDays', event.target.value)} /></label>
        </div>
        <p className="field-note">Threshold edits are in-memory only and reset on refresh.</p>
      </Panel>
    </div>
  )
}

function ValidationCount({ label, count, tone }: { label: string; count: number; tone: 'safe' | 'review' | 'urgent' }) {
  return <div className={`validation-count count-${tone}`}><span>{label}</span><strong>{count}</strong></div>
}

function downloadText(fileName: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}