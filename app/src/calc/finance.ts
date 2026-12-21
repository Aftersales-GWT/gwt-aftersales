import { GROUPS, gradeOf, hasText } from '../lib/constants'
import { addDays, toISO, todayISO, ym } from '../lib/dates'
import type { Invoice, LatePayment } from '../lib/types'
import type { Filters } from '../store/filters'

/* ── R&C Overview (Invoice & Payments) ──────────────────────────────── */
export function periodBounds(period: string, year: string): { start: string | null; end: string | null } {
  const t = new Date()
  const today = todayISO()
  let start: string | null = null
  let end: string | null = null
  if (period === 'weekly') { start = addDays(today, -7); end = today }
  else if (period === 'biweekly') { start = addDays(today, -14); end = today }
  else if (period === 'monthly') { start = toISO(new Date(t.getFullYear(), t.getMonth(), 1)); end = today }
  else if (period === 'quarterly') { start = toISO(new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1)); end = today }
  if (year !== 'all') {
    const ys = `${year}-01-01`, ye = `${year}-12-31`
    start = start && start > ys ? start : ys
    end = end && end < ye ? end : ye
  }
  return { start, end }
}
const within = (d: string | null, b: { start: string | null; end: string | null }) =>
  !!d && (!b.start || d >= b.start) && (!b.end || d <= b.end)

export interface RcLine {
  name: string
  invRaised: number
  payColl: number
  balance: number
  payDue: number
  notDue: number
  allInvoiced: number
  allCollected: number
  creditDays: number
  maxDaysOD: number
  hasOverdue: boolean
}

export function rcOverview(invoices: Invoice[], f: Filters['rc']) {
  const b = periodBounds(f.period, f.year)
  const groups = f.group === 'all' ? [...GROUPS] : [f.group]
  const out = groups.map((g) => {
    const gd = invoices.filter((r) => r.group === g)
    const invRows = gd.filter((r) => within(r.invDate, b))
    const payRows = gd.filter((r) => r.payRec > 0 && within(r.payDate, b))
    const dueRows = gd.filter((r) => r.status === 'Overdue' && r.payDue > 0)

    const line = (rows: Invoice[], name: string): RcLine => {
      const balance = rows.reduce((s, r) => s + (r.invAmt - r.payRec), 0)
      const payDue = dueRows.filter((r) => rows.includes(r)).reduce((s, r) => s + r.payDue, 0)
      return {
        name,
        invRaised: invRows.filter((r) => rows.includes(r)).reduce((s, r) => s + r.invAmt, 0),
        payColl: payRows.filter((r) => rows.includes(r)).reduce((s, r) => s + r.payRec, 0),
        balance,
        payDue,
        notDue: Math.max(0, balance - payDue),
        allInvoiced: rows.reduce((s, r) => s + r.invAmt, 0),
        allCollected: rows.reduce((s, r) => s + r.payRec, 0),
        creditDays: rows.find((r) => r.creditDays)?.creditDays ?? 30,
        maxDaysOD: Math.max(0, ...dueRows.filter((r) => rows.includes(r)).map((r) => r.daysOD)),
        hasOverdue: dueRows.some((r) => rows.includes(r)),
      }
    }

    // A client shows up if invoiced in the period, paid in the period, or currently overdue
    const names = new Set([...invRows, ...payRows, ...dueRows].map((r) => r.client).filter(Boolean))
    const clients = [...names]
      .map((cl) => line(gd.filter((r) => r.client === cl), cl))
      .sort((a, b) => b.invRaised - a.invRaised)
    return { ...line(gd, g), clients }
  })
  const sum = (k: keyof RcLine) => out.reduce((s, r) => s + (r[k] as number), 0)
  const total = {
    invRaised: sum('invRaised'), payColl: sum('payColl'), balance: sum('balance'), payDue: sum('payDue'),
    notDue: sum('notDue'), allInvoiced: sum('allInvoiced'), allCollected: sum('allCollected'),
  }
  return { groups: out, total }
}

/* ── AR & Recovery ──────────────────────────────────────────────────── */
export const AGING_BUCKETS = [
  { key: 'lt30', label: '< 30 days', test: (d: number) => d > 0 && d < 30 },
  { key: 'b30', label: '31–60 days', test: (d: number) => d > 30 && d <= 60 },
  { key: 'b60', label: '61–90 days', test: (d: number) => d > 60 && d <= 90 },
  { key: 'b90', label: '91–120 days', test: (d: number) => d > 90 && d <= 120 },
  { key: 'gt120', label: '> 120 days', test: (d: number) => d > 120 },
]

