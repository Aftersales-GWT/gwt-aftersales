import { AlertTriangle, ArrowRight, BarChart3, Ban, Banknote, CheckCheck, ChevronDown, ChevronRight, ChevronUp, ClipboardList, FileCheck2, FileClock, FileText, Globe, HandCoins, Hash, Hourglass, Lightbulb, ListChecks, Mic, PhoneOff, Scale, Search, Target, Timer, Trophy, Wallet, Wrench, type LucideIcon } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { OrderDetail } from '../components/OrderDetail'
import { dashOrderVal } from '../lib/sortVals'
import { BarCard, HBarList } from '../components/charts'
import { Badge, Card, Empty, Field, ResetButton, GroupTag, Kpi, KpiGrid, Page, Select, TableWrap, CardLink, ExpandControls, SortTh, groupOptions, monthOptions, sortRows, toggleRow, useExpand, useSort, yearOptions } from '../components/ui'
import { dashboard } from '../calc/misc'
import { delayDays } from '../calc/orders'
import { GROUPS, MONTHS, groupColor, hasText } from '../lib/constants'
import { aed, date, pct, plural } from '../lib/format'
import { useGo, useInvoiceYears } from '../lib/hooks'
import { salesOverview } from '../calc/sales'
import { orderStatus } from '../calc/orders'
import { invoiceFlow, invoiceTracking, paymentFlow, paymentTracking } from '../calc/action'
import { useSectionStore } from '../store/charts'
import { ORDER_FLOW } from './Operations'
import { useData } from '../store/data'
import { usePageFilters, type Filters, type TrackFilter } from '../store/filters'

export const PLAN = '#257de0'
export const ACTUAL = '#f47230'
/** Sequential (one hue, light → dark) for aging severity. */
export const AGING_RAMP = ['#9cc3f0', '#5f9de6', '#257de0', '#1b5eaa', '#123f73']

/** Dashboard aging rows → AR & Recovery aging filter; pipeline rows → Order Status filter */
const DASH_AGING_KEYS = ['cur', 'b30', 'b60', 'b90', 'gt120']

