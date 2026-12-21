import { GROUPS } from '../lib/constants'
import type { Invoice, Order } from '../lib/types'
import type { Filters, TrackFilter } from '../store/filters'
import { invoiceFlow, invoiceTracking, paymentFlow, paymentTracking } from './action'
import { dashboard } from './misc'
import { orderStatus } from './orders'
import { salesOverview } from './sales'

/** The Dashboard's four sections (Sales, Operations, Invoices, Payments), each from the same calculation as its own page. */
export function dashSections(invoices: Invoice[], orders: Order[], f: Filters['dashboard']) {
  const track: TrackFilter = { grp: f.group, year: f.year, month: f.month, till: false, range: 'all', timing: 'all', targeted: false, client: '', status: 'all' }
  const d = dashboard(invoices, orders, f)
  const sales = salesOverview(orders, invoices, { year: f.year, month: f.month, till: false, group: f.group, charts: true })
  const ops = orderStatus(orders, { group: f.group, year: f.year, status: 'all', sales: 'all', sort: 'value', challengesOnly: false, client: '' })
  const invRows = invoiceTracking(invoices, track)
  const inv = invoiceFlow(invRows)
  const pay = paymentFlow(paymentTracking(invoices, track))
  const topGroup = [...sales.table].sort((a, b) => b.orderVal - a.orderVal)[0]
  const salesByGroup = [...sales.table].filter((g) => g.orderVal > 0).sort((a, b) => b.orderVal - a.orderVal)
  const pendingByGroup = GROUPS.map((g) => ({ group: g, amt: invRows.filter((r) => r.group === g).reduce((s, r) => s + Math.max(0, r.invPlan - r.invAmt), 0) }))
    .filter((x) => x.amt > 0).sort((a, b) => b.amt - a.amt)
  return { d, track, sales, ops, inv, pay, topGroup: topGroup?.orderVal ? topGroup : undefined, salesByGroup, pendingByGroup }
}
