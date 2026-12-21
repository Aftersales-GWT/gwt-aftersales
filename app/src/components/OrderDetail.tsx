import { date, money } from '../lib/format'
import type { Order } from '../lib/types'

/** Every field of one order, shown when its row is opened. */
export function OrderDetail({ r, delay }: { r: Order; delay: number | null }) {
  const items: [string, string | number][] = [
    ['Client', r.client || '—'],
    ['Sales year', r.salesYear || '—'],
    ['Priority', r.priority || '—'],
    ['Sales person', r.salesPerson || '—'],
    ['Start', date(r.startDate)],
    ['End', date(r.endDate)],
    ['Expected completion', date(r.expComplDate)],
    ['Actual completion', date(r.actComplDate)],
    ['Order value (excl. tax)', money(r.orderVal)],
    ['Order value (incl. tax)', money(r.orderValTax)],
    ['Completion', `${r.complPct}%`],
    ['Delay', delay !== null && delay > 0 ? `${delay} days late` : '—'],
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 py-1 text-xs sm:grid-cols-4">
      {items.map(([l, v]) => <div key={l}><dt className="text-ink-3">{l}</dt><dd className="font-medium text-ink-2">{v}</dd></div>)}
    </dl>
  )
}