export function Dashboard() {
  const { invoices, orders } = useData()
  const [f, set, reset] = usePageFilters('dashboard')
  const years = useInvoiceYears()
  // Cards open the matching page with the Dashboard's year / month / group carried over
  const go = useGo()
  const track = { grp: f.group, year: f.year, month: f.month, till: false, range: 'all' as const, timing: 'all' as const, targeted: false, client: '' }
  const d = useMemo(() => dashboard(invoices, orders, f), [invoices, orders, f])
  const monthly = d.monthly.map((m) => ({ month: MONTHS[m.m - 1], ...m }))

  // One summary per section, each from the same calculation as its own page
  const sales = useMemo(() => salesOverview(orders, invoices, { year: f.year, month: f.month, till: false, group: f.group, charts: true }), [orders, invoices, f])
  const ops = useMemo(() => orderStatus(orders, { group: f.group, year: f.year, status: 'all', sales: 'all', sort: 'value', challengesOnly: false, client: '' }), [orders, f])
  const invRows = useMemo(() => invoiceTracking(invoices, { ...track, status: 'all' }), [invoices, f]) // eslint-disable-line react-hooks/exhaustive-deps
  const inv = useMemo(() => invoiceFlow(invRows), [invRows])
  const pay = useMemo(() => paymentFlow(paymentTracking(invoices, { ...track, status: 'all' })), [invoices, f]) // eslint-disable-line react-hooks/exhaustive-deps

  const topGroup = [...sales.table].sort((a, b) => b.orderVal - a.orderVal)[0]
  const momData = sales.momRows.map((r) => { const [y, m] = r.key.split('-'); return { ...r, label: `${MONTHS[+m - 1]} ${y.slice(2)}` } })
  const pendingByGroup = GROUPS.map((g) => ({ group: g, amt: invRows.filter((r) => r.group === g).reduce((s, r) => s + Math.max(0, r.invPlan - r.invAmt), 0) })).filter((x) => x.amt > 0).sort((a, b) => b.amt - a.amt)

  // Orders by delay: sortable headings, rows open to show the order
  const sort = useSort('dashOrders')
  const det = useExpand()
  const shown = useMemo(() => sortRows(d.orderRows, sort.s, dashOrderVal).slice(0, 25), [d.orderRows, sort.s])

  const toSales = (p: Partial<Filters['salesOverview']> = {}) => go('salesOverview', { year: f.year, month: f.month, till: false, group: f.group, ...p }, '/sales')
  const toOrders = (status: string) => go('orders', { group: f.group, year: f.year, status, sales: 'all', challengesOnly: false, client: '' }, '/ops/orders')
  const toInv = (p: Partial<TrackFilter>) => go('invoiceTracking', { ...track, status: 'all', ...p }, '/finance/invoices')
  const toPay = (p: Partial<TrackFilter>) => go('paymentTracking', { ...track, status: 'all', ...p }, '/finance/payments')
  const opened = useSectionStore((st) => st.open)
  const setOpen = useSectionStore((st) => st.set)

  return (
    <Page title="Dashboard" subtitle={`Summary by area · open a section for its charts and details, or go to its page${f.year !== 'all' ? ` · ${f.year}` : ''}${f.group !== 'all' ? ` · ${f.group}` : ''}`}
      actions={<>
        <Field label="Year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={monthOptions()} /></Field>
        <Field label="Group"><Select value={f.group} onChange={(v) => set({ group: v })} options={groupOptions()} /></Field>
        <ResetButton onClick={reset} />
      </>}>
      <ExpandControls className="-mt-2 justify-end" onExpand={() => setOpen(SECTIONS, true)} onCollapse={() => setOpen(SECTIONS, false)} />

      {/* ── Sales ── */}
      <DashSection id="sales" icon={BarChart3} title="Sales" open={!!opened.sales} onToggle={(o) => setOpen(['sales'], o)} onOpenPage={() => toSales()} page="Sales Overview"
        summary={<>{plural(sales.total.received, 'order')} received worth <b>{aed(sales.total.orderVal)}</b>{topGroup?.orderVal ? <> · {topGroup.group} is {pct(topGroup.orderVal, sales.total.orderVal)} of the value</> : null}</>}
        cards={<KpiGrid cols={4}>
          <Kpi label="Orders received" value={sales.total.received} icon={Hash} sub={f.year === 'all' ? 'All years' : `Sales year ${f.year}`} hint="Open Sales Overview" onClick={() => toSales()} />
          <Kpi label="Order value (incl. tax)" value={aed(sales.total.orderVal)} icon={ClipboardList} hint="Open Sales Overview" onClick={() => toSales()} />
          <Kpi label="Average order" value={sales.total.received ? aed(sales.total.orderVal / sales.total.received) : '–'} icon={Scale} sub="Value per order" hint="Open Sales Overview" onClick={() => toSales()} />
          <Kpi label="Top group" value={topGroup?.orderVal ? topGroup.group : '–'} icon={Trophy} accent={topGroup ? groupColor(topGroup.group) : undefined} sub={topGroup?.orderVal ? `${aed(topGroup.orderVal)} · ${plural(topGroup.received, 'order')}` : 'No orders'} hint="Open Sales Overview for this group" onClick={() => topGroup && toSales({ group: topGroup.group })} />
        </KpiGrid>}>
        <div className="grid gap-4 xl:grid-cols-5">
          <BarCard className="xl:col-span-3" title="Order value by month" subtitle="By order Start Date, stacked by group · click a segment to open that group" data={momData} xKey="label" xLabel="Month" series={GROUPS.map((g) => ({ key: g, label: g, color: groupColor(g) }))} stacked fmt={aed}
            hint="Click to open Sales Overview for this group" onSelect={(_, s) => toSales(s ? { group: s } : {})} chartId="Dashboard sales by month" />
          <Card className="xl:col-span-2" title="By group" subtitle="Order value · click a group to open it" chart="Sales by group">
            <HBarList fmt={aed} empty="No orders" items={[...sales.table].filter((g) => g.orderVal > 0).sort((a, b) => b.orderVal - a.orderVal).map((g) => ({ key: g.group, label: <GroupTag group={g.group} />, value: g.orderVal, color: groupColor(g.group), sub: plural(g.received, 'order'), hint: `Open Sales Overview for ${g.group}`, onClick: () => toSales({ group: g.group }) }))} />
          </Card>
        </div>
      </DashSection>

      {/* ── Operations ── */}
      <DashSection id="ops" icon={Wrench} title="Operations" open={!!opened.ops} onToggle={(o) => setOpen(['ops'], o)} onOpenPage={() => toOrders('active')} page="Order Status"
        summary={<><b>{ops.stages.active.count}</b> active orders worth <b>{aed(ops.stages.active.value)}</b> · {ops.kpi.avgPct}% average completion{d.kpi.delayed ? <> · <span className="font-semibold text-red-700">{d.kpi.delayed} delayed</span></> : null}</>}
        cards={<KpiGrid cols={6}>
          <Kpi label="Orders booked" value={ops.stages.all.count} sub={aed(ops.stages.all.value)} icon={ClipboardList} hint="Open Order Status: all orders" onClick={() => toOrders('all')} />
          {ORDER_FLOW.map((s) => (
            <Kpi key={s.key} label={s.label} value={ops.stages[s.key].count} sub={aed(ops.stages[s.key].value)} accent={s.color} hint={`Open Order Status: ${s.label.toLowerCase()}`} onClick={() => toOrders(s.key)} />
          ))}
        </KpiGrid>}>
        <Card title={<CardLink onClick={() => toOrders('all')}>Orders by delay</CardLink>}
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
      </DashSection>

      {/* ── Invoices ── */}
      <DashSection id="inv" icon={FileText} title="Invoices" open={!!opened.inv} onToggle={(o) => setOpen(['inv'], o)} onOpenPage={() => toInv({})} page="Invoice Tracking"
        summary={<><b>{aed(inv.invoiced.value)}</b> invoiced of {aed(inv.planned.value)} planned ({pct(inv.invoiced.value, inv.planned.value)}){inv.pendingLate ? <> · <span className="font-semibold text-red-700">{plural(inv.pendingLate, 'item')} past plan date</span></> : null}</>}
        cards={<KpiGrid cols={5}>
          <Kpi label="Planned" value={aed(inv.planned.value)} sub={plural(inv.planned.count, 'invoice')} icon={FileClock} accent={PLAN} hint="Open Invoice Tracking: all planned" onClick={() => toInv({})} />
          <Kpi label="Invoiced" value={aed(inv.invoiced.value)} sub={`${pct(inv.invoiced.value, inv.planned.value)} of plan`} icon={FileCheck2} accent={ACTUAL} hint="Open Invoice Tracking: invoiced" onClick={() => toInv({ status: 'closed' })} />
          <Kpi label="Pending" value={aed(inv.pending.value)} sub={inv.pendingLate ? `${inv.pendingLate} past plan date` : plural(inv.pending.count, 'item')} tone={inv.pendingLate ? 'critical' : undefined} icon={Hourglass} hint="Open Invoice Tracking: to invoice" onClick={() => toInv({ status: 'open' })} />
          <Kpi label="Invoiced on time" value={inv.onTimePct === null ? '–' : `${inv.onTimePct}%`} sub={`${inv.onTime.count} on time · ${inv.delayed.count} delayed`} tone={inv.onTimePct === null ? undefined : inv.onTimePct >= 80 ? 'good' : inv.onTimePct >= 50 ? 'warning' : 'critical'} icon={Timer} hint="Open Invoice Tracking: invoiced late" onClick={() => toInv({ timing: 'delayed' })} />
          <Kpi label="Invoice achievement" value={d.kpi.invAch === null ? '–' : `${d.kpi.invAch}%`} sub={d.kpi.invAch === null ? 'No plan data' : d.kpi.invAch >= 100 ? 'On track' : 'Below plan'} tone={d.kpi.invAch === null ? undefined : d.kpi.invAch >= 100 ? 'good' : d.kpi.invAch >= 80 ? 'warning' : 'critical'} icon={Target} hint="Open Invoice Plan vs Actual" onClick={() => go('invPlan', { group: f.group, year: f.year, month: f.month, till: false, tag: 'all' }, '/finance/inv-plan')} />
        </KpiGrid>}>
        <div className="grid gap-4 xl:grid-cols-5">
          <BarCard className="xl:col-span-3" title="Invoicing: plan vs actual" subtitle={`${d.year} · planned by Invoice Plan Date, actual by Invoice Date`} data={monthly} xKey="month" xLabel="Month"
            series={[{ key: 'invPlan', label: 'Planned', color: PLAN }, { key: 'invAct', label: 'Invoiced', color: ACTUAL }]} fmt={aed}
            hint="Click to open Invoice Plan for this month"
            onSelect={(r) => go('invPlan', { group: f.group, year: d.year, month: String(r.m), till: false, tag: 'all' }, '/finance/inv-plan')} />
          <Card className="xl:col-span-2" title="Still to invoice by group" subtitle="Plan not yet invoiced · click a group to open it" chart="Pending by group">
            <HBarList fmt={aed} empty="Nothing left to invoice" items={pendingByGroup.map((g) => ({ key: g.group, label: <GroupTag group={g.group} />, value: g.amt, color: groupColor(g.group), hint: `Open Invoice Tracking: ${g.group} to invoice`, onClick: () => toInv({ grp: g.group, status: 'open' }) }))} />
          </Card>
        </div>
      </DashSection>

      {/* ── Payments ── */}
      <DashSection id="pay" icon={HandCoins} title="Payments" open={!!opened.pay} onToggle={(o) => setOpen(['pay'], o)} onOpenPage={() => toPay({})} page="Payment Tracking"
        summary={<><b>{aed(pay.collected.value)}</b> collected ({pct(pay.collected.value, pay.invoiced.value)} of invoiced) · {aed(pay.balance.value)} to collect{pay.overdue.value ? <> · <span className="font-semibold text-red-700">{aed(pay.overdue.value)} overdue</span></> : null}</>}
        cards={<KpiGrid cols={5}>
          <Kpi label="Invoiced" value={aed(pay.invoiced.value)} sub={plural(pay.invoiced.count, 'invoice')} icon={Banknote} accent={PLAN} hint="Open Payment Tracking: all invoiced" onClick={() => toPay({})} />
          <Kpi label="Collected" value={aed(pay.collected.value)} sub={`${pct(pay.collected.value, pay.invoiced.value)} of invoiced`} icon={HandCoins} accent={ACTUAL} hint="Open Payment Tracking: collected" onClick={() => toPay({ status: 'closed' })} />
          <Kpi label="Balance to collect" value={aed(pay.balance.value)} sub={plural(pay.balance.count, 'invoice')} icon={Wallet} hint="Open Payment Tracking: outstanding" onClick={() => toPay({ status: 'open' })} />
          <Kpi label="Overdue" value={aed(pay.overdue.value)} sub={`${plural(pay.overdue.count, 'invoice')} past due date`} tone={pay.overdue.value ? 'critical' : 'good'} icon={AlertTriangle} hint="Open Payment Tracking: overdue" onClick={() => toPay({ status: 'open', timing: 'overdue' })} />
          <Kpi label="Paid on time" value={pay.onTimePct === null ? '–' : `${pay.onTimePct}%`} sub={`${pay.onTime.count} on time · ${pay.delayed.count} late`} tone={pay.onTimePct === null ? undefined : pay.onTimePct >= 80 ? 'good' : pay.onTimePct >= 50 ? 'warning' : 'critical'} icon={Timer} hint="Open Payment Tracking: paid late" onClick={() => toPay({ timing: 'delayed' })} />
        </KpiGrid>}>
        <BarCard title="Collections: target vs actual" subtitle={`${d.year} · target by Target Date, actual by Payment Date`} data={monthly} xKey="month" xLabel="Month"
          series={[{ key: 'payTgt', label: 'Target', color: PLAN }, { key: 'payAct', label: 'Collected', color: ACTUAL }]} fmt={aed}
          hint="Click to open Payment Target for this month"
          onSelect={(r) => go('payTarget', { group: f.group, year: d.year, month: String(r.m), till: false }, '/finance/pay-target')} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title={<CardLink onClick={() => go('ar', { group: f.group, status: 'all', aging: 'all', client: '' }, '/finance/ar')}>AR aging</CardLink>} subtitle={`Open receivables · ${aed(d.totalOpen)}`} chart="AR aging">
            <HBarList fmt={aed} items={d.aging.map((a, i) => ({ key: a.label, label: a.label, value: a.amt, color: AGING_RAMP[i], sub: `${a.pct}%`, hint: `Open AR & Recovery: ${a.label}`, onClick: () => go('ar', { group: f.group, status: 'all', aging: DASH_AGING_KEYS[i], client: '' }, '/finance/ar') }))} />
          </Card>
          <Card title={<CardLink onClick={() => go('ar', { group: f.group, status: 'Overdue', aging: 'all', client: '' }, '/finance/ar')}>Top late payers</CardLink>} subtitle="Overdue amount by client" chart="Top late payers">
            <HBarList fmt={aed} empty="No overdue invoices" items={d.topLate.map((c) => ({ key: c.name, label: <span title={c.name}>{c.name}</span>, value: c.amt, sub: `${c.maxDays}d`, hint: `Open AR & Recovery for ${c.name}`, onClick: () => go('ar', { group: f.group, status: 'Overdue', aging: 'all', grade: 'all', notesOnly: false, client: c.name }, '/finance/ar') }))} />
          </Card>
          <Card title={<CardLink onClick={() => go('ar', { group: 'all', status: 'all', aging: 'all', client: '' }, '/finance/ar')}>AR by group</CardLink>} subtitle="Open receivables" chart="AR by group">
            <HBarList fmt={aed} empty="No open receivables" items={d.arByGroup.map((g) => ({ key: g.group, label: <GroupTag group={g.group} />, value: g.amt, color: groupColor(g.group), hint: `Open AR & Recovery for ${g.group}`, onClick: () => go('ar', { group: g.group, status: 'all', aging: 'all', client: '' }, '/finance/ar') }))} />
          </Card>
        </div>
      </DashSection>
    </Page>
  )
}

