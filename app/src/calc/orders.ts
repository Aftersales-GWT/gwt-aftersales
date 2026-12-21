import { ACTIVE_STATUS, GROUPS, hasText, inGroup } from '../lib/constants'
import { daysBetween, todayISO } from '../lib/dates'
import type { Order } from '../lib/types'
import type { Filters } from '../store/filters'

type F = Filters['orders']

/** Every filter except Status — the KPI cards and group chips use this. */
export function ordersBase(orders: Order[], f: Omit<F, 'group'>, group: string): Order[] {
  return orders.filter((r) => {
    if (f.year !== 'all' && r.salesYear !== +f.year) return false
    if (!inGroup(r.group, group)) return false
    if (f.sales !== 'all' && r.salesPerson !== f.sales) return false
    if (f.challengesOnly && !hasText(r.challenges)) return false
    return true
  })
}

export function statusMatches(r: Order, status: string): boolean {
  if (status === 'active') return ACTIVE_STATUS.includes(r.status)
  if (status === 'closed') return r.status === 'Closed'
  if (status === 'inprogress') return ['In Progress', 'In progress'].includes(r.status)
  if (status === 'payment') return r.status === 'Payment'
  if (status === 'open') return r.status === 'Open'
  return true
}

/** Days late vs. End Date (null = not measurable). Positive = late. */
export function delayDays(r: Order): number | null {
  if (!r.endDate) return null
  const ref = r.actComplDate ?? (['Closed', 'Cancelled'].includes(r.status) ? null : todayISO())
  return ref ? daysBetween(r.endDate, ref) : null
}

export function orderStatus(orders: Order[], f: F) {
  const base = ordersBase(orders, f, f.group).filter((r) => !f.client || r.client === f.client)
  const rows = base.filter((r) => statusMatches(r, f.status))

  const sorted = [...rows]
  if (f.sort === 'value') sorted.sort((a, b) => b.orderValTax - a.orderValTax)
  else if (f.sort === 'pct') sorted.sort((a, b) => b.complPct - a.complPct)
  else if (f.sort === 'client') sorted.sort((a, b) => a.client.localeCompare(b.client))
  else if (f.sort === 'date') sorted.sort((a, b) => (a.endDate ?? '9999').localeCompare(b.endDate ?? '9999'))

  const active = base.filter((r) => ACTIVE_STATUS.includes(r.status))
  const closed = base.filter((r) => r.status === 'Closed')
  const kpi = {
    active: active.length,
    closed: closed.length,
    activeVal: active.reduce((s, r) => s + r.orderValTax, 0),
    closedVal: closed.reduce((s, r) => s + r.orderValTax, 0),
    avgPct: active.length ? Math.round(active.reduce((s, r) => s + r.complPct, 0) / active.length) : 0,
    payment: base.filter((r) => r.status === 'Payment').length,
  }

  // Client groups, highest value first
  const map = new Map<string, Order[]>()
  sorted.forEach((r) => {
    const k = r.client || 'Unknown'
    map.set(k, [...(map.get(k) ?? []), r])
  })
  const clients = [...map.entries()]
    .map(([client, list]) => ({
      client,
      orders: list,
      total: list.reduce((s, r) => s + r.orderValTax, 0),
      hasActive: list.some((r) => !['Closed', 'Cancelled'].includes(r.status)),
    }))
    .sort((a, b) => b.total - a.total)

  // Group chip badges: active orders per group under the same Year / Sales Person / Challenges filters
  const chipCounts = Object.fromEntries(
    GROUPS.map((g) => [g, ordersBase(orders, f, g).filter((r) => ACTIVE_STATUS.includes(r.status)).length]),
  )

  // Flow cards: count + value per status, under every filter except Status
  const stage = (status: string) => {
    const l = base.filter((r) => statusMatches(r, status))
    return { count: l.length, value: l.reduce((s, r) => s + r.orderValTax, 0) }
  }
  const stages = {
    all: stage('all'), closed: stage('closed'), payment: stage('payment'),
    inprogress: stage('inprogress'), open: stage('open'), active: stage('active'),
  }

  return {
    kpi,
    stages,
    rows: sorted,
    clients,
    chipCounts,
    inProgress: rows.filter((r) => ['In Progress', 'In progress'].includes(r.status)).length,
    inPayment: rows.filter((r) => r.status === 'Payment').length,
  }
}
