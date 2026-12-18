import { Activity, AlertOctagon, CheckCircle2, CircleDollarSign, ClipboardCheck, Gauge, Lightbulb, ListTodo, Wallet } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { Badge, Card, Empty, Expander, Field, FilterBar, GroupChips, GroupTag, Kpi, KpiGrid, Page, Progress, Segmented, Select, TableWrap, Toggle, monthOptions, useExpand, yearOptions, type Tone } from '../components/ui'
import { siteReport, isSiteDone } from '../calc/misc'
import { delayDays, orderStatus } from '../calc/orders'
import { hasText } from '../lib/constants'
import { aed, date, money, plural } from '../lib/format'
import { useSalesPeople, useSalesYears } from '../lib/hooks'
import { useData } from '../store/data'
import { usePageFilters } from '../store/filters'

export const ORDER_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inprogress', label: 'In progress' },
  { value: 'payment', label: 'Payment' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
]

export function statusTone(s: string): Tone {
  const v = s.toLowerCase().trim()
  if (v === 'closed' || v === 'completed') return 'good'
  if (v === 'payment' || v === 'to invoice') return 'warning'
  if (v === 'on hold') return 'serious'
  if (v === 'cancelled') return 'critical'
  return 'info'
}

export function OrderStatus() {
  const orders = useData((s) => s.orders)
  const [f, set, reset] = usePageFilters('orders')
  const years = useSalesYears()
  const people = useSalesPeople()
  const d = useMemo(() => orderStatus(orders, f), [orders, f])
  const ex = useExpand()
  const open = (k: string) => ex.has(k) || d.clients.length <= 3

  return (
    <Page title="Order Status" subtitle="Cards follow every filter except Status; the table also applies Status">
      <FilterBar onReset={reset}>
        <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} counts={d.chipCounts} badgeTitle="Active orders" /></Field>
        <Field label="Sales year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
        <Field label="Sales person"><Select value={f.sales} onChange={(v) => set({ sales: v })} options={[{ value: 'all', label: 'Everyone' }, ...people.map((p) => ({ value: p, label: p }))]} /></Field>
        <Field label="Status"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={ORDER_STATUSES} /></Field>
        <Field label="Sort"><Select value={f.sort} onChange={(v) => set({ sort: v })} options={[{ value: 'value', label: 'Value' }, { value: 'pct', label: 'Completion' }, { value: 'date', label: 'End date' }, { value: 'client', label: 'Client' }]} /></Field>
        <Field label=" "><Toggle checked={f.challengesOnly} onChange={(v) => set({ challengesOnly: v })} label="With challenges only" /></Field>
      </FilterBar>

      <KpiGrid>
        <Kpi label="Active orders" value={d.kpi.active} icon={Activity} accent="#257de0" />
        <Kpi label="Active order value" value={aed(d.kpi.activeVal)} icon={CircleDollarSign} />
        <Kpi label="Closed orders" value={d.kpi.closed} icon={CheckCircle2} />
        <Kpi label="Closed order value" value={aed(d.kpi.closedVal)} icon={Wallet} />
        <Kpi label="Avg completion" value={`${d.kpi.avgPct}%`} sub="Active orders" icon={Gauge} />
        <Kpi label="In payment stage" value={d.kpi.payment} icon={ClipboardCheck} />
      </KpiGrid>

      <Card
        title={`${plural(d.rows.length, 'order')} · ${plural(d.clients.length, 'client')}`}
        subtitle={`${d.inProgress} in progress · ${d.inPayment} in payment`}
        pad={false}
        right={<button className="text-xs font-medium text-brand-600 hover:underline" onClick={() => ex.setAll(d.clients.map((c) => c.client))}>Expand all</button>}
      >
        {d.clients.length ? (
          <TableWrap max={720}>
            <table className="tbl">
              <thead><tr><th>Client / project</th><th>Group</th><th>Status</th><th>Sales</th><th>Start</th><th>End</th><th>Completion</th><th className="r">Delay</th><th className="r">Value (incl. tax)</th></tr></thead>
              <tbody>
                {d.clients.map((c) => (
                  <Fragment key={c.client}>
                    <tr className="bg-slate-50/60">
                      <td colSpan={8}><Expander open={open(c.client)} onClick={() => ex.toggle(c.client)}><span className="font-medium">{c.client}</span><span className="text-xs text-ink-3">({c.orders.length})</span></Expander></td>
                      <td className="r font-semibold">{money(c.total)}</td>
                    </tr>
                    {open(c.client) && c.orders.map((r, i) => {
                      const dd = delayDays(r)
                      return (
                        <Fragment key={i}>
                          <tr>
                            <td className="pl-12">
                              <div className="font-medium text-ink-2">{r.proj || '—'}</div>
                              {r.desc && <div className="max-w-md truncate text-xs text-ink-3" title={r.desc}>{r.desc}</div>}
                            </td>
                            <td><GroupTag group={r.group} /></td>
                            <td><Badge tone={statusTone(r.status)} icon={false}>{r.status.trim() || '—'}</Badge></td>
                            <td className="text-ink-2">{r.salesPerson || '—'}</td>
                            <td className="whitespace-nowrap text-ink-2">{date(r.startDate)}</td>
                            <td className="whitespace-nowrap text-ink-2">{date(r.endDate)}</td>
                            <td><Progress value={r.complPct} tone={r.complPct >= 100 ? 'good' : undefined} /></td>
                            <td className="r">{dd !== null && dd > 0 ? <Badge tone={dd > 60 ? 'critical' : dd > 14 ? 'serious' : 'warning'}>{dd}d</Badge> : <span className="text-ink-4">—</span>}</td>
                            <td className="r">{money(r.orderValTax)}</td>
                          </tr>
                          {hasText(r.challenges) && (
                            <tr><td colSpan={9} className="pl-12"><div className="rounded-md bg-orange-50 px-3 py-1.5 text-xs text-orange-900"><span className="font-semibold">Challenge: </span>{r.challenges}</div></td></tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={8}>Total</td><td className="r">{money(d.rows.reduce((s, r) => s + r.orderValTax, 0))}</td></tr></tfoot>
            </table>
          </TableWrap>
        ) : <Empty title="No orders match these filters" hint="Try another year, group or status." />}
      </Card>
    </Page>
  )
}

/* ── Site report ────────────────────────────────────────────────────── */
const riskTone = (r: string): Tone => ({ high: 'critical', medium: 'warning', low: 'good' } as Record<string, Tone>)[(r || '').toLowerCase()] ?? 'neutral'
const showDate = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? date(d) : d || '–')

export function SiteReport() {
  const { lowLights, highLights, status } = useData()
  const [f, set, reset] = usePageFilters('site')
  const d = useMemo(() => siteReport(lowLights, highLights, f), [lowLights, highLights, f])

  return (
    <Page title="Site Report" subtitle="Low lights (issues and risks) and high lights from site">
      <FilterBar onReset={reset}>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={monthOptions()} /></Field>
        <Field label="Risk"><Segmented value={f.risk} onChange={(v) => set({ risk: v })} options={[{ value: 'all', label: 'All' }, { value: 'High', label: 'High' }, { value: 'Medium', label: 'Medium' }, { value: 'Low', label: 'Low' }]} /></Field>
        <Field label="Status"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={[{ value: 'all', label: 'All' }, { value: 'Open', label: 'Open' }, { value: 'Done', label: 'Done' }]} /></Field>
      </FilterBar>

      <KpiGrid cols={4}>
        <Kpi label="Low lights" value={d.ll.length} icon={ListTodo} />
        <Kpi label="Open items" value={d.kpi.open} icon={AlertOctagon} tone={d.kpi.open ? 'warning' : 'good'} sub={d.kpi.open ? 'Need action' : 'All closed'} />
        <Kpi label="High risk" value={d.kpi.high} icon={AlertOctagon} tone={d.kpi.high ? 'critical' : 'good'} sub="Low lights rated High" />
        <Kpi label="High lights" value={d.hl.length} icon={Lightbulb} />
      </KpiGrid>

      <Card title="Low lights" subtitle={`${d.kpi.resolved} resolved · ${d.kpi.open} open`} pad={false}>
        {d.ll.length ? (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Project</th><th>Reported</th><th>Description</th><th>Risk</th><th>Solution</th><th>Closed</th><th>Status</th></tr></thead>
              <tbody>
                {d.ll.map((r, i) => (
                  <tr key={i}>
                    <td className="font-medium">{r.project || '–'}</td>
                    <td className="whitespace-nowrap text-ink-2">{showDate(r.date)}</td>
                    <td className="max-w-md text-ink-2">{r.desc || '–'}</td>
                    <td><Badge tone={riskTone(r.risk)}>{r.risk || '–'}</Badge></td>
                    <td className="max-w-sm text-ink-3">{r.solution || '–'}</td>
                    <td className="whitespace-nowrap text-ink-2">{showDate(r.solDate)}</td>
                    <td><Badge tone={isSiteDone(r.status) ? 'good' : 'warning'}>{r.status || '–'}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <Empty title={status.site.state === 'ok' && !lowLights.length ? 'The site sheet has no low lights' : 'No low lights match these filters'} />}
      </Card>

      <Card title="High lights" pad={false}>
        {d.hl.length ? (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Project</th><th>Date</th><th>Description</th></tr></thead>
              <tbody>{d.hl.map((r, i) => <tr key={i}><td className="font-medium">{r.project || '–'}</td><td className="whitespace-nowrap text-ink-2">{showDate(r.date)}</td><td className="text-ink-2">{r.desc || '–'}</td></tr>)}</tbody>
            </table>
          </TableWrap>
        ) : <Empty title="No high lights for this selection" />}
      </Card>
    </Page>
  )
}
