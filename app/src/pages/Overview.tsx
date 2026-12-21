import { AlertTriangle, ArrowRight, BarChart3, Ban, Banknote, CheckCheck, ChevronDown, ChevronRight, ClipboardList, Globe, HandCoins, Lightbulb, ListChecks, Mic, PhoneOff, Search, Target, Timer, Wallet } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { OrderDetail } from '../components/OrderDetail'
import { BarCard, HBarList } from '../components/charts'
import { Badge, Card, Empty, Field, FilterBar, GroupTag, Kpi, KpiGrid, Page, Select, TableWrap, CardLink, ExpandControls, SortTh, groupOptions, monthOptions, sortRows, toggleRow, useExpand, useSort, yearOptions } from '../components/ui'
import { dashboard } from '../calc/misc'
import { delayDays } from '../calc/orders'
import { MONTHS, groupColor, hasText } from '../lib/constants'
import { aed, date, plural } from '../lib/format'
import { useInvoiceYears } from '../lib/hooks'
import { useData } from '../store/data'
import { useFilterStore, usePageFilters, type Filters, type PageKey } from '../store/filters'
import { useNavigate } from 'react-router-dom'

export const PLAN = '#257de0'
export const ACTUAL = '#f47230'
/** Sequential (one hue, light → dark) for aging severity. */
export const AGING_RAMP = ['#9cc3f0', '#5f9de6', '#257de0', '#1b5eaa', '#123f73']

/** Dashboard aging rows → AR & Recovery aging filter; pipeline rows → Order Status filter */
const DASH_AGING_KEYS = ['cur', 'b30', 'b60', 'b90', 'gt120']
const PIPE_STATUS = ['active', 'inprogress', 'payment', 'closed', 'active']

