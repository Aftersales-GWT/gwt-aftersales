import { GROUPS, normGroup } from '../lib/constants'
import { monthMatches, yearOf } from '../lib/dates'
import { leadInOrderStage } from '../lib/loaders'
import type { Invoice, Lead, Order } from '../lib/types'
import type { Filters } from '../store/filters'

/* ── Sales Overview ──────────────────────────────────────────────────── */
export function salesOverview(orders: Order[], invoices: Invoice[], f: Filters['salesOverview']) {
  const groups = f.group === 'all' ? [...GROUPS] : GROUPS.filter((g) => g === f.group)
  const live = orders.filter((r) => r.status !== 'Cancelled' && (GROUPS as readonly string[]).includes(normGroup(r.group)))
  const inMonth = (d: string | null) => monthMatches(d, f.month, f.till)

  const agg: Record<string, { received: number; orderVal: number; invPlan: number; invRaised: number }> = {}
  GROUPS.forEach((g) => (agg[g] = { received: 0, orderVal: 0, invPlan: 0, invRaised: 0 }))

  const picked = live.filter((r) => {
    const g = normGroup(r.group)
    if (f.group !== 'all' && g !== f.group) return false
    if (f.year !== 'all' && String(r.salesYear) !== f.year) return false
    return inMonth(r.startDate)
  })
  picked.forEach((r) => {
    const a = agg[normGroup(r.group)]
    a.received++
    a.orderVal += r.orderValTax
  })

  // Invoice plan & raised both bucket by Invoice Plan Date (falling back to Invoice Date)
  invoices.forEach((r) => {
    if (!agg[r.group]) return
    if (f.group !== 'all' && r.group !== f.group) return
    const d = r.invPlanDate ?? r.invDate
    const inYr = (f.year === 'all' || String(yearOf(d)) === f.year) && inMonth(d)
    if (!inYr) return
    if (r.invPlan) agg[r.group].invPlan += r.invPlan
    if (r.invAmt) agg[r.group].invRaised += r.invAmt
  })

  const table = groups.map((g) => {
    const clientMap = new Map<string, Order[]>()
    picked.filter((r) => normGroup(r.group) === g).forEach((r) => clientMap.set(r.client, [...(clientMap.get(r.client) ?? []), r]))
    return {
      group: g,
      ...agg[g],
      avgMonthly: agg[g].invPlan / 12,
      clients: [...clientMap.entries()].map(([client, list]) => ({
        client,
        count: list.length,
        value: list.reduce((s, r) => s + r.orderValTax, 0),
      })).sort((a, b) => b.value - a.value),
    }
  })
  const total = table.reduce(
    (t, r) => ({ received: t.received + r.received, orderVal: t.orderVal + r.orderVal, invPlan: t.invPlan + r.invPlan, invRaised: t.invRaised + r.invRaised }),
    { received: 0, orderVal: 0, invPlan: 0, invRaised: 0 },
  )

  // Month-on-month (by Start Date) and year-on-year (by Sales Year), stacked by group
  const groupFiltered = live.filter((r) => f.group === 'all' || normGroup(r.group) === f.group)
  const mom = new Map<string, Record<string, number>>()
  groupFiltered
    .filter((r) => r.startDate && (f.year === 'all' || String(r.salesYear) === f.year) && inMonth(r.startDate))
    .forEach((r) => {
      const k = r.startDate!.slice(0, 7)
      const row = mom.get(k) ?? { count: 0 }
      row[normGroup(r.group)] = (row[normGroup(r.group)] ?? 0) + r.orderValTax
      row.count++
      mom.set(k, row)
    })
  const momRows = [...mom.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ key: k, ...v }))

  const years = [...new Set(live.map((r) => r.salesYear).filter((y) => y > 2000))].sort((a, b) => a - b).slice(-5)
  const yoyRows = years.map((y) => {
    const row: Record<string, number | string> = { key: String(y), count: 0 }
    groupFiltered.filter((r) => r.salesYear === y && inMonth(r.startDate)).forEach((r) => {
      const g = normGroup(r.group)
      row[g] = ((row[g] as number) ?? 0) + r.orderValTax
      row.count = (row.count as number) + 1
    })
    return row
  })

  return { table, total, groups, momRows, yoyRows }
}

