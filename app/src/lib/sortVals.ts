/* Sort values for each sortable table, shared by the pages and the PPT export
   so a slide is in the same order as the table on screen. */
import type { SortState } from '../store/sorts'
import { delayDays } from '../calc/orders'
import { invState } from '../calc/action'
import type { HighLight, Invoice, Lead, LowLight, Order } from './types'

export type SortVal = string | number | null | undefined

/** Sort a copy of `rows` by the active column; blanks always go last. */
export function sortRows<T>(rows: T[], s: SortState, get: (r: T, key: string) => SortVal): T[] {
  if (!s) return rows
  const m = s.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const x = get(a, s.key), y = get(b, s.key)
    const ex = x === null || x === undefined || x === '', ey = y === null || y === undefined || y === ''
    if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * m
  })
}

/** Group / client value from its rows: amounts add up, dates and text take the earliest. */
export function aggVal<T>(rows: T[], v?: (r: T) => SortVal): SortVal {
  if (!v) return null
  const vs = rows.map(v).filter((x) => x !== null && x !== undefined && x !== '')
  if (!vs.length) return null
  return typeof vs[0] === 'number' ? (vs as number[]).reduce((a, b) => a + b, 0) : (vs as string[]).sort()[0]
}

const pick = (m: Record<string, SortVal>, k: string) => m[k]
const isoOrNull = (x: string) => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null)

/* Invoice / Payment Tracking tree columns (keys are column positions) */
export const invStateLabel = (r: Invoice) => ({ invoiced: 'Invoiced', partial: 'Partial', overdue: 'Overdue', pending: 'Pending' })[invState(r)]
export const invGap = (r: Invoice) => Math.max(0, r.invPlan - r.invAmt)
export const INV_COL_VALS: ((r: Invoice) => SortVal)[] = [(r) => r.invPlanDate, (r) => r.invPlan, (r) => r.invDate, (r) => r.invAmt, invGap, invStateLabel]
export const PAY_COL_VALS: ((r: Invoice) => SortVal)[] = [(r) => r.invDate, (r) => r.invAmt, (r) => r.payDueDate, (r) => r.payRec, (r) => r.payDue, (r) => r.status]
export const treeLineVal = (cols: ((r: Invoice) => SortVal)[]) => (r: Invoice, k: string) => (k === 'label' ? r.inv || r.project : cols[+k]?.(r))
export const treeNodeVal = (cols: ((r: Invoice) => SortVal)[]) => (n: { key: string; rows: Invoice[] }, k: string) => (k === 'label' ? n.key : aggVal(n.rows, cols[+k]))

/* Cash inflow: overdue, c0…cN (week / month columns), total */
export type CashNode = { overdue: number; overdueF: number; cols: number[]; colsF: number[]; sum: number }
export const cashVal = (n: CashNode & { key: string }, k: string): SortVal =>
  k === 'label' ? n.key : k === 'overdue' ? n.overdue + n.overdueF : k === 'total' ? n.sum : n.cols[+k.slice(1)] + n.colsF[+k.slice(1)]

/* Renewals / dashboard orders / order status */
export const renewalVal = (r: Order, k: string, value: (r: Order) => number) =>
  pick({ client: r.client, proj: r.proj, group: r.group, start: r.startDate, end: r.endDate, value: value(r), status: r.status }, k)
export const dashOrderVal = (r: Order, k: string) =>
  pick({ client: r.client, proj: r.proj, group: r.group, status: r.status, end: r.endDate, delay: delayDays(r), value: r.orderValTax }, k)
export const orderVal = (r: Order, k: string) =>
  pick({ proj: r.proj, group: r.group, status: r.status, sales: r.salesPerson, start: r.startDate, end: r.endDate, pct: r.complPct, delay: delayDays(r), value: r.orderValTax }, k)
/** Order Status client groups: name, total value, otherwise their first order in the sorted order */
export const orderClientVal = (s: SortState) => (c: { client: string; total: number; orders: Order[] }, k: string) =>
  k === 'proj' ? c.client : k === 'value' ? c.total : orderVal(sortRows(c.orders, s, orderVal)[0], k)

/* Site report */
const RISK: Record<string, number> = { high: 3, medium: 2, low: 1 }
export const lowLightVal = (r: LowLight, k: string) =>
  pick({ project: r.project, date: isoOrNull(r.date), desc: r.desc, risk: RISK[(r.risk || '').toLowerCase()] ?? null, solution: r.solution, closed: isoOrNull(r.solDate), status: r.status }, k)
export const highLightVal = (r: HighLight, k: string) => pick({ project: r.project, date: isoOrNull(r.date), desc: r.desc }, k)

/* Finance */
export type RcLine = { name: string; invRaised: number; payColl: number; balance: number; payDue: number; notDue: number; maxDaysOD: number }
export const rcVal = (x: RcLine, k: string): SortVal => (k === 'name' ? x.name : x[k as Exclude<keyof RcLine, 'name'>])
export const arClientVal = (c: { client: string; grade: string; total: number; maxDays: number; rows: Invoice[] }, k: string) =>
  pick({ client: c.client, grade: c.grade === '–' ? null : c.grade, invoiced: c.rows.reduce((a, r) => a + r.invAmt, 0), total: c.total, days: c.maxDays }, k)
export const arRowVal = (r: Invoice, k: string) =>
  pick({ client: r.inv, invDate: r.invDate, dueDate: r.payDueDate, invoiced: r.invAmt, total: r.payDue, days: r.daysOD }, k)
export const lateVal = (c: { name: string; group: string; count: number; avg: number; max: number; trend: string; total: number }, k: string) =>
  pick({ name: c.name, group: c.group, count: c.count, avg: c.avg, max: c.max, risk: c.avg, trend: c.trend, total: c.total }, k)
type PvaLine = { plan: number; actual: number; planCnt: number; actCnt: number }
export const pvaVal = (x: PvaLine, k: string, name: string): SortVal =>
  k === 'name' ? name : k === 'var' ? x.actual - x.plan : k === 'ach' ? (x.plan ? x.actual / x.plan : null) : x[k as keyof PvaLine]

/* Sales */
export const salesGroupVal = (g: { group: string; received: number; orderVal: number; invPlan: number; avgMonthly: number; invRaised: number }, k: string) =>
  k === 'name' ? g.group : k === 'pct' ? (g.invPlan ? g.invRaised / g.invPlan : null) : pick({ received: g.received, orderVal: g.orderVal, invPlan: g.invPlan, avgMonthly: g.avgMonthly, invRaised: g.invRaised }, k)
export const salesClientVal = (c: { client: string; count: number; value: number }, k: string) => pick({ name: c.client, received: c.count, orderVal: c.value }, k) ?? null
/** Sales History: keys are "<year index>:count|value|invoiced" */
export const historyVal = (name: string, ys: { count: number; value: number; invoiced: number }[], k: string): SortVal => {
  if (k === 'name') return name
  const [i, f] = k.split(':')
  return ys[+i]?.[f as 'count' | 'value' | 'invoiced'] ?? null
}
export const jobVal = (j: Lead, k: string, stage: (s: string) => string) =>
  pick({ job: j.jobNum, date: j.date, scope: j.scope, group: j.group, amount: j.amount, stage: stage(j.status) }, k)
export const leadVal = (r: Lead, k: string) =>
  pick({ client: r.client, job: r.jobNum, scope: r.scope, planned: r.svPlanned, done: r.svCompleted, proposal: r.proposalDate, amount: r.amount, remarks: r.remarks }, k)
