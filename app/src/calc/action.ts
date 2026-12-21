import { MONTHS } from '../lib/constants'
import { addDays, daysUntil, monthOf, toISO, todayISO } from '../lib/dates'
import type { ISODate, Invoice, Order } from '../lib/types'
import type { TrackFilter } from '../store/filters'

export const CLOSED_CONTRACT = ['Closed', 'Cancelled', 'Renewed', 'Completed']

export function inRange(d: ISODate | null, range: TrackFilter['range']) {
  if (range === 'all') return true
  const n = daysUntil(d)
  if (n === null) return false
  if (range === 'overdue') return n < 0
  return n >= 0 && n <= +range
}

/** Year + Month (+Till) filter on one date. */
function periodOk(d: ISODate | null, f: TrackFilter) {
  if (f.year !== 'all' && (!d || d.slice(0, 4) !== f.year)) return false
  if (f.month !== 'all') {
    const m = monthOf(d)
    if (!m) return false
    const mo = +f.month
    if (f.till ? m > mo : m !== mo) return false
  }
  return true
}

/** With Till Month on, split rows into "in the selected month" and "from before it". */
export function splitTill<T>(rows: T[], f: TrackFilter, dateOf: (r: T) => ISODate | null) {
  if (!(f.till && f.month !== 'all')) return null
  const mo = +f.month
  return {
    current: rows.filter((r) => monthOf(dateOf(r)) === mo),
    before: rows.filter((r) => { const m = monthOf(dateOf(r)); return !!m && m < mo }),
  }
}

/* ── Contract renewals (AMC + O&M) ──────────────────────────────────── */
export const contractValue = (r: Order) => r.orderValTax || r.orderVal || 0

export function renewals(orders: Order[], f: TrackFilter) {
  return orders
    .filter((r) => {
      // "All" here means AMC + O&M — the only groups with renewable contracts
      if (f.grp === 'all' ? !['AMC', 'O&M'].includes(r.group) : r.group !== f.grp) return false
      if (f.client && r.client !== f.client) return false
      const closed = CLOSED_CONTRACT.includes(r.status)
      if (f.status === 'open' && closed) return false
      if (f.status === 'closed' && !closed) return false
      return periodOk(r.endDate, f) && inRange(r.endDate, f.range)
    })
    .sort((a, b) => (!a.endDate ? 1 : !b.endDate ? -1 : a.endDate.localeCompare(b.endDate)))
}

/* ── Invoice tracking ───────────────────────────────────────────────── */
export const invTrackDate = (r: Invoice) => r.invPlanDate || r.invDate

export function invoiceTracking(invoices: Invoice[], f: TrackFilter) {
  return invoices
    .filter((r) => {
      if (f.grp !== 'all' && r.group !== f.grp) return false
      if (f.client && r.client !== f.client) return false
      if (f.status === 'open' && r.invAmt > 0) return false // open = not yet invoiced
      if (f.status === 'closed' && r.invAmt === 0) return false
      if (r.invPlan === 0 && r.invAmt === 0) return false
      if (f.timing === 'ontime' && !(r.invAmt > 0 && r.invDate && r.invPlanDate && r.invDate <= r.invPlanDate)) return false
      if (f.timing === 'delayed' && !(r.invAmt > 0 && r.invDate && r.invPlanDate && r.invDate > r.invPlanDate)) return false
      const d = invTrackDate(r)
      return periodOk(d, f) && inRange(d, f.range)
    })
    .sort((a, b) => (a.invPlanDate || '9999').localeCompare(b.invPlanDate || '9999'))
}

export type InvState = 'invoiced' | 'partial' | 'overdue' | 'pending'
export function invState(r: Invoice): InvState {
  if (r.invAmt > 0 && r.invAmt >= r.invPlan) return 'invoiced'
  if (r.invAmt > 0) return 'partial'
  if (r.invPlanDate && r.invPlanDate < todayISO()) return 'overdue'
  return 'pending'
}

