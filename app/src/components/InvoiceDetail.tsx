import { hasText } from '../lib/constants'
import { date, money } from '../lib/format'
import type { Invoice } from '../lib/types'

/** Every field of one invoice line, shown when its row is opened. */
export function InvoiceDetail({ r }: { r: Invoice }) {
  const items: [string, string][] = [
    ['Client', r.client || '—'],
    ['Group', r.group || '—'],
    ['Project', r.project || '—'],
    ['Invoice #', r.inv || '—'],
    ['Plan date', date(r.invPlanDate)],
    ['Planned', money(r.invPlan)],
    ['Invoice date', date(r.invDate)],
    ['Invoiced', money(r.invAmt)],
    ['Credit days', r.creditDays ? String(r.creditDays) : '—'],
    ['Due date', date(r.payDueDate)],
    ['Target date', date(r.tgtDate)],
    ['Targeted', money(r.tgtPmt)],
    ['Payment date', date(r.payDate)],
    ['Received', money(r.payRec)],
    ['Outstanding', money(r.payDue)],
    ['Status', r.status ? `${r.status}${r.daysOD > 0 ? ` · ${r.daysOD} days` : ''}` : '—'],
  ]
  return (
    <div className="py-1">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
        {items.map(([l, v]) => <div key={l}><dt className="text-ink-3">{l}</dt><dd className="font-medium text-ink-2">{v}</dd></div>)}
      </dl>
      {hasText(r.notes) && <div className="mt-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-xs text-ink-2"><span className="font-semibold">Notes: </span>{r.notes}</div>}
    </div>
  )
}
