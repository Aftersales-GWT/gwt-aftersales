import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

const THIS_YEAR = String(new Date().getFullYear())

export type Range = 'all' | 'overdue' | '30' | '90' | '180' | '365'

export interface TrackFilter {
  year: string
  month: string
  till: boolean
  status: 'open' | 'closed' | 'all'
  grp: string
  range: Range
  /** Card filters: on time / delayed (done vs plan or due date), overdue / upcoming (still open) */
  timing: Timing
  /** Payment Tracking: only invoices with a Targeted Payment */
  targeted: boolean
  /** One client, picked by clicking a client row on another page ('' = all) */
  client: string
}
export type Timing = 'all' | 'ontime' | 'delayed' | 'overdue' | 'upcoming'
const track = (): TrackFilter => ({ year: 'all', month: 'all', till: false, status: 'open', grp: 'all', range: 'all', timing: 'all', targeted: false, client: '' })

export const defaultFilters = {
  dashboard: { year: THIS_YEAR, month: 'all', group: 'all' },
  salesOverview: { year: THIS_YEAR, month: 'all', till: false, group: 'all', charts: true },
  rc: { period: 'all', year: THIS_YEAR, group: 'all' },
  ar: { group: 'all', status: 'all', aging: 'all', grade: 'all', sort: 'outstanding', notesOnly: false, client: '' },
  site: { month: 'all', risk: 'all', status: 'all', project: '' },
  orders: { group: 'all', year: THIS_YEAR, status: 'active', sales: 'all', sort: 'value', challengesOnly: false, client: '' },
  late: { group: 'all', min: '1', sort: 'avgDays', trend: 'all' },
  invPlan: { year: THIS_YEAR, month: 'all', till: false, group: 'all', chart: true, tag: 'all' },
  payTarget: { year: THIS_YEAR, month: 'all', till: false, group: 'all', chart: true },
  renewals: track(),
  invoiceTracking: track(),
  paymentTracking: track(),
  cashInflow: { forecast: false, focus: 'all' },
  salesHistory: { group: 'all' },
  pipeline: { stage: 'all' },
  tracker: { period: 'month', view: 'list' as 'list' | 'kanban', month: 'all', stages: [] as string[], dateField: '', client: '' },
}

export type Filters = typeof defaultFilters
export type PageKey = keyof Filters

interface FilterState {
  f: Filters
  set: <K extends PageKey>(page: K, patch: Partial<Filters[K]>) => void
  reset: (page: PageKey) => void
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      f: defaultFilters,
      set: (page, patch) => set((s) => ({ f: { ...s.f, [page]: { ...s.f[page], ...patch } } })),
      reset: (page) => set((s) => ({ f: { ...s.f, [page]: defaultFilters[page] } })),
    }),
    {
      name: 'gwt-filters-v1',
      storage: createJSONStorage(() => sessionStorage),
      merge: (persisted, current) => {
        const p = (persisted as Partial<FilterState>)?.f ?? {}
        const merged = { ...current.f } as Record<string, unknown>
        for (const k of Object.keys(current.f)) {
          merged[k] = { ...(current.f as Record<string, object>)[k], ...((p as Record<string, object>)[k] ?? {}) }
        }
        return { ...current, f: merged as Filters }
      },
    },
  ),
)

/** Hook: one page's filters plus a setter bound to that page. */
export function usePageFilters<K extends PageKey>(page: K): [Filters[K], (patch: Partial<Filters[K]>) => void, () => void] {
  const f = useFilterStore((s) => s.f[page])
  const set = useFilterStore((s) => s.set)
  const reset = useFilterStore((s) => s.reset)
  return [f, (patch) => set(page, patch), () => reset(page)]
}