function agingMatch(d: number, v: string) {
  if (v === 'all') return true
  if (v === 'lt30') return d > 0 && d < 30
  if (v === 'cur') return d >= 0 && d <= 30
  if (v === 'b30') return d > 30 && d <= 60
  if (v === 'b60') return d > 60 && d <= 90
  if (v === 'b90') return d > 90 && d <= 120
  if (v === 'gt30') return d > 30
  if (v === 'gt60') return d > 60
  if (v === 'gt90') return d > 90
  if (v === 'gt120') return d > 120
  return true
}

export function arRecovery(invoices: Invoice[], f: Filters['ar']) {
  const grp = invoices.filter((r) => (f.group === 'all' || r.group === f.group) && (!f.client || r.client === f.client))
  const data = grp.filter((r) => {
    if (f.status !== 'all' && r.status !== f.status) return false
    if (!agingMatch(r.daysOD, f.aging)) return false
    if (f.grade !== 'all' && gradeOf(r.client) !== f.grade) return false
    if (f.notesOnly && !hasText(r.notes)) return false
    return true
  })

  const totInv = grp.reduce((s, r) => s + r.invAmt, 0)
  const totOut = grp.reduce((s, r) => s + r.payDue, 0)
  const totOD = grp.filter((r) => r.status === 'Overdue').reduce((s, r) => s + r.payDue, 0)
  const totND = grp.filter((r) => r.status === 'Not Due').reduce((s, r) => s + r.invAmt, 0)
  const tot120 = grp.filter((r) => r.daysOD > 120).reduce((s, r) => s + r.payDue, 0)
  const clientsCount = new Set(grp.map((r) => r.client)).size

  // Aging tiles respect Status + Grade but not the Aging filter itself
  const agingBase = grp.filter((r) => (f.status === 'all' || r.status === f.status) && (f.grade === 'all' || gradeOf(r.client) === f.grade))
  const aging = AGING_BUCKETS.map((b) => {
    const rows = agingBase.filter((r) => b.test(r.daysOD))
    return { ...b, amount: rows.reduce((s, r) => s + r.payDue, 0), count: rows.length }
  })

  const map = new Map<string, Invoice[]>()
  data.forEach((r) => map.set(r.client, [...(map.get(r.client) ?? []), r]))
  let clients = [...map.entries()].map(([client, rows]) => ({
    client,
    grade: gradeOf(client),
    // Settled invoices add nothing to the balance — list only open ones (or noted ones when filtering by notes)
    rows: rows.filter((r) => r.payDue !== 0 || (f.notesOnly && hasText(r.notes))).sort((a, b) =>
      f.sort === 'days' ? b.daysOD - a.daysOD : f.sort === 'client' ? 0 : b.payDue - a.payDue),
    total: rows.reduce((s, r) => s + r.payDue, 0),
    maxDays: Math.max(0, ...rows.map((r) => r.daysOD)),
    creditDays: rows[0]?.creditDays ?? 30,
  }))
  clients = clients.filter((c) => (f.notesOnly ? c.rows.length > 0 : c.total > 0))
  if (f.sort === 'outstanding') clients.sort((a, b) => b.total - a.total)
  else if (f.sort === 'days') clients.sort((a, b) => b.maxDays - a.maxDays)
  else clients.sort((a, b) => a.client.localeCompare(b.client))

  // Group chip badges: overdue invoice count per group
  const chipCounts = Object.fromEntries(
    GROUPS.map((g) => {
      const rows = invoices.filter((r) => r.group === g)
      return [g, rows.filter((r) => r.status === 'Overdue').length]
    }),
  )

  return {
    kpi: { totInv, totOut, totOD, totND, tot120, clientsCount },
    aging,
    clients,
    grand: clients.reduce((s, c) => s + c.total, 0),
    invoiceCount: clients.reduce((s, c) => s + c.rows.length, 0),
    overdueCount: data.filter((r) => r.status === 'Overdue').length,
    notDueCount: data.filter((r) => r.status === 'Not Due').length,
    chipCounts,
  }
}

/* ── Late payers ────────────────────────────────────────────────────── */
export type Trend = 'worse' | 'better' | 'stable'