/** Order counts per group for the Sales Overview group chips. */
export function salesGroupCounts(orders: Order[], f: Filters['salesOverview']) {
  return Object.fromEntries(
    GROUPS.map((g) => [
      g,
      orders.filter(
        (r) =>
          r.status !== 'Cancelled' &&
          normGroup(r.group) === g &&
          (f.year === 'all' || r.salesYear === +f.year) &&
          monthMatches(r.startDate, f.month, f.till),
      ).length,
    ]),
  )
}

/* ── Sales History: last 3 sales years per group / client ───────────── */
export function salesHistory(orders: Order[], invoices: Invoice[], group: string) {
  const years = [...new Set(orders.map((r) => r.salesYear).filter((y) => y > 2000))].sort((a, b) => a - b).slice(-3)
  const groups = group === 'all' ? [...GROUPS] : GROUPS.filter((g) => g === group)
  const clientGroup = new Map<string, string>()
  orders.forEach((r) => r.client && r.group && clientGroup.set(r.client.toLowerCase(), r.group))

  const cell = (os: Order[], inv: Invoice[], y: number) => ({
    count: os.filter((r) => r.salesYear === y).length,
    value: os.filter((r) => r.salesYear === y).reduce((s, r) => s + (r.orderValTax || r.orderVal), 0),
    invoiced: inv.filter((r) => yearOf(r.invPlanDate) === y).reduce((s, r) => s + r.invAmt, 0),
  })

  const rows = groups.map((g) => {
    const gOrders = orders.filter((r) => r.group === g)
    const gInv = invoices.filter((r) => clientGroup.get(r.client.toLowerCase()) === g)
    const clients = new Map<string, Order[]>()
    gOrders.forEach((r) => clients.set(r.client, [...(clients.get(r.client) ?? []), r]))
    return {
      group: g,
      years: years.map((y) => cell(gOrders, gInv, y)),
      clients: [...clients.entries()].map(([client, os]) => {
        const cInv = invoices.filter((r) => r.client.toLowerCase() === client.toLowerCase())
        return { client, years: years.map((y) => cell(os, cInv, y)) }
      }),
    }
  })
  const totals = years.map((y, i) => ({
    count: rows.reduce((s, r) => s + r.years[i].count, 0),
    value: rows.reduce((s, r) => s + r.years[i].value, 0),
    invoiced: rows.reduce((s, r) => s + r.years[i].invoiced, 0),
    year: y,
  }))
  return { years, rows, totals }
}

/* ── Order Pipeline ─────────────────────────────────────────────────── */
export const PIPELINE_STAGES = ['Under Proposal', 'Client Review', 'Won', 'Lost'] as const

export function normStage(s: string): (typeof PIPELINE_STAGES)[number] {
  const v = (s || '').trim().toLowerCase()
  if (!v) return 'Under Proposal'
  if (v === 'won') return 'Won'
  if (v === 'lost') return 'Lost'
  if (v.includes('review')) return 'Client Review'
  if (v.includes('under') && v.includes('approval')) return 'Client Review'
  if (v.includes('not approved')) return 'Lost'
  if (v.includes('approved')) return 'Won'
  return 'Under Proposal'
}

export function orderPipeline(leads: Lead[], stage: string) {
  const inStage = leads.filter(leadInOrderStage)
  const rows = stage === 'all' ? inStage : inStage.filter((r) => normStage(r.status) === stage)
  const byStage = Object.fromEntries(
    PIPELINE_STAGES.map((s) => {
      const l = inStage.filter((r) => normStage(r.status) === s)
      return [s, { count: l.length, value: l.reduce((t, r) => t + r.amount, 0) }]
    }),
  ) as Record<(typeof PIPELINE_STAGES)[number], { count: number; value: number }>
  const clients = new Map<string, Lead[]>()
  rows.forEach((r) => clients.set(r.client, [...(clients.get(r.client) ?? []), r]))
  return {
    rows,
    total: rows.reduce((s, r) => s + r.amount, 0),
    byStage,
    clients: [...clients.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([client, list]) => ({
        client,
        jobs: [...list].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
        total: list.reduce((s, r) => s + r.amount, 0),
      })),
  }
}
