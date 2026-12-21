import clsx from 'clsx'
import type { Order } from '../lib/types'
import { OrderDetail } from '../components/OrderDetail'
import { AlertOctagon, ChevronDown, ChevronRight, Lightbulb, ListTodo } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { Badge, Card, Empty, ExpandControls, Expander, Field, Flow, FlowArrow, FlowCard, FilterBar, GroupChips, GroupTag, Kpi, KpiGrid, Page, Progress, Segmented, Select, TableWrap, Toggle, ROW_CLICK, SortTh, monthOptions, sortRows, toggleRow, useExpand, useSort, type Tone } from '../components/ui'
import { siteReport, isSiteDone } from '../calc/misc'
import { delayDays, orderStatus } from '../calc/orders'
import { hasText } from '../lib/constants'
import { aed, date, money, plural } from '../lib/format'
import { useSalesPeople, useSalesYears } from '../lib/hooks'
import { useData } from '../store/data'
import { usePageFilters } from '../store/filters'

const NAVY = '#0b2545'
/** Status cards after "Orders booked" (categorical slots in fixed order; status colours stay reserved). */
const ORDER_FLOW = [
  { key: 'closed', label: 'Closed', color: '#257de0' },
  { key: 'payment', label: 'Payment', color: '#f47230' },
  { key: 'inprogress', label: 'In progress', color: '#00b894' },
  { key: 'open', label: 'Open', color: '#f2a600' },
  { key: 'active', label: 'Active', color: '#6a4ce2' },
] as const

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
  // Three clients or fewer start open; a click flips that
  const auto = d.clients.length <= 3
  const open = (k: string) => ex.has(k) !== auto
  const keys = d.clients.map((c) => c.client)
  // An order row opens to show its full details
  const det = useExpand()
  // Headings sort clients (by their totals / first order) and the orders inside them
  const sort = useSort()
  const ov = (r: Order, k: string) => ({
    proj: r.proj, group: r.group, status: r.status, sales: r.salesPerson, start: r.startDate, end: r.endDate, pct: r.complPct, delay: delayDays(r), value: r.orderValTax,
  } as Record<string, string | number | null>)[k]
  const clients = sortRows(d.clients, sort.s, (c, k) => (k === 'proj' ? c.client : k === 'value' ? c.total : sortRows(c.orders, sort.s, ov).map((r) => ov(r, k))[0]))
    .map((c) => ({ ...c, sorted: sortRows(c.orders, sort.s, ov) }))

  return (
    <Page title="Order Status" subtitle="Number and value of orders by status. Click a card to show those orders below.">
      <FilterBar onReset={reset}>
        <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} counts={d.chipCounts} badgeTitle="Active orders" /></Field>
        <Field label="Sales year"><Segmented value={f.year} onChange={(v) => set({ year: v })} options={[...years.map((y) => ({ value: String(y), label: String(y) })), { value: 'all', label: 'All' }]} /></Field>
        <Field label="Sales person"><Select value={f.sales} onChange={(v) => set({ sales: v })} options={[{ value: 'all', label: 'Everyone' }, ...people.map((p) => ({ value: p, label: p }))]} /></Field>
        <Field label="Status"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={ORDER_STATUSES} /></Field>
        <Field label="Sort"><Select value={f.sort} onChange={(v) => { sort.clear(); set({ sort: v }) }} options={[{ value: 'value', label: 'Value' }, { value: 'pct', label: 'Completion' }, { value: 'date', label: 'End date' }, { value: 'client', label: 'Client' }]} /></Field>
        <Field label=" "><Toggle checked={f.challengesOnly} onChange={(v) => set({ challengesOnly: v })} label="With challenges only" /></Field>
        {f.client && <Field label="Client"><button onClick={() => set({ client: '' })} title="Show all clients" className="inline-flex h-9 max-w-64 items-center gap-1.5 rounded-md bg-brand-50 px-3 text-sm font-medium text-brand-600 hover:bg-brand-50/70"><span className="truncate">{f.client}</span><span aria-hidden>✕</span></button></Field>}
      </FilterBar>

      <Flow>
        <FlowCard label="Orders booked" primary={d.stages.all.count} secondary={aed(d.stages.all.value)} accent={NAVY} selected={f.status === 'all'} onClick={() => set({ status: 'all' })} />
        <FlowArrow />
        {ORDER_FLOW.map((s) => (
          <FlowCard key={s.key} label={s.label} primary={d.stages[s.key].count} secondary={aed(d.stages[s.key].value)} accent={s.color}
            sub={s.key === 'active' ? `${d.kpi.avgPct}% avg completion` : undefined}
            selected={f.status === s.key} onClick={() => set({ status: f.status === s.key ? 'all' : s.key })} />
        ))}
      </Flow>

      <Card
        title={`${plural(d.rows.length, 'order')} · ${plural(d.clients.length, 'client')}`}
        subtitle={`${d.inProgress} in progress · ${d.inPayment} in payment`}
        pad={false}
        right={<ExpandControls onExpand={() => (auto ? ex.clear() : ex.setAll(keys))} onCollapse={() => { det.clear(); if (auto) ex.setAll(keys); else ex.clear() }} />}
      >
        {d.clients.length ? (
          <TableWrap max={720}>
            <table className="tbl">
              <thead><tr><SortTh k="proj" sort={sort} text>Client / project</SortTh><SortTh k="group" sort={sort} text>Group</SortTh><SortTh k="status" sort={sort} text>Status</SortTh><SortTh k="sales" sort={sort} text>Sales</SortTh><SortTh k="start" sort={sort}>Start</SortTh><SortTh k="end" sort={sort}>End</SortTh><SortTh k="pct" sort={sort}>Completion</SortTh><SortTh k="delay" sort={sort} className="r">Delay</SortTh><SortTh k="value" sort={sort} className="r">Value (incl. tax)</SortTh></tr></thead>
              <tbody>
                {clients.map((c) => (
                  <Fragment key={c.client}>
                    <tr {...toggleRow(ex, c.client, 'bg-slate-50/60')}>
                      <td colSpan={8}><Expander open={open(c.client)} onClick={() => ex.toggle(c.client)}><span className="font-medium">{c.client}</span><span className="text-xs text-ink-3">({c.orders.length})</span></Expander></td>
                      <td className="r font-semibold">{money(c.total)}</td>
                    </tr>
                    {open(c.client) && c.sorted.map((r) => {
                      const i = c.orders.indexOf(r)
                      const dd = delayDays(r)
                      const k = `${c.client}|${i}`, o = det.has(k)
                      return (
                        <Fragment key={i}>
                          <tr {...toggleRow(det, k, o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                            <td className="pl-12">
                              <div className="flex items-center gap-1.5 font-medium text-ink-2">{o ? <ChevronDown className="size-3.5 shrink-0 text-ink-4" /> : <ChevronRight className="size-3.5 shrink-0 text-ink-4" />}{r.proj || '—'}</div>
                              {r.desc && <div className={clsx('max-w-md pl-5 text-xs text-ink-3', !o && 'truncate')} title={o ? undefined : r.desc}>{r.desc}</div>}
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
                          {o && (
                            <tr className="bg-brand-50/40">
                              <td colSpan={9} className="pl-17">
                                <OrderDetail r={r} delay={dd} />
                              </td>
                            </tr>
                          )}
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
  const sort = useSort()
  const hsort = useSort()
  const RISK: Record<string, number> = { high: 3, medium: 2, low: 1 }
  const sd = (x: string) => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null)
  const ll = sortRows(d.ll, sort.s, (r, k) => ({
    project: r.project, date: sd(r.date), desc: r.desc, risk: RISK[(r.risk || '').toLowerCase()] ?? null, solution: r.solution, closed: sd(r.solDate), status: r.status,
  } as Record<string, string | number | null>)[k])
  const hl = sortRows(d.hl, hsort.s, (r, k) => ({ project: r.project, date: sd(r.date), desc: r.desc } as Record<string, string | null>)[k])
  // Click a row: show only that project (low lights, high lights and cards); click again to clear
  const projRow = (p: string) => {
    const name = p.trim(), on = !!name && f.project === name
    return name ? { className: clsx(ROW_CLICK, on && 'bg-brand-50'), title: on ? 'Show all projects' : `Show only ${name}`, onClick: () => set({ project: on ? '' : name }) } : {}
  }

  return (
    <Page title="Site Report" subtitle="Low lights (issues and risks) and high lights from site">
      <FilterBar onReset={reset}>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={monthOptions()} /></Field>
        <Field label="Risk"><Segmented value={f.risk} onChange={(v) => set({ risk: v })} options={[{ value: 'all', label: 'All' }, { value: 'High', label: 'High' }, { value: 'Medium', label: 'Medium' }, { value: 'Low', label: 'Low' }]} /></Field>
        <Field label="Status"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={[{ value: 'all', label: 'All' }, { value: 'Open', label: 'Open' }, { value: 'Done', label: 'Done' }]} /></Field>
        {f.project && <Field label="Project"><button onClick={() => set({ project: '' })} title="Show all projects" className="inline-flex h-9 max-w-64 items-center gap-1.5 rounded-md bg-brand-50 px-3 text-sm font-medium text-brand-600 hover:bg-brand-50/70"><span className="truncate">{f.project}</span><span aria-hidden>✕</span></button></Field>}
      </FilterBar>

      <KpiGrid cols={4}>
        <Kpi label="Low lights" value={d.ll.length} icon={ListTodo} selected={f.risk === 'all' && f.status === 'all'} onClick={() => set({ risk: 'all', status: 'all' })} />
        <Kpi label="Open items" value={d.kpi.open} icon={AlertOctagon} tone={d.kpi.open ? 'warning' : 'good'} sub={d.kpi.open ? 'Need action' : 'All closed'} selected={f.status === 'Open'} onClick={() => set({ status: f.status === 'Open' ? 'all' : 'Open' })} />
        <Kpi label="High risk" value={d.kpi.high} icon={AlertOctagon} tone={d.kpi.high ? 'critical' : 'good'} sub="Low lights rated High" selected={f.risk === 'High'} onClick={() => set({ risk: f.risk === 'High' ? 'all' : 'High' })} />
        <Kpi label="High lights" value={d.hl.length} icon={Lightbulb} hint="Jump to the high lights" onClick={() => document.getElementById('highlights')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      </KpiGrid>

      <Card title="Low lights" subtitle={`${d.kpi.resolved} resolved · ${d.kpi.open} open · click a row to show only that project`} pad={false}>
        {d.ll.length ? (
          <TableWrap>
            <table className="tbl">
              <thead><tr><SortTh k="project" sort={sort} text>Project</SortTh><SortTh k="date" sort={sort}>Reported</SortTh><SortTh k="desc" sort={sort} text>Description</SortTh><SortTh k="risk" sort={sort}>Risk</SortTh><SortTh k="solution" sort={sort} text>Solution</SortTh><SortTh k="closed" sort={sort}>Closed</SortTh><SortTh k="status" sort={sort} text>Status</SortTh></tr></thead>
              <tbody>
                {ll.map((r, i) => (
                  <tr key={i} {...projRow(r.project)}>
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

      <div id="highlights" className="scroll-mt-4" />
      <Card title="High lights" subtitle="Click a row to show only that project" pad={false}>
        {d.hl.length ? (
          <TableWrap>
            <table className="tbl">
              <thead><tr><SortTh k="project" sort={hsort} text>Project</SortTh><SortTh k="date" sort={hsort}>Date</SortTh><SortTh k="desc" sort={hsort} text>Description</SortTh></tr></thead>
              <tbody>{hl.map((r, i) => <tr key={i} {...projRow(r.project)}><td className="font-medium">{r.project || '–'}</td><td className="whitespace-nowrap text-ink-2">{showDate(r.date)}</td><td className="text-ink-2">{r.desc || '–'}</td></tr>)}</tbody>
            </table>
          </TableWrap>
        ) : <Empty title="No high lights for this selection" />}
      </Card>
    </Page>
  )
}