const SECTIONS = ['sales', 'ops', 'inv', 'pay']

/** A Dashboard area: summary line and figure cards always shown; Open shows its charts and details; the page link goes to its full page. */
function DashSection({ title, icon: Icon, summary, cards, children, open, onToggle, onOpenPage, page }: { id: string; title: string; icon: LucideIcon; summary: ReactNode; cards: ReactNode; children: ReactNode; open: boolean; onToggle: (open: boolean) => void; onOpenPage: () => void; page: string }) {
  return (
    <section className="card rounded-2xl border border-navy-100 bg-white/55 shadow-[0_1px_3px_rgba(11,37,69,0.06)]">
      <header onClick={() => onToggle(!open)} title={open ? 'Fold this section' : 'Open charts and details'} className="flex cursor-pointer flex-wrap items-center gap-3 rounded-t-2xl px-4 py-3 hover:bg-white/60">
        <span className="rounded-xl bg-navy-900 p-2 text-white"><Icon className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold text-navy-900">{title}</h2>
          <p className="text-[13px] text-ink-2">{summary}</p>
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); onOpenPage() }} title={`Open ${page}`}
          className="no-print inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-brand-600 hover:bg-brand-50">
          {page} <ArrowRight className="size-4" />
        </button>
        <button type="button" onClick={(e) => { e.stopPropagation(); onToggle(!open) }} aria-expanded={open}
          className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[13px] font-medium text-white hover:bg-navy-800">
          {open ? <>Fold <ChevronUp className="size-4" /></> : <>Open <ChevronDown className="size-4" /></>}
        </button>
      </header>
      <div className="space-y-4 px-4 pb-4">
        {cards}
        {open && children}
      </div>
    </section>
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