export function Dashboard() {
  const { invoices, orders } = useData()
  const [f, set, reset] = usePageFilters('dashboard')
  const years = useInvoiceYears()
  // Cards open the matching page with the Dashboard's year / month / group carried over
  const navigate = useNavigate()
  const setPage = useFilterStore((st) => st.set)
  const go = <K extends PageKey>(page: K, patch: Partial<Filters[K]>, path: string) => { setPage(page, patch); navigate(path) }
  const track = { grp: f.group, year: f.year, month: f.month, till: false, range: 'all' as const, timing: 'all' as const, targeted: false, client: '' }
  const d = useMemo(() => dashboard(invoices, orders, f), [invoices, orders, f])
  const k = d.kpi
  const monthly = d.monthly.map((m) => ({ month: MONTHS[m.m - 1], ...m }))
  // Orders by delay: sortable headings, rows open to show the order
  const sort = useSort()
  const det = useExpand()
  const shown = useMemo(() => sortRows(d.orderRows, sort.s, (r, k) => ({
    client: r.client, proj: r.proj, group: r.group, status: r.status, end: r.endDate, delay: delayDays(r), value: r.orderValTax,
  } as Record<string, string | number | null>)[k]).slice(0, 25), [d.orderRows, sort.s])

  return (
    <Page title="Dashboard" subtitle={`Click a card to open its details · Invoicing, collections and orders${f.year !== 'all' ? ` · ${f.year}` : ''}${f.group !== 'all' ? ` · ${f.group}` : ''}`}>
      <FilterBar onReset={reset}>
        <Field label="Year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={monthOptions()} /></Field>
        <Field label="Group"><Select value={f.group} onChange={(v) => set({ group: v })} options={groupOptions()} /></Field>
      </FilterBar>

      <KpiGrid>
        <Kpi label="Total invoiced" value={aed(k.totalInv)} sub={plural(k.invCount, 'invoice')} icon={Banknote} accent={PLAN} hint="Open Invoice Tracking: invoiced items" onClick={() => go('invoiceTracking', { ...track, status: 'closed' }, '/finance/invoices')} />
        <Kpi hint="Open Payment Tracking: collected items" onClick={() => go('paymentTracking', { ...track, status: 'closed' }, '/finance/payments')} label="Total collected" value={aed(k.totalColl)} sub={`${k.collRate}% collection rate`} tone={k.collRate >= 80 ? 'good' : 'warning'} icon={HandCoins} />
        <Kpi hint="Open AR & Recovery: all outstanding" onClick={() => go('ar', { group: f.group, status: 'all', aging: 'all', client: '' }, '/finance/ar')} label="Outstanding AR" value={aed(k.totalOut)} sub={`${k.openInvCount} open invoices`} icon={Wallet} />
        <Kpi hint="Open AR & Recovery: overdue more than 30 days" onClick={() => go('ar', { group: f.group, status: 'all', aging: 'gt30', client: '' }, '/finance/ar')} label="Overdue > 30 days" value={aed(k.od30)} sub={`${k.odPct}% of AR`} tone={k.odPct > 50 ? 'critical' : k.odPct > 25 ? 'warning' : 'good'} icon={AlertTriangle} />
        <Kpi hint="Open Order Status: active orders" onClick={() => go('orders', { group: f.group, year: f.year, status: 'active', client: '' }, '/ops/orders')} label="Open orders" value={k.openOrders} sub={`${k.delayed} delayed`} tone={k.delayed ? 'serious' : 'good'} icon={ClipboardList} />
        <Kpi hint="Open Invoice Plan vs Actual" onClick={() => go('invPlan', { group: f.group, year: f.year, month: f.month, till: false }, '/finance/inv-plan')} label="Invoice achievement" value={k.invAch === null ? '–' : `${k.invAch}%`} sub={k.invAch === null ? 'No plan data' : k.invAch >= 100 ? 'On track' : 'Below plan'} tone={k.invAch === null ? undefined : k.invAch >= 100 ? 'good' : k.invAch >= 80 ? 'warning' : 'critical'} icon={Target} />
      </KpiGrid>

      <div className="grid gap-4 xl:grid-cols-2">
        <BarCard
          title="Invoicing: plan vs actual"
          subtitle={`${d.year} · planned by Invoice Plan Date, actual by Invoice Date`}
          data={monthly}
          xKey="month"
          xLabel="Month"
          series={[{ key: 'invPlan', label: 'Planned', color: PLAN }, { key: 'invAct', label: 'Invoiced', color: ACTUAL }]}
          fmt={aed}
          hint="Click to open Invoice Plan for this month"
          onSelect={(r) => go('invPlan', { group: f.group, year: d.year, month: String(r.m), till: false, tag: 'all' }, '/finance/inv-plan')}
        />
        <BarCard
          title="Collections: target vs actual"
          subtitle={`${d.year} · target by Target Date, actual by Payment Date`}
          data={monthly}
          xKey="month"
          xLabel="Month"
          series={[{ key: 'payTgt', label: 'Target', color: PLAN }, { key: 'payAct', label: 'Collected', color: ACTUAL }]}
          fmt={aed}
          hint="Click to open Payment Target for this month"
          onSelect={(r) => go('payTarget', { group: f.group, year: d.year, month: String(r.m), till: false }, '/finance/pay-target')}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card title={<CardLink onClick={() => go('ar', { group: f.group, status: 'all', aging: 'all', client: '' }, '/finance/ar')}>AR aging</CardLink>} subtitle={`Open receivables · ${aed(d.totalOpen)}`}>
          <HBarList fmt={aed} items={d.aging.map((a, i) => ({ key: a.label, label: a.label, value: a.amt, color: AGING_RAMP[i], sub: `${a.pct}%`, hint: `Open AR & Recovery: ${a.label}`, onClick: () => go('ar', { group: f.group, status: 'all', aging: DASH_AGING_KEYS[i], client: '' }, '/finance/ar') }))} />
        </Card>
        <Card title={<CardLink onClick={() => go('orders', { group: f.group, year: f.year, status: 'all', client: '' }, '/ops/orders')}>Order pipeline</CardLink>} subtitle={plural(d.orderCount, 'order')}>
          <HBarList fmt={(v) => String(v)} items={d.pipeline.map((p, i) => ({ key: p.label, label: p.label, value: p.value, hint: `Open Order Status: ${p.label.toLowerCase()}`, onClick: () => go('orders', { group: f.group, year: f.year, status: PIPE_STATUS[i], client: '' }, '/ops/orders') }))} />
        </Card>
        <Card title={<CardLink onClick={() => go('ar', { group: f.group, status: 'Overdue', aging: 'all', client: '' }, '/finance/ar')}>Top late payers</CardLink>} subtitle="Overdue amount by client">
          <HBarList fmt={aed} empty="No overdue invoices" items={d.topLate.map((c) => ({ key: c.name, label: <span title={c.name}>{c.name}</span>, value: c.amt, sub: `${c.maxDays}d`, hint: `Open AR & Recovery for ${c.name}`, onClick: () => go('ar', { group: f.group, status: 'Overdue', aging: 'all', grade: 'all', notesOnly: false, client: c.name }, '/finance/ar') }))} />
        </Card>
        <Card title={<CardLink onClick={() => go('ar', { group: 'all', status: 'all', aging: 'all', client: '' }, '/finance/ar')}>AR by group</CardLink>} subtitle="Open receivables">
          <HBarList fmt={aed} empty="No open receivables" items={d.arByGroup.map((g) => ({ key: g.group, label: <GroupTag group={g.group} />, value: g.amt, color: groupColor(g.group), hint: `Open AR & Recovery for ${g.group}`, onClick: () => go('ar', { group: g.group, status: 'all', aging: 'all', client: '' }, '/finance/ar') }))} />
        </Card>
      </div>

      <Card title={<CardLink onClick={() => go('orders', { group: f.group, year: f.year, status: 'all', client: '' }, '/ops/orders')}>Orders by delay</CardLink>}
        subtitle={`Most delayed first${d.orderRows.length > 25 ? ` · top 25 of ${d.orderRows.length}` : ''} · click an order for its details`} pad={false}
        right={<ExpandControls onExpand={() => det.setAll(shown.map((_, i) => String(i)))} onCollapse={det.clear} />}>
        {d.orderRows.length ? (
          <TableWrap max={520}>
            <table className="tbl">
              <thead><tr>
                <SortTh k="client" sort={sort} text>Client</SortTh><SortTh k="proj" sort={sort} text>Project</SortTh><SortTh k="group" sort={sort} text>Group</SortTh>
                <SortTh k="status" sort={sort} text>Status</SortTh><SortTh k="end" sort={sort}>End date</SortTh><SortTh k="delay" sort={sort} className="r">Delay</SortTh><SortTh k="value" sort={sort} className="r">Value</SortTh>
              </tr></thead>
              <tbody>
                {shown.map((r, i) => {
                  const dd = delayDays(r)
                  const o = det.has(String(i))
                  return (
                    <Fragment key={i}>
                    <tr {...toggleRow(det, String(i), o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                      <td className="max-w-56 truncate font-medium" title={r.client}><span className="inline-flex max-w-full items-center gap-1">{o ? <ChevronDown className="size-3.5 shrink-0 text-ink-4" /> : <ChevronRight className="size-3.5 shrink-0 text-ink-4" />}<span className="truncate">{r.client || '—'}</span></span></td>
                      <td className="text-ink-3">{r.proj || '—'}</td>
                      <td><GroupTag group={r.group} /></td>
                      <td className="text-ink-2">{r.status || '—'}</td>
                      <td className="text-ink-2">{date(r.endDate)}</td>
                      <td className="r">{dd !== null && dd > 0 ? <Badge tone={dd > 60 ? 'critical' : dd > 14 ? 'serious' : 'warning'}>{dd}d late</Badge> : <span className="text-ink-4">—</span>}</td>
                      <td className="r">{aed(r.orderValTax)}</td>
                    </tr>
                    {o && (
                      <tr className="bg-brand-50/40"><td colSpan={7} className="pl-8">
                        {r.desc && <div className="mb-1 text-xs text-ink-2">{r.desc}</div>}
                        <OrderDetail r={r} delay={dd} />
                        {hasText(r.challenges) && <div className="mt-1 rounded-md bg-orange-50 px-3 py-1.5 text-xs text-orange-900"><span className="font-semibold">Challenge: </span>{r.challenges}</div>}
                        {r.client && (
                          <button onClick={(e) => { e.stopPropagation(); go('orders', { client: r.client, group: 'all', year: 'all', status: 'all', sales: 'all', challengesOnly: false }, '/ops/orders') }}
                            className="mt-2 mb-1 inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-brand-600 ring-1 ring-brand-600/30 hover:bg-brand-50">
                            Open in Order Status <ArrowRight className="size-3.5" />
                          </button>
                        )}
                      </td></tr>
                    )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : <Empty title="No orders for this selection" />}
      </Card>
    </Page>
  )
}

/* ── Cover ──────────────────────────────────────────────────────────── */
export function Cover() {
  const [dt, setDt] = useState(() => localStorage.getItem('gwt_review_date') || new Date().toISOString().slice(0, 10))
  const [ref, setRef] = useState(() => localStorage.getItem('gwt_review_ref') || '19')
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <div className="card relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-1.5 bg-gradient-to-r from-navy-900 via-brand-600 to-sky-400" />
        <div className="relative overflow-hidden px-8 py-12 md:px-14 md:py-16">
          <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-50" />
          <div className="relative">
            <img src="./gwt-logo.png" alt="Gulf Water Treatment" className="h-16 w-auto" />
            <div className="mt-12 text-sm font-semibold tracking-[0.25em] text-brand-600 uppercase">After Sales Progress Review</div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 md:text-[40px]">Gulf Water Treatment Co. Ltd</h1>
            <div className="mt-6 h-1 w-16 rounded bg-brand" />
            <dl className="mt-10 grid max-w-md gap-4 text-sm">
              <div className="flex items-center gap-4">
                <dt className="w-40 font-medium text-ink-3">Date</dt>
                <dd><input type="date" value={dt} onChange={(e) => { setDt(e.target.value); localStorage.setItem('gwt_review_date', e.target.value) }} className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-medium outline-none focus:border-brand" /></dd>
              </div>
              <div className="flex items-center gap-4">
                <dt className="w-40 font-medium text-ink-3">Review meeting ref</dt>
                <dd><input type="number" min={1} value={ref} onChange={(e) => { setRef(e.target.value); localStorage.setItem('gwt_review_ref', e.target.value) }} className="w-24 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-medium outline-none focus:border-brand" /></dd>
              </div>
              <div className="flex items-center gap-4">
                <dt className="w-40 font-medium text-ink-3">Presented by</dt>
                <dd className="font-medium">Aftersales Team</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-8 py-4 text-xs md:px-14">
          <span className="font-medium text-ink-3">Gulf Water Treatment Co. Ltd</span>
          <span className="font-semibold text-brand-600 italic">Engineering Every Drop</span>
        </div>
      </div>
    </div>
  )
}

/* ── Guidelines ─────────────────────────────────────────────────────── */
export const GUIDELINES = [
  { icon: Globe, text: 'All meetings must be conducted in English to maintain inclusivity and decorum.' },
  { icon: PhoneOff, text: 'No phones, distractions or side working during the meeting.' },
  { icon: Timer, text: 'Meetings must start and end on time; each topic should be time-bound with a clear action point assigned to someone present.' },
  { icon: Mic, text: 'Only the chair/reviewer will ask questions during the review. Participants should avoid interruptions and side conversations.' },
  { icon: BarChart3, text: 'Presentations must be clear, concise, and supported with data or proof when requested.' },
  { icon: Lightbulb, text: 'No ideations or brainstorming during review meetings — such points to be recorded for a separate session.' },
  { icon: Search, text: 'Root Cause Analyses assigned by Chair must be submitted and presented within the given timeline.' },
  { icon: CheckCheck, text: 'Each attendee is responsible for closing the action points assigned to them.' },
  { icon: Ban, text: 'No live calls, follow-ups, or data collection during the meeting.' },
  { icon: ListChecks, text: 'All participants must review data and documents before the meeting. Presenters must share presentation at least 2 hours before.' },
]

export function Guidelines() {
  return (
    <Page title="Progress Review Meeting" subtitle="Do's & don'ts — all participants must follow these guidelines">
      <div className="grid gap-3 md:grid-cols-2">
        {GUIDELINES.map((g, i) => {
          const I = g.icon
          return (
            <div key={i} className="card flex gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-lg bg-navy-900 text-white">
                <I className="size-4.5" />
                <span className="num mt-0.5 text-[10px] font-semibold text-slate-300">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <p className="text-[14px] leading-relaxed text-ink-2">{g.text}</p>
            </div>
          )
        })}
      </div>
    </Page>
  )
}