export function latePayers(late: LatePayment[], f: Filters['late']) {
  const map = new Map<string, LatePayment[]>()
  late.filter((r) => f.group === 'all' || r.group === f.group).forEach((r) => map.set(r.client, [...(map.get(r.client) ?? []), r]))
  const clients = [...map.entries()]
    .filter(([, recs]) => recs.length >= +f.min)
    .map(([name, recs]) => {
      const days = recs.map((r) => r.lateDays)
      const avg = days.reduce((a, b) => a + b, 0) / days.length
      const half = Math.floor(days.length / 2)
      const first = half > 0 ? days.slice(0, half).reduce((a, b) => a + b, 0) / half : avg
      const last = half > 0 ? days.slice(-half).reduce((a, b) => a + b, 0) / half : avg
      const trend: Trend = last > first + 5 ? 'worse' : last < first - 5 ? 'better' : 'stable'
      return {
        name,
        group: recs[0].group,
        creditDays: recs[0].creditDays,
        count: recs.length,
        avg: Math.round(avg),
        max: Math.max(...days),
        trend,
        total: recs.reduce((s, r) => s + r.amt, 0),
        recent: days.slice(-8),
      }
    })
  // Trend cards/filter narrow the list; the counts on the cards stay for the whole set
  const all = clients.length
  const worsening = clients.filter((c) => c.trend === 'worse').length
  const improving = clients.filter((c) => c.trend === 'better').length
  if (f.trend !== 'all') clients.splice(0, clients.length, ...clients.filter((c) => c.trend === f.trend))
  if (f.sort === 'avgDays') clients.sort((a, b) => b.avg - a.avg)
  else if (f.sort === 'count') clients.sort((a, b) => b.count - a.count)
  else clients.sort((a, b) => b.max - a.max)
  return {
    clients,
    avgAll: clients.length ? Math.round(clients.reduce((s, c) => s + c.avg, 0) / clients.length) : 0,
    all,
    worsening,
    improving,
  }
}

/* ── Plan vs actual (Invoice Plan / Payment Target) ─────────────────── */
interface PvaClient { plan: number; actual: number; planCnt: number; actCnt: number; planMonths: Set<string>; actMonths: Set<string>; tags: Set<string> }
export interface PvaResult {
  months: { m: number; plan: number; actual: number; planCnt: number; actCnt: number }[]
  groups: { group: string; plan: number; actual: number; planCnt: number; actCnt: number; tags: Set<string>; clients: (PvaClient & { client: string })[] }[]
  total: { plan: number; actual: number; planCnt: number; actCnt: number }
}

function pvaShell() {
  const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, plan: 0, actual: 0, planCnt: 0, actCnt: 0 }))
  const groups = new Map<string, { plan: number; actual: number; planCnt: number; actCnt: number; tags: Set<string>; clients: Map<string, PvaClient> }>()
  GROUPS.forEach((g) => groups.set(g, { plan: 0, actual: 0, planCnt: 0, actCnt: 0, tags: new Set(), clients: new Map() }))
  return { months, groups }
}
function clientOf(gs: ReturnType<typeof pvaShell>['groups'], g: string, c: string): PvaClient | null {
  const G = gs.get(g)
  if (!G) return null
  if (!G.clients.has(c)) G.clients.set(c, { plan: 0, actual: 0, planCnt: 0, actCnt: 0, planMonths: new Set(), actMonths: new Set(), tags: new Set() })
  return G.clients.get(c)!
}
function finish(s: ReturnType<typeof pvaShell>): PvaResult {
  const groups = [...s.groups.entries()]
    .map(([group, G]) => ({
      group, plan: G.plan, actual: G.actual, planCnt: G.planCnt, actCnt: G.actCnt, tags: G.tags,
      clients: [...G.clients.entries()].filter(([, c]) => c.plan || c.actual).map(([client, c]) => ({ client, ...c })).sort((a, b) => a.client.localeCompare(b.client)),
    }))
    .filter((g) => g.plan || g.actual)
  const total = s.months.reduce((t, m) => ({ plan: t.plan + m.plan, actual: t.actual + m.actual, planCnt: t.planCnt + m.planCnt, actCnt: t.actCnt + m.actCnt }), { plan: 0, actual: 0, planCnt: 0, actCnt: 0 })
  return { months: s.months, groups, total }
}

type PvaF = Omit<Filters['invPlan'], 'tag'>
const periodTest = (f: PvaF) => {
  const tillMode = f.month !== 'all' && f.till
  const mo = +f.month
  const yr = +f.year
  return {
    inP: (p: { y: number; m: number } | null) => !!p && (f.year === 'all' || p.y === yr) && (f.month === 'all' || (tillMode ? p.m <= mo : p.m === mo)),
    before: (p: { y: number; m: number } | null) => !!p && f.year !== 'all' && (p.y < yr || (p.y === yr && f.month !== 'all' && !tillMode && p.m < mo)),
    after: (p: { y: number; m: number } | null) => !!p && f.year !== 'all' && (p.y > yr || (p.y === yr && f.month !== 'all' && !tillMode && p.m > mo)),
  }
}

