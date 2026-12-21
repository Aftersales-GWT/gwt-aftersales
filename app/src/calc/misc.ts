import { GROUPS } from '../lib/constants'
import { daysBetween, monthOf, toISO, todayISO } from '../lib/dates'
import type { HighLight, Invoice, Lead, LowLight, Order } from '../lib/types'
import type { Filters } from '../store/filters'
import { delayDays } from './orders'

const CLOSED_ORDER = ['Closed', 'Cancelled']

/* ── Dashboard ──────────────────────────────────────────────────────── */
export const DASH_AGING = [
  { label: 'Current (0–30d)', min: 0, max: 30 },
  { label: '31–60 days', min: 31, max: 60 },
  { label: '61–90 days', min: 61, max: 90 },
  { label: '91–120 days', min: 91, max: 120 },
  { label: '> 120 days', min: 121, max: Infinity },
]

export function dashboard(invoices: Invoice[], orders: Order[], f: Filters['dashboard']) {
  const invF = invoices.filter((r) => {
    if (f.group !== 'all' && r.group !== f.group) return false
    const d = r.invDate || r.invPlanDate
    if (f.year !== 'all' && d && !d.startsWith(f.year)) return false
    if (f.month !== 'all' && d && monthOf(d) !== +f.month) return false
    return true
  })
  const salesF = orders.filter((r) => {
    if (f.group !== 'all' && r.group !== f.group) return false
    if (f.year !== 'all') {
      const y = r.salesYear || (r.startDate ? +r.startDate.slice(0, 4) : 0)
      if (y && String(y) !== f.year) return false
    }
    return true
  })

  const sum = (rows: Invoice[], k: 'invAmt' | 'payRec' | 'payDue' | 'invPlan') => rows.reduce((s, r) => s + r[k], 0)
  const totalInv = sum(invF, 'invAmt')
  const totalColl = sum(invF, 'payRec')
  const totalOut = sum(invF, 'payDue')
  const od30 = sum(invF.filter((r) => r.daysOD > 30 && r.payDue > 0), 'payDue')
  const planTotal = sum(invF, 'invPlan')
  const open = salesF.filter((r) => !CLOSED_ORDER.includes(r.status))
  const delayed = salesF.filter((r) => !CLOSED_ORDER.includes(r.status) && (delayDays(r) ?? 0) > 0)

  const kpi = {
    totalInv, totalColl, totalOut, od30,
    invCount: invF.filter((r) => r.invAmt > 0).length,
    openInvCount: invF.filter((r) => r.payDue > 0).length,
    collRate: totalInv > 0 ? Math.round((totalColl / totalInv) * 100) : 0,
    odPct: totalOut > 0 ? Math.round((od30 / totalOut) * 100) : 0,
    openOrders: open.length,
    delayed: delayed.length,
    invAch: planTotal > 0 ? Math.round((totalInv / planTotal) * 100) : null,
  }

  // Monthly plan vs actual for the selected (or current) year — group filter only
  const year = f.year !== 'all' ? f.year : String(new Date().getFullYear())
  const monthly = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, invPlan: 0, invAct: 0, payTgt: 0, payAct: 0 }))
  const slot = (d: string | null) => (d && d.startsWith(year) ? monthly[+d.slice(5, 7) - 1] : null)
  invoices.filter((r) => f.group === 'all' || r.group === f.group).forEach((r) => {
    if (r.invPlan > 0) { const s = slot(r.invPlanDate); if (s) s.invPlan += r.invPlan }
    if (r.invAmt > 0) { const s = slot(r.invDate); if (s) s.invAct += r.invAmt }
    if (r.tgtPmt > 0) { const s = slot(r.tgtDate); if (s) s.payTgt += r.tgtPmt }
    if (r.payRec > 0) { const s = slot(r.payDate); if (s) s.payAct += r.payRec }
  })

  const openInv = invF.filter((r) => r.payDue > 0)
  const totalOpen = sum(openInv, 'payDue')
  const aging = DASH_AGING.map((b) => {
    const rows = openInv.filter((r) => r.daysOD >= b.min && r.daysOD <= b.max)
    const amt = sum(rows, 'payDue')
    return { ...b, amt, count: rows.length, pct: totalOpen > 0 ? Math.round((amt / totalOpen) * 100) : 0 }
  })

  const lp = new Map<string, { name: string; amt: number; maxDays: number }>()
  invF.filter((r) => r.payDue > 0 && r.daysOD > 0).forEach((r) => {
    const c = lp.get(r.client) ?? { name: r.client, amt: 0, maxDays: 0 }
    c.amt += r.payDue
    c.maxDays = Math.max(c.maxDays, r.daysOD)
    lp.set(r.client, c)
  })
  const topLate = [...lp.values()].sort((a, b) => b.amt - a.amt).slice(0, 7)

  const arByGroup = GROUPS.map((g) => ({ group: g, amt: sum(openInv.filter((r) => r.group === g), 'payDue') }))
    .filter((x) => x.amt > 0)
    .sort((a, b) => b.amt - a.amt)

  const pipeline = [
    { label: 'Open orders', value: open.length },
    { label: 'In progress', value: salesF.filter((r) => r.status === 'In Progress').length },
    { label: 'Pending payment', value: salesF.filter((r) => ['Payment', 'Pending Payment', 'Pending payment'].includes(r.status)).length },
    { label: 'Closed', value: salesF.filter((r) => r.status === 'Closed').length },
    { label: 'Delayed', value: delayed.length },
  ]

  const orderRows = [...salesF].sort((a, b) => (delayDays(b) ?? 0) - (delayDays(a) ?? 0))

  return { kpi, year, monthly, aging, totalOpen, topLate, arByGroup, pipeline, orderRows, orderCount: salesF.length }
}

