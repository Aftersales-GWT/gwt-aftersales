import { create } from 'zustand'
import { deriveLatePayments, parseInvoices, parseOrders, parsePipeline, parseSiteReport } from '../lib/loaders'
import { SOURCES, fetchSheet } from '../lib/sources'
import type { HighLight, Invoice, LatePayment, Lead, LowLight, Order, SourceKey, SourceStatus } from '../lib/types'

export interface DataWarning {
  source: SourceKey
  message: string
}

interface DataState {
  invoices: Invoice[]
  orders: Order[]
  lowLights: LowLight[]
  highLights: HighLight[]
  leads: Lead[]
  late: LatePayment[]
  status: Record<SourceKey, SourceStatus>
  warnings: DataWarning[]
  loading: boolean
  lastLoaded: number | null
  load: () => Promise<void>
}

const idle: SourceStatus = { state: 'idle', rows: 0 }

export const useData = create<DataState>((set, get) => ({
  invoices: [],
  orders: [],
  lowLights: [],
  highLights: [],
  leads: [],
  late: [],
  status: { invoices: idle, sales: idle, site: idle, pipeline: idle },
  warnings: [],
  loading: false,
  lastLoaded: null,

  load: async () => {
    if (get().loading) return
    set((s) => ({
      loading: true,
      status: Object.fromEntries(
        Object.entries(s.status).map(([k, v]) => [k, { ...v, state: 'loading' }]),
      ) as DataState['status'],
    }))
    const warnings: DataWarning[] = []

    const run = async <T,>(key: SourceKey, apply: (text: string) => { rows: number; missing?: string[]; patch: T }) => {
      const src = SOURCES[key]
      try {
        const { text, via } = await fetchSheet(src.url)
        const { rows, missing, patch } = apply(text)
        if (missing?.length) {
          warnings.push({
            source: key,
            message: `${src.sheet}: column${missing.length > 1 ? 's' : ''} ${missing.map((m) => `"${m}"`).join(', ')} not found in the header row. Check the header spelling in the sheet.`,
          })
        }
        set((s) => ({ ...patch, status: { ...s.status, [key]: { state: 'ok', rows, via, loadedAt: Date.now() } } }))
      } catch (e) {
        warnings.push({ source: key, message: `${src.sheet}: could not be loaded (${(e as Error).message}).` })
        set((s) => ({ status: { ...s.status, [key]: { ...s.status[key], state: 'error', error: (e as Error).message } } }))
      }
    }

    await Promise.all([
      run('invoices', (t) => {
        const p = parseInvoices(t, SOURCES.invoices.required)
        return { rows: p.rows.length, missing: p.missing, patch: { invoices: p.rows, late: deriveLatePayments(p.rows) } }
      }),
      run('sales', (t) => {
        const p = parseOrders(t, SOURCES.sales.required)
        return { rows: p.rows.length, missing: p.missing, patch: { orders: p.rows } }
      }),
      run('site', (t) => {
        const p = parseSiteReport(t)
        return { rows: p.low.length + p.high.length, patch: { lowLights: p.low, highLights: p.high } }
      }),
      run('pipeline', (t) => {
        const p = parsePipeline(t, SOURCES.pipeline.required)
        return { rows: p.rows.length, missing: p.missing, patch: { leads: p.rows } }
      }),
    ])

    set({ loading: false, warnings, lastLoaded: Date.now() })
  },
}))