/* ── Payment tracking ───────────────────────────────────────────────── */
export function paymentTracking(invoices: Invoice[], f: TrackFilter) {
  return invoices
    .filter((r) => {
      if (f.grp !== 'all' && r.group !== f.grp) return false
      if (f.client && r.client !== f.client) return false
      if (r.invAmt === 0) return false
      if (f.status === 'open' && r.payDue <= 0) return false
      if (f.status === 'closed' && r.payDue > 0) return false
      if (f.targeted && !(r.tgtPmt > 0)) return false
      const overdue = !!r.payDueDate && r.payDueDate < todayISO()
      if (f.timing === 'overdue' && !(r.payDue > 0 && overdue)) return false
      if (f.timing === 'upcoming' && !(r.payDue > 0 && !overdue)) return false
      if (f.timing === 'ontime' && !(r.payRec > 0 && r.payDate && r.payDueDate && r.payDate <= r.payDueDate)) return false
      if (f.timing === 'delayed' && !(r.payRec > 0 && r.payDate && r.payDueDate && r.payDate > r.payDueDate)) return false
      // Year/Month use the plan date (same basis as Invoice Tracking); Range uses the due date
      return periodOk(invTrackDate(r), f) && inRange(r.payDueDate || r.invDate, f.range)
    })
    .sort((a, b) => {
      if (a.payDue > 0 && b.payDue > 0) return b.daysOD - a.daysOD
      return (a.payDueDate || '9999').localeCompare(b.payDueDate || '9999')
    })
}

/* ── Group → client tree for the tracking tables ────────────────────── */
export interface Tree<T> { key: string; rows: T[]; clients: { key: string; rows: T[] }[] }
export function groupTree<T extends { group: string; client: string }>(rows: T[]): Tree<T>[] {
  const g = new Map<string, Map<string, T[]>>()
  rows.forEach((r) => {
    const gk = r.group || 'Other'
    if (!g.has(gk)) g.set(gk, new Map())
    const c = g.get(gk)!
    const ck = r.client || '—'
    c.set(ck, [...(c.get(ck) ?? []), r])
  })
  return [...g.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, cm]) => ({
      key,
      rows: [...cm.values()].flat(),
      clients: [...cm.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, rs]) => ({ key: k, rows: rs })),
    }))
}

/* ── Cash inflow ────────────────────────────────────────────────────── */
export interface CashCol { label: string; sub: string; start: ISODate; end: ISODate; isPast: boolean; isCurr: boolean }

export function cashColumns(): CashCol[] {
  const t = new Date()
  const yr = t.getFullYear(), mo = t.getMonth()
  const today = todayISO()
  const mEnd = new Date(yr, mo + 1, 0).getDate()
  const cols: CashCol[] = []
  let ws = 1
  ;[7, 14, 21, mEnd].forEach((we, i) => {
    const start = toISO(new Date(yr, mo, ws)), end = toISO(new Date(yr, mo, we))
    cols.push({ label: `W${i + 1}`, sub: `${ws}–${we} ${MONTHS[mo]}`, start, end, isPast: end < today, isCurr: start <= today && today <= end })
    ws = we + 1
  })
  for (let i = 1; i <= 5; i++) {
    const d = new Date(yr, mo + i, 1)
    cols.push({ label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, sub: '', start: toISO(d), end: toISO(new Date(yr, mo + i + 1, 0)), isPast: false, isCurr: false })
  }
  return cols
}

export interface CashAmounts { overdue: number; overdueF: number; cols: number[]; colsF: number[] }
/** Cash Inflow card filter: keep groups / clients with money in that bucket (the first four columns are this month's weeks). */
export const cashFocus = (focus: string) => (n: { overdue: number; overdueF: number; cols: number[]; colsF: number[] }) => {
  const add = (a: number[], from: number, to?: number) => a.slice(from, to).reduce((x, y) => x + y, 0)
  if (focus === 'overdue') return n.overdue + n.overdueF > 0
  if (focus === 'month') return add(n.cols, 0, 4) + add(n.colsF, 0, 4) > 0
  if (focus === 'next') return add(n.cols, 4) + add(n.colsF, 4) > 0
  return true
}

export interface CashEntry { inv: string; date: ISODate; amt: number; forecast: boolean; bucket: number | 'overdue' | -1; row: Invoice }
const blank = (n: number): CashAmounts => ({ overdue: 0, overdueF: 0, cols: Array(n).fill(0), colsF: Array(n).fill(0) })