/* ── Site report ────────────────────────────────────────────────────── */
export const SITE_DONE = ['done', 'resolved', 'closed', 'completed']
export const isSiteDone = (s: string) => SITE_DONE.includes((s || '').toLowerCase())

const siteMonth = (d: string, month: string) => month === 'all' || monthOf(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null) === +month

export function siteReport(low: LowLight[], high: HighLight[], f: Filters['site']) {
  const proj = (r: { project: string }) => !f.project || r.project.trim() === f.project
  const ll = low.filter((r) => {
    if (!siteMonth(r.date, f.month)) return false
    if (!proj(r)) return false
    if (f.risk !== 'all' && (r.risk || '').toLowerCase() !== f.risk.toLowerCase()) return false
    if (f.status !== 'all') {
      const rs = (r.status || '').toLowerCase(), fs = f.status.toLowerCase()
      // 'Open' = anything not yet done (same rule as the Open items card); 'Done' includes resolved/closed/completed
      if (fs === 'open' ? isSiteDone(rs) : rs !== fs && !(fs === 'done' && isSiteDone(rs))) return false
    }
    return true
  })
  const hl = high.filter((r) => siteMonth(r.date, f.month) && proj(r))
  return {
    ll, hl,
    kpi: {
      open: ll.filter((r) => !isSiteDone(r.status)).length,
      high: ll.filter((r) => (r.risk || '').toLowerCase() === 'high').length,
      resolved: ll.filter((r) => isSiteDone(r.status)).length,
    },
  }
}

/* ── Field tracker ──────────────────────────────────────────────────── */
export const TRACKER_STAGES = [
  { key: 'Site Visit Planned', label: 'Visit planned' },
  { key: 'Visit Completed', label: 'Visit completed' },
  { key: 'Report Submitted', label: 'Report submitted' },
  { key: 'Under Proposal', label: 'Under proposal' },
  { key: 'Quote Submitted', label: 'Quote submitted' },
  { key: 'Client Review', label: 'Client review' },
  { key: 'Won', label: 'Won' },
  { key: 'Lost', label: 'Lost' },
] as const

export const TRACKER_PERIODS = [
  { k: 'today', l: 'Today' }, { k: 'week', l: 'This week' }, { k: 'month', l: 'This month' },
  { k: 'qtr', l: 'Quarter' }, { k: 'year', l: 'This year' }, { k: 'all', l: 'All time' },
]