/** Invoice Plan card filter (onplan / backlog / advance): keep only clients carrying that flag; group and total rows add up what is kept. */
export function pvaByTag(full: PvaResult, tag: string): PvaResult {
  if (tag === 'all') return full
  const sum = <T extends { plan: number; actual: number; planCnt: number; actCnt: number }>(xs: T[]) =>
    xs.reduce((t, x) => ({ plan: t.plan + x.plan, actual: t.actual + x.actual, planCnt: t.planCnt + x.planCnt, actCnt: t.actCnt + x.actCnt }), { plan: 0, actual: 0, planCnt: 0, actCnt: 0 })
  const groups = full.groups
    .map((g) => { const clients = g.clients.filter((c) => c.tags.has(tag)); return { ...g, ...sum(clients), clients } })
    .filter((g) => g.clients.length)
  return { ...full, groups, total: sum(groups) }
}

export function invoicePlan(invoices: Invoice[], f: PvaF) {
  const s = pvaShell()
  const t = periodTest(f)
  const timing = { backlog: { amt: 0, cnt: 0 }, onPlan: { amt: 0, cnt: 0 }, advance: { amt: 0, cnt: 0 }, pending: { amt: 0, cnt: 0 } }

  invoices.forEach((r) => {
    if (f.group !== 'all' && r.group !== f.group) return
    const c = clientOf(s.groups, r.group, r.client)
    const G = s.groups.get(r.group)
    const p = ym(r.invPlanDate)
    const a = ym(r.invDate)
    if (G && c && t.inP(p)) {
      s.months[p!.m - 1].plan += r.invPlan; s.months[p!.m - 1].planCnt++
      G.plan += r.invPlan; G.planCnt++
      c.plan += r.invPlan; c.planCnt++; c.planMonths.add(r.invPlanDate!.slice(0, 7))
    }
    if (G && c && t.inP(a)) {
      s.months[a!.m - 1].actual += r.invAmt; s.months[a!.m - 1].actCnt++
      G.actual += r.invAmt; G.actCnt++
      c.actual += r.invAmt; c.actCnt++; c.actMonths.add(r.invDate!.slice(0, 7))
      if (r.invAmt > 0) {
        if (t.after(p)) c.tags.add('advance')
        if (t.before(p)) c.tags.add('backlog')
        else c.tags.add('onplan')
      }
    }
    if (t.inP(a) && r.invAmt > 0) {
      const k = t.before(p) ? 'backlog' : t.after(p) ? 'advance' : 'onPlan'
      timing[k].amt += r.invAmt; timing[k].cnt++
    }
    if (t.before(p) && r.invPlan > 0 && !a) { timing.pending.amt += r.invPlan; timing.pending.cnt++ }
  })
  // A client raising backlog work isn't also "on plan"
  s.groups.forEach((G) => G.clients.forEach((c) => { if (c.tags.has('backlog')) c.tags.delete('onplan') }))
  return { ...finish(s), timing, noPlanDates: invoices.length > 0 && invoices.every((r) => !r.hasPlanDate) }
}

export function paymentTarget(invoices: Invoice[], f: Filters['payTarget']) {
  const s = pvaShell()
  const t = periodTest(f)
  invoices.forEach((r) => {
    if (f.group !== 'all' && r.group !== f.group) return
    const c = clientOf(s.groups, r.group, r.client)
    const G = s.groups.get(r.group)
    if (!G || !c) return
    const due = ym(r.payDueDate)
    if (t.inP(due)) {
      s.months[due!.m - 1].plan += r.invAmt; s.months[due!.m - 1].planCnt++
      G.plan += r.invAmt; G.planCnt++
      c.plan += r.invAmt; c.planCnt++; c.planMonths.add(r.payDueDate!.slice(0, 7))
    }
    // Collected is bucketed by due date (falls back to payment date), so an early payment counts in its own period
    const ref = due ?? ym(r.payDate)
    if (r.payRec > 0 && t.inP(ref)) {
      s.months[ref!.m - 1].actual += r.payRec; s.months[ref!.m - 1].actCnt++
      G.actual += r.payRec; G.actCnt++
      c.actual += r.payRec; c.actCnt++
      if (r.payDate) {
        c.actMonths.add(r.payDate.slice(0, 7))
        if (r.payDueDate && r.payDate < r.payDueDate) { c.tags.add('early'); G.tags.add('early') }
      }
    }
  })
  return finish(s)
}