export function cashInflow(invoices: Invoice[], forecast: boolean) {
  const cols = cashColumns()
  const today = todayISO()
  const bucket = (d: ISODate): number | 'overdue' | -1 => {
    if (d < today) return 'overdue'
    const i = cols.findIndex((c) => d >= c.start && d <= c.end)
    return i
  }
  const add = (n: CashAmounts, b: number | 'overdue' | -1, amt: number, f: boolean) => {
    if (b === 'overdue') f ? (n.overdueF += amt) : (n.overdue += amt)
    else if (b >= 0) f ? (n.colsF[b] += amt) : (n.cols[b] += amt)
  }

  const groups = new Map<string, CashAmounts & { clients: Map<string, CashAmounts & { entries: CashEntry[] }> }>()
  const total = blank(cols.length)
  invoices.forEach((r) => {
    const gk = r.group || 'Other', ck = r.client || '—'
    if (!groups.has(gk)) groups.set(gk, { ...blank(cols.length), clients: new Map() })
    const G = groups.get(gk)!
    if (!G.clients.has(ck)) G.clients.set(ck, { ...blank(cols.length), entries: [] })
    const C = G.clients.get(ck)!
    const push = (date: ISODate, amt: number, f: boolean) => {
      const b = bucket(date)
      ;[G, C, total].forEach((n) => add(n, b, amt, f))
      C.entries.push({ inv: r.inv || '—', date, amt, forecast: f, bucket: b, row: r })
    }
    if (r.payDue > 0 && r.payDueDate) push(r.payDueDate, r.payDue, false)
    // Forecast: planned but not raised yet — expected on plan date + credit days
    if (forecast && r.invPlan > 0 && r.invAmt === 0 && r.invPlanDate) push(addDays(r.invPlanDate, r.creditDays || 30), r.invPlan, true)
  })

  const sumOf = (n: CashAmounts) => n.overdue + n.overdueF + n.cols.reduce((a, b) => a + b, 0) + n.colsF.reduce((a, b) => a + b, 0)
  const tree = [...groups.entries()]
    .map(([key, G]) => ({
      key, ...G, sum: sumOf(G),
      clients: [...G.clients.entries()].map(([k, C]) => ({ key: k, ...C, sum: sumOf(C) })).filter((c) => c.sum > 0).sort((a, b) => b.sum - a.sum),
    }))
    .filter((g) => g.sum > 0)
    .sort((a, b) => b.sum - a.sum)
  return { cols, tree, total, totalSum: sumOf(total) }
}

/* ── Flow cards for the tracking pages (computed with Status = All) ── */
export interface Amt { count: number; value: number }
const amt = (rows: Invoice[], v: (r: Invoice) => number): Amt => ({ count: rows.length, value: rows.reduce((s, r) => s + v(r), 0) })
const share = (a: number, b: number) => (a + b ? Math.round((a / (a + b)) * 100) : null)

/** Planned → Invoiced → Pending → On time / Delayed (invoice date vs plan date). */
export function invoiceFlow(rows: Invoice[]) {
  const invoiced = rows.filter((r) => r.invAmt > 0)
  const timed = invoiced.filter((r) => r.invDate && r.invPlanDate)
  const onTime = timed.filter((r) => r.invDate! <= r.invPlanDate!)
  const delayed = timed.filter((r) => r.invDate! > r.invPlanDate!)
  return {
    planned: amt(rows.filter((r) => r.invPlan > 0), (r) => r.invPlan),
    invoiced: amt(invoiced, (r) => r.invAmt),
    pending: amt(rows.filter((r) => r.invPlan - r.invAmt > 0), (r) => r.invPlan - r.invAmt),
    pendingLate: rows.filter((r) => r.invAmt === 0 && r.invPlanDate && r.invPlanDate < todayISO()).length,
    onTime: amt(onTime, (r) => r.invAmt),
    delayed: amt(delayed, (r) => r.invAmt),
    onTimePct: share(onTime.length, delayed.length),
  }
}

/** Invoiced → Targeted → Collected → Balance (overdue | upcoming) → On time / Delayed (payment date vs due date). */
export function paymentFlow(rows: Invoice[]) {
  const today = todayISO()
  const open = rows.filter((r) => r.payDue > 0)
  const overdue = open.filter((r) => r.payDueDate && r.payDueDate < today)
  const upcoming = open.filter((r) => !(r.payDueDate && r.payDueDate < today))
  const paid = rows.filter((r) => r.payRec > 0)
  const timed = paid.filter((r) => r.payDate && r.payDueDate)
  const onTime = timed.filter((r) => r.payDate! <= r.payDueDate!)
  const delayed = timed.filter((r) => r.payDate! > r.payDueDate!)
  return {
    invoiced: amt(rows, (r) => r.invAmt),
    targeted: amt(rows.filter((r) => r.tgtPmt > 0), (r) => r.tgtPmt),
    collected: amt(paid, (r) => r.payRec),
    balance: amt(open, (r) => r.payDue),
    overdue: amt(overdue, (r) => r.payDue),
    upcoming: amt(upcoming, (r) => r.payDue),
    onTime: amt(onTime, (r) => r.payRec),
    delayed: amt(delayed, (r) => r.payRec),
    onTimePct: share(onTime.length, delayed.length),
  }
}