function trackerRange(p: string): { s: string; e: string } | null {
  const s = new Date()
  if (p === 'week') s.setDate(s.getDate() - s.getDay())
  else if (p === 'month') s.setDate(1)
  else if (p === 'qtr') s.setMonth(Math.floor(s.getMonth() / 3) * 3, 1)
  else if (p === 'year') s.setMonth(0, 1)
  else if (p !== 'today') return null
  return { s: toISO(s), e: todayISO() }
}

/** The sheet status lags: "Site Visit Planned" with an SV Done date is really "Visit Completed". */
export function effStage(r: Lead): string {
  const s = (r.status || '').trim()
  return s === 'Site Visit Planned' && r.svCompleted ? 'Visit Completed' : s
}
const since = (d: string | null) => (d ? daysBetween(d, todayISO()) : null)

export function overdueFlag(r: Lead): { text: string; urgent: boolean } | null {
  const s = effStage(r)
  if (s === 'Site Visit Planned') { const d = since(r.svPlanned); return d && d > 0 ? { text: `Visit overdue ${d}d`, urgent: false } : null }
  if (s === 'Visit Completed') { const d = since(r.svCompleted); return d && d > 3 && !r.reportDate ? { text: `Report pending ${d}d`, urgent: false } : null }
  if (s === 'Under Proposal' || s === 'Quote Submitted') { const d = since(r.proposalDate || r.date); return d && d > 7 ? { text: `Follow up ${d}d`, urgent: false } : null }
  if (s === 'Client Review') { const d = since(r.proposalDate || r.date); return d && d > 14 ? { text: `Urgent ${d}d`, urgent: true } : null }
  return null
}

export function fieldTracker(leads: Lead[], f: Filters['tracker']) {
  const data = leads.filter((r) => r.type === 'Site Visit' && (!f.client || r.client === f.client))
  const range = trackerRange(f.period)
  const inR = (d: string | null) => !!d && (!range || (d >= range.s && d <= range.e))
  const ref = (r: Lead) => r.svPlanned || r.svCompleted || r.reportDate || r.proposalDate || r.date
  const inPeriod = (r: Lead) => !range || inR(ref(r))

  const won = data.filter((r) => r.status === 'Won' && inPeriod(r))
  const lost = data.filter((r) => r.status === 'Lost' && inPeriod(r))
  const active = data.filter((r) => !['Won', 'Lost'].includes(r.status))
  const kpi = {
    svPlanned: data.filter((r) => inR(r.svPlanned)).length,
    svCompleted: data.filter((r) => inR(r.svCompleted)).length,
    reportOut: data.filter((r) => inR(r.reportDate)).length,
    proposals: data.filter((r) => inR(r.proposalDate)).length,
    won: won.length,
    wonVal: won.reduce((s, r) => s + r.amount, 0),
    lost: lost.length,
    active: active.length,
    pipeline: active.reduce((s, r) => s + r.amount, 0),
    winRate: won.length + lost.length > 0 ? Math.round((won.length / (won.length + lost.length)) * 100) : 0,
  }

  const rows = data.filter((r) => {
    if (!inPeriod(r)) return false
    if (f.month !== 'all') { const m = monthOf(ref(r)); if (!m || m !== +f.month) return false }
    if (f.stages.length && !f.stages.includes(effStage(r))) return false
    // Card filter: rows whose Visit planned / Visit done / Report / Proposal date falls in the period
    if (f.dateField && !inR(r[f.dateField as 'svPlanned' | 'svCompleted' | 'reportDate' | 'proposalDate'])) return false
    return true
  })
  const stages = TRACKER_STAGES.map((s) => {
    const rs = rows.filter((r) => effStage(r) === s.key)
    return { ...s, rows: rs, value: rs.reduce((a, r) => a + r.amount, 0) }
  })
  const other = rows.filter((r) => !TRACKER_STAGES.some((s) => s.key === effStage(r)))
  return { kpi, rows, stages, other, total: rows.reduce((s, r) => s + r.amount, 0), stageCounts: Object.fromEntries(TRACKER_STAGES.map((s) => [s.key, data.filter((r) => inPeriod(r) && effStage(r) === s.key).length])) }
}
