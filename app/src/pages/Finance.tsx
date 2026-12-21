import clsx from 'clsx'
import { AlarmClock, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarCheck2, CalendarClock, CalendarX2, ChevronDown, ChevronRight, FastForward, FileCheck2, FileWarning, HandCoins, Hourglass, Landmark, StickyNote, Timer, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { BarCard, HBarList, Sparkline } from '../components/charts'
import { Badge, Card, Empty, ExpandControls, Expander, Field, FilterBar, GroupChips, GroupTag, Kpi, KpiGrid, Page, Segmented, Select, TableWrap, Toggle, SortTh, groupOptions, linkRow, monthOptions, sortRows, toggleRow, useExpand, useSort, yearOptions, type Tone } from '../components/ui'
import { AGING_BUCKETS, arRecovery, invoicePlan, latePayers, paymentTarget, rcOverview, type PvaResult, type Trend } from '../calc/finance'
import { MONTHS, groupColor, hasText } from '../lib/constants'
import { aed, date, money, pct, plural } from '../lib/format'
import { trackPatch, useGo, useInvoiceYears } from '../lib/hooks'
import { useData } from '../store/data'
import { usePageFilters } from '../store/filters'
import { ACTUAL, AGING_RAMP, PLAN } from './Overview'
import { InvoiceDetail } from '../components/InvoiceDetail'

/* ── R&C overview ───────────────────────────────────────────────────── */
export function RcOverview() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('rc')
  const years = useInvoiceYears()
  const d = useMemo(() => rcOverview(invoices, f), [invoices, f])
  const go = useGo()
  const yr = f.year
  const ex = useExpand()
  const t = d.total
  const sort = useSort()
  type RcLine = { name: string; invRaised: number; payColl: number; balance: number; payDue: number; notDue: number; maxDaysOD: number }
  const rcVal = (x: RcLine, k: string) => (k === 'name' ? x.name : x[k as Exclude<keyof RcLine, 'name'>])
  const groups = sortRows(d.groups, sort.s, rcVal).map((g) => ({ ...g, clients: sortRows(g.clients, sort.s, rcVal) }))

  return (
    <Page title="R&C Overview" subtitle="Invoice Raised by Invoice Date and Payment Collected by Payment Date in the period. Balance and Overdue are all-time snapshots.">
      <FilterBar onReset={reset}>
        <Field label="Period"><Segmented value={f.period} onChange={(v) => set({ period: v })} options={[{ value: 'all', label: 'Whole year' }, { value: 'quarterly', label: 'This quarter' }, { value: 'monthly', label: 'This month' }, { value: 'biweekly', label: 'Last 14 days' }, { value: 'weekly', label: 'Last 7 days' }]} /></Field>
        <Field label="Year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
        <Field label="Group"><Select value={f.group} onChange={(v) => set({ group: v })} options={groupOptions()} /></Field>
      </FilterBar>
      <KpiGrid cols={5}>
        <Kpi label="Invoice raised" value={aed(t.invRaised)} icon={FileCheck2} accent={PLAN} hint="Open Invoice Tracking: invoiced items" onClick={() => go('invoiceTracking', trackPatch({ grp: f.group, year: yr, status: 'closed' }), '/finance/invoices')} />
        <Kpi label="Payment collected" value={aed(t.payColl)} icon={HandCoins} accent={ACTUAL} hint="Open Payment Tracking: collected items" onClick={() => go('paymentTracking', trackPatch({ grp: f.group, year: yr, status: 'closed' }), '/finance/payments')} />
        <Kpi hint="Open AR & Recovery: all outstanding" onClick={() => go('ar', { group: f.group, status: 'all', aging: 'all', client: '' }, '/finance/ar')} label="Balance (all-time)" value={aed(t.balance)} icon={Wallet} sub={`${pct(t.allCollected, t.allInvoiced)} collected overall`} />
        <Kpi label="Overdue" value={aed(t.payDue)} icon={FileWarning} tone={t.payDue ? 'critical' : 'good'} hint="Open AR & Recovery: overdue" onClick={() => go('ar', { group: f.group, status: 'Overdue', aging: 'all', client: '' }, '/finance/ar')} />
        <Kpi label="Not yet due" value={aed(t.notDue)} icon={Hourglass} hint="Open AR & Recovery: not due" onClick={() => go('ar', { group: f.group, status: 'Not Due', aging: 'all', client: '' }, '/finance/ar')} />
      </KpiGrid>
      <BarCard title="Raised vs collected by group" subtitle="In the selected period · click a bar to open its invoices or payments" data={d.groups.map((g) => ({ group: g.name, invRaised: g.invRaised, payColl: g.payColl }))} xKey="group" xLabel="Group" series={[{ key: 'invRaised', label: 'Invoice raised', color: PLAN }, { key: 'payColl', label: 'Payment collected', color: ACTUAL }]} fmt={aed} height={240}
        hint="Click: invoices (blue) or payments (orange)"
        onSelect={(r, s) => s === 'payColl'
          ? go('paymentTracking', trackPatch({ grp: String(r.group), year: yr, status: 'closed' }), '/finance/payments')
          : go('invoiceTracking', trackPatch({ grp: String(r.group), year: yr, status: 'closed' }), '/finance/invoices')} />
      <Card title="By group and client" subtitle="Click a client to see their receivables" pad={false} right={<ExpandControls onExpand={() => ex.setAll(d.groups.map((g) => g.name))} onCollapse={ex.clear} />}>
        <TableWrap max={640}>
          <table className="tbl">
            <thead><tr><SortTh k="name" sort={sort} text>Group / client</SortTh><SortTh k="invRaised" sort={sort} className="r">Invoice raised</SortTh><SortTh k="payColl" sort={sort} className="r">Payment collected</SortTh><SortTh k="balance" sort={sort} className="r">Balance</SortTh><SortTh k="payDue" sort={sort} className="r">Overdue</SortTh><SortTh k="notDue" sort={sort} className="r">Not due</SortTh><SortTh k="maxDaysOD" sort={sort} className="r">Max days overdue</SortTh></tr></thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.name}>
                  <tr {...toggleRow(ex, g.name, 'bg-slate-50/80')}>
                    <td><Expander open={ex.has(g.name)} onClick={() => ex.toggle(g.name)}><GroupTag group={g.name} /><span className="text-xs text-ink-3">({g.clients.length})</span></Expander></td>
                    <td className="r font-semibold">{money(g.invRaised)}</td><td className="r font-semibold">{money(g.payColl)}</td><td className="r font-semibold">{money(g.balance)}</td>
                    <td className="r font-semibold">{money(g.payDue)}</td><td className="r">{money(g.notDue)}</td><td className="r">{g.maxDaysOD || '–'}</td>
                  </tr>
                  {ex.has(g.name) && g.clients.map((c) => (
                    <tr key={c.name} {...linkRow(() => go('ar', { group: g.name, status: 'all', aging: 'all', grade: 'all', notesOnly: false, client: c.name }, '/finance/ar'), `Open AR & Recovery for ${c.name}`)}>
                      <td className="max-w-72 truncate pl-12 text-ink-2" title={c.name}>{c.name}</td>
                      <td className="r">{money(c.invRaised)}</td><td className="r">{money(c.payColl)}</td><td className="r">{money(c.balance)}</td>
                      <td className="r">{c.payDue ? <span className="font-medium text-red-700">{money(c.payDue)}</span> : '–'}</td><td className="r">{money(c.notDue)}</td>
                      <td className="r">{c.hasOverdue ? <Badge tone={c.maxDaysOD > 90 ? 'critical' : c.maxDaysOD > 30 ? 'serious' : 'warning'}>{c.maxDaysOD}d</Badge> : '–'}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td><td className="r">{money(t.invRaised)}</td><td className="r">{money(t.payColl)}</td><td className="r">{money(t.balance)}</td><td className="r">{money(t.payDue)}</td><td className="r">{money(t.notDue)}</td><td /></tr></tfoot>
          </table>
        </TableWrap>
      </Card>
    </Page>
  )
}

/* ── AR & recovery ──────────────────────────────────────────────────── */
const healthTone = (days: number): Tone => (days > 90 ? 'critical' : days > 60 ? 'serious' : days > 0 ? 'warning' : 'good')

export function ArRecovery() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('ar')
  const d = useMemo(() => arRecovery(invoices, f), [invoices, f])
  const go = useGo()
  const unfiltered = f.status === 'all' && f.aging === 'all' && f.grade === 'all' && !f.notesOnly && !f.client
  const ex = useExpand()
  const det = useExpand()
  const sort = useSort()
  const arClients = sortRows(d.clients, sort.s, (c, k) => ({
    client: c.client, grade: c.grade === '–' ? null : c.grade, invoiced: c.rows.reduce((a, r) => a + r.invAmt, 0), total: c.total, days: c.maxDays,
  } as Record<string, string | number | null>)[k]).map((c) => ({ ...c, sorted: sortRows(c.rows, sort.s, (r, k) => ({
    client: r.inv, invDate: r.invDate, dueDate: r.payDueDate, invoiced: r.invAmt, total: r.payDue, days: r.daysOD,
  } as Record<string, string | number | null>)[k]) }))
  const k = d.kpi

  return (
    <Page title="AR & Recovery" subtitle="Outstanding receivables by client, with aging and recovery notes">
      <FilterBar onReset={reset}>
        <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} counts={d.chipCounts} badgeTitle="Overdue invoices" /></Field>
        <Field label="Status"><Segmented value={f.status} onChange={(v) => set({ status: v })} options={[{ value: 'all', label: 'All' }, { value: 'Overdue', label: 'Overdue' }, { value: 'Not Due', label: 'Not due' }]} /></Field>
        <Field label="Aging"><Select value={f.aging} onChange={(v) => set({ aging: v })} options={[{ value: 'all', label: 'Any age' }, { value: 'cur', label: '0–30 days (incl. not due)' }, { value: 'lt30', label: '< 30 days' }, { value: 'b30', label: '31–60 days' }, { value: 'b60', label: '61–90 days' }, { value: 'b90', label: '91–120 days' }, { value: 'gt30', label: '> 30 days' }, { value: 'gt60', label: '> 60 days' }, { value: 'gt90', label: '> 90 days' }, { value: 'gt120', label: '> 120 days' }]} /></Field>
        <Field label="Client grade"><Select value={f.grade} onChange={(v) => set({ grade: v })} options={[{ value: 'all', label: 'All grades' }, ...['A', 'B', 'C', 'D'].map((g) => ({ value: g, label: `Grade ${g}` }))]} /></Field>
        <Field label="Sort"><Select value={f.sort} onChange={(v) => { sort.clear(); set({ sort: v }) }} options={[{ value: 'outstanding', label: 'Outstanding' }, { value: 'days', label: 'Days overdue' }, { value: 'client', label: 'Client name' }]} /></Field>
        <Field label=" "><Toggle checked={f.notesOnly} onChange={(v) => set({ notesOnly: v })} label="With notes only" /></Field>
        {f.client && <Field label="Client"><button onClick={() => set({ client: '' })} title="Show all clients" className="inline-flex h-9 max-w-64 items-center gap-1.5 rounded-md bg-brand-50 px-3 text-sm font-medium text-brand-600 hover:bg-brand-50/70"><span className="truncate">{f.client}</span><span aria-hidden>✕</span></button></Field>}
      </FilterBar>

      <KpiGrid>
        <Kpi label="Total invoiced" value={aed(k.totInv)} icon={FileCheck2} hint="Open R&C Overview for this group" onClick={() => go('rc', { group: f.group, period: 'all', year: 'all' }, '/finance/rc')} />
        <Kpi label="Outstanding" value={aed(k.totOut)} icon={Wallet} sub="Show all" selected={f.status === 'all' && f.aging === 'all'} onClick={() => set({ status: 'all', aging: 'all' })} />
        <Kpi label="Overdue" value={aed(k.totOD)} icon={FileWarning} tone={k.totOD ? 'critical' : 'good'} sub={`${pct(k.totOD, k.totOut)} of outstanding`} selected={f.status === 'Overdue'} onClick={() => set({ status: f.status === 'Overdue' ? 'all' : 'Overdue' })} />
        <Kpi label="Not due" value={aed(k.totND)} icon={Hourglass} selected={f.status === 'Not Due'} onClick={() => set({ status: f.status === 'Not Due' ? 'all' : 'Not Due' })} />
        <Kpi label="Over 120 days" value={aed(k.tot120)} icon={AlarmClock} tone={k.tot120 ? 'critical' : 'good'} selected={f.aging === 'gt120'} onClick={() => set({ aging: f.aging === 'gt120' ? 'all' : 'gt120' })} />
        <Kpi label="Clients" value={k.clientsCount} icon={Users} sub="Clear filters" selected={unfiltered} onClick={() => set({ status: 'all', aging: 'all', grade: 'all', notesOnly: false, client: '' })} />
      </KpiGrid>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {d.aging.map((a, i) => (
          <button key={a.key} onClick={() => set({ aging: f.aging === a.key ? 'all' : a.key })}
            className={clsx('card rounded-xl border bg-white p-3 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition', f.aging === a.key ? 'border-navy-900 ring-2 ring-navy-900/10' : 'border-slate-200/80 hover:border-slate-300')}>
            <div className="flex items-center gap-2 text-xs font-medium text-ink-3"><span className="size-2.5 rounded-sm" style={{ background: AGING_RAMP[i] }} />{a.label}</div>
            <div className="mt-1 text-lg font-semibold">{aed(a.amount)}</div>
            <div className="text-xs text-ink-3">{plural(a.count, 'invoice')}</div>
          </button>
        ))}
      </div>

      <Card title={`${plural(d.clients.length, 'client')} · ${aed(d.grand)}`} subtitle={`${d.overdueCount} overdue · ${d.notDueCount} not due`} pad={false}
        right={<ExpandControls onExpand={() => ex.setAll(d.clients.map((c) => c.client))} onCollapse={() => { ex.clear(); det.clear() }} />}>
        {d.clients.length ? (
          <TableWrap max={720}>
            <table className="tbl">
              <thead><tr><SortTh k="client" sort={sort} text>Client / invoice</SortTh><SortTh k="grade" sort={sort} text>Grade</SortTh><SortTh k="invDate" sort={sort}>Invoice date</SortTh><SortTh k="dueDate" sort={sort}>Due date</SortTh><SortTh k="invoiced" sort={sort} className="r">Invoiced</SortTh><SortTh k="total" sort={sort} className="r">Outstanding</SortTh><SortTh k="days" sort={sort}>Days overdue</SortTh><th>Notes</th></tr></thead>
              <tbody>
                {arClients.map((c) => (
                  <Fragment key={c.client}>
                    <tr {...toggleRow(ex, c.client, 'bg-slate-50/80')}>
                      <td><Expander open={ex.has(c.client)} onClick={() => ex.toggle(c.client)}><span className="font-medium">{c.client}</span><span className="text-xs text-ink-3">({c.rows.length})</span></Expander></td>
                      <td>{c.grade !== '–' ? <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold">{c.grade}</span> : <span className="text-ink-4">–</span>}</td>
                      <td colSpan={2} className="text-xs text-ink-3">{c.creditDays} credit days</td>
                      <td />
                      <td className="r font-semibold">{money(c.total)}</td>
                      <td>{c.maxDays > 0 ? <Badge tone={healthTone(c.maxDays)}>max {c.maxDays}d</Badge> : <Badge tone="good">Current</Badge>}</td>
                      <td>{c.rows.some((r) => hasText(r.notes)) && <StickyNote className="size-4 text-ink-4" />}</td>
                    </tr>
                    {ex.has(c.client) && c.sorted.map((r) => { const i = c.rows.indexOf(r); const k = `${c.client}|${i}`, o = det.has(k); return (
                      <Fragment key={i}>
                      <tr {...toggleRow(det, k, o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                        <td className="pl-12 text-ink-2"><div className="flex items-center gap-1">{o ? <ChevronDown className="size-3.5 text-ink-4" /> : <ChevronRight className="size-3.5 text-ink-4" />}{r.inv || '—'}</div><div className="text-xs text-ink-3"><GroupTag group={r.group} /> {r.project && `· ${r.project}`}</div></td>
                        <td />
                        <td className="whitespace-nowrap text-ink-2">{date(r.invDate)}</td>
                        <td className="whitespace-nowrap text-ink-2">{date(r.payDueDate)}</td>
                        <td className="r">{money(r.invAmt)}</td>
                        <td className="r">{money(r.payDue)}</td>
                        <td>{r.status === 'Overdue' ? <Badge tone={healthTone(r.daysOD)}>{r.daysOD}d</Badge> : <Badge tone="neutral">{r.status || 'Not due'}</Badge>}</td>
                        <td className="max-w-xs text-xs text-ink-2">{hasText(r.notes) ? r.notes : ''}</td>
                      </tr>
                      {o && <tr className="bg-brand-50/40"><td colSpan={8} className="pl-17"><InvoiceDetail r={r} /></td></tr>}
                      </Fragment>
                    ) })}
                  </Fragment>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={5}>Total — {plural(d.invoiceCount, 'invoice')}</td><td className="r">{money(d.grand)}</td><td colSpan={2} /></tr></tfoot>
            </table>
          </TableWrap>
        ) : <Empty title="No receivables match these filters" />}
      </Card>
      <p className="text-xs text-ink-3">Aging buckets: {AGING_BUCKETS.map((b) => b.label).join(' · ')}. Grades come from the client grade list.</p>
    </Page>
  )
}

/* ── Late payers ────────────────────────────────────────────────────── */
const TREND: Record<Trend, { tone: Tone; label: string; icon: typeof TrendingUp }> = {
  worse: { tone: 'critical', label: 'Worsening', icon: TrendingUp },
  better: { tone: 'good', label: 'Improving', icon: TrendingDown },
  stable: { tone: 'neutral', label: 'Stable', icon: ArrowRight },
}

export function LatePayers() {
  const late = useData((s) => s.late)
  const [f, set, reset] = usePageFilters('late')
  const d = useMemo(() => latePayers(late, f), [late, f])
  const go = useGo()
  const sort = useSort()
  const lateClients = sortRows(d.clients, sort.s, (c, k) => ({
    name: c.name, group: c.group, count: c.count, avg: c.avg, max: c.max, risk: c.avg, trend: c.trend, total: c.total,
  } as Record<string, string | number>)[k])
  return (
    <Page title="Late Payers" subtitle="Derived live from invoices paid after their Payment Due Date">
      <FilterBar onReset={reset}>
        <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} /></Field>
        <Field label="Minimum late payments"><Segmented value={f.min} onChange={(v) => set({ min: v })} options={['1', '2', '3', '5'].map((n) => ({ value: n, label: `${n}+` }))} /></Field>
        <Field label="Trend"><Segmented value={f.trend} onChange={(v) => set({ trend: v })} options={[{ value: 'all', label: 'All' }, { value: 'worse', label: 'Worsening' }, { value: 'better', label: 'Improving' }, { value: 'stable', label: 'Stable' }]} /></Field>
        <Field label="Sort"><Select value={f.sort} onChange={(v) => { sort.clear(); set({ sort: v }) }} options={[{ value: 'avgDays', label: 'Average days late' }, { value: 'maxDays', label: 'Worst delay' }, { value: 'count', label: 'Number of late payments' }]} /></Field>
      </FilterBar>
      <KpiGrid cols={4}>
        <Kpi label="Late-paying clients" value={d.all} icon={Users} selected={f.trend === 'all'} onClick={() => set({ trend: 'all' })} />
        <Kpi label="Average days late" value={`${d.avgAll}d`} icon={Timer} sub="Sort by average delay" selected={f.sort === 'avgDays'} onClick={() => set({ sort: 'avgDays' })} />
        <Kpi label="Getting worse" value={d.worsening} icon={ArrowUpRight} tone={d.worsening ? 'critical' : 'good'} sub="Recent payments later" selected={f.trend === 'worse'} onClick={() => set({ trend: f.trend === 'worse' ? 'all' : 'worse' })} />
        <Kpi label="Improving" value={d.improving} icon={ArrowDownRight} tone="good" sub="Recent payments sooner" selected={f.trend === 'better'} onClick={() => set({ trend: f.trend === 'better' ? 'all' : 'better' })} />
      </KpiGrid>
      <div className="grid gap-4">
        <Card title="Clients" subtitle="Click a client to see what they still owe" pad={false}>
          {d.clients.length ? (
            <TableWrap max={640}>
              <table className="tbl">
                <thead><tr><SortTh k="name" sort={sort} text>Client</SortTh><SortTh k="group" sort={sort} text>Group</SortTh><SortTh k="count" sort={sort} className="r">Late payments</SortTh><SortTh k="avg" sort={sort} className="r">Avg late</SortTh><SortTh k="max" sort={sort} className="r">Worst</SortTh><SortTh k="risk" sort={sort}>Risk</SortTh><SortTh k="trend" sort={sort} text>Trend</SortTh><th>Last 8 (days late)</th><SortTh k="total" sort={sort} className="r">Amount paid late</SortTh></tr></thead>
                <tbody>
                  {lateClients.map((c) => {
                    const t = TREND[c.trend]
                    const risk: Tone = c.avg > 90 ? 'critical' : c.avg > 30 ? 'warning' : 'good'
                    return (
                      <tr key={c.name} id={`late-${c.name}`} {...linkRow(() => go('ar', { group: f.group, status: 'all', aging: 'all', grade: 'all', notesOnly: false, client: c.name }, '/finance/ar'), `Open AR & Recovery for ${c.name}`, 'scroll-mt-24')}>
                        <td className="max-w-64 truncate font-medium" title={c.name}>{c.name}<div className="text-xs font-normal text-ink-3">{c.creditDays} credit days</div></td>
                        <td><GroupTag group={c.group} /></td>
                        <td className="r">{c.count}</td>
                        <td className="r font-semibold">{c.avg}d</td>
                        <td className="r">{c.max}d</td>
                        <td><Badge tone={risk}>{risk === 'critical' ? 'High' : risk === 'warning' ? 'Medium' : 'Low'}</Badge></td>
                        <td><span className="inline-flex items-center gap-1 text-xs font-medium text-ink-2"><t.icon className="size-3.5" />{t.label}</span></td>
                        <td title={`Days late, oldest → latest: ${c.recent.join(', ')}`}><Sparkline values={c.recent} color={groupColor(c.group)} /></td>
                        <td className="r">{aed(c.total)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
          ) : <Empty title="No late payers match these filters" />}
        </Card>
        <Card title="Average days late" subtitle="Top 10 clients" className="max-w-3xl">
          <HBarList fmt={(v) => `${v}d`} items={[...d.clients].sort((a, b) => b.avg - a.avg).slice(0, 10).map((c) => ({ key: c.name, label: <span title={c.name}>{c.name}</span>, value: c.avg, color: groupColor(c.group), hint: 'Show this client in the table', onClick: () => flash(`late-${c.name}`) }))} />
        </Card>
      </div>
    </Page>
  )
}

/* ── Plan vs actual (shared) ────────────────────────────────────────── */
/** Month bar click: filter to that month (exact month); click it again to clear. */
function monthPick(f: { month: string; till: boolean }, set: (p: { month: string; till: boolean }) => void) {
  const on = (m: string) => f.month === m && !f.till
  return {
    isSelected: (r: Record<string, string | number>) => on(String(r.m)),
    onSelect: (r: Record<string, string | number>) => set({ month: on(String(r.m)) ? 'all' : String(r.m), till: false }),
  }
}

/** Scroll to a table row and flash it. */
function flash(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.animate([{ background: '#e6f4fa' }, { background: '#e6f4fa' }, { background: 'transparent' }], { duration: 1800 })
}
function PvaTable({ d: full, planLabel, actLabel, tagBadges, tag = 'all', openClient, openHint }: { d: PvaResult; planLabel: string; actLabel: string; tagBadges: (tags: Set<string>) => React.ReactNode; tag?: string; openClient: (client: string, group: string) => void; openHint: string }) {
  const ex = useExpand()
  // A timing card keeps only clients carrying that flag; group and total rows add up what is shown
  const d = useMemo<PvaResult>(() => {
    if (tag === 'all') return full
    const sum = <T extends { plan: number; actual: number; planCnt: number; actCnt: number }>(xs: T[]) =>
      xs.reduce((t, x) => ({ plan: t.plan + x.plan, actual: t.actual + x.actual, planCnt: t.planCnt + x.planCnt, actCnt: t.actCnt + x.actCnt }), { plan: 0, actual: 0, planCnt: 0, actCnt: 0 })
    const groups = full.groups
      .map((g) => { const clients = g.clients.filter((c) => c.tags.has(tag)); return { ...g, ...sum(clients), clients } })
      .filter((g) => g.clients.length)
    return { ...full, groups, total: sum(groups) }
  }, [full, tag])
  const sort = useSort()
  type PvaLine = { plan: number; actual: number; planCnt: number; actCnt: number }
  const pv = (x: PvaLine, k: string) => (k === 'var' ? x.actual - x.plan : k === 'ach' ? (x.plan ? x.actual / x.plan : null) : x[k as keyof PvaLine])
  const groups = sortRows(d.groups, sort.s, (g, k) => (k === 'name' ? g.group : pv(g, k))).map((g) => ({ ...g, clients: sortRows(g.clients, sort.s, (c, k) => (k === 'name' ? c.client : pv(c, k))) }))
  if (!d.groups.length) return <Empty title="No data for this selection" />
  return (
    <>
    <ExpandControls className="justify-end px-4 pt-2" onExpand={() => ex.setAll(d.groups.map((g) => g.group))} onCollapse={ex.clear} />
    <TableWrap max={640}>
      <table className="tbl">
        <thead><tr><SortTh k="name" sort={sort} text>Group / client</SortTh><SortTh k="plan" sort={sort} className="r">{planLabel}</SortTh><SortTh k="planCnt" sort={sort} className="r">#</SortTh><SortTh k="actual" sort={sort} className="r">{actLabel}</SortTh><SortTh k="actCnt" sort={sort} className="r">#</SortTh><SortTh k="var" sort={sort} className="r">Variance</SortTh><SortTh k="ach" sort={sort} className="r">Achieved</SortTh><th>Flags</th></tr></thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.group}>
              <tr {...toggleRow(ex, g.group, 'bg-slate-50/80')}>
                <td><Expander open={ex.has(g.group)} onClick={() => ex.toggle(g.group)}><GroupTag group={g.group} /><span className="text-xs text-ink-3">({g.clients.length})</span></Expander></td>
                <td className="r font-semibold">{money(g.plan)}</td><td className="r text-ink-3">{g.planCnt}</td>
                <td className="r font-semibold">{money(g.actual)}</td><td className="r text-ink-3">{g.actCnt}</td>
                <td className={clsx('r font-semibold', g.actual - g.plan < 0 ? 'text-red-700' : 'text-green-700')}>{money(g.actual - g.plan)}</td>
                <td className="r">{pct(g.actual, g.plan)}</td>
                <td>{tagBadges(g.tags)}</td>
              </tr>
              {ex.has(g.group) && g.clients.map((c) => (
                <tr key={c.client} {...linkRow(() => openClient(c.client, g.group), `${openHint} for ${c.client}`)}>
                  <td className="max-w-72 truncate pl-12 text-ink-2" title={c.client}>
                    {c.client}
                    <div className="text-[11px] text-ink-3">{[...c.planMonths].sort().map((m) => MONTHS[+m.slice(5) - 1]).join(', ') || '–'} → {[...c.actMonths].sort().map((m) => MONTHS[+m.slice(5) - 1]).join(', ') || '–'}</div>
                  </td>
                  <td className="r">{money(c.plan)}</td><td className="r text-ink-3">{c.planCnt || ''}</td>
                  <td className="r">{money(c.actual)}</td><td className="r text-ink-3">{c.actCnt || ''}</td>
                  <td className={clsx('r', c.actual - c.plan < 0 ? 'text-red-700' : 'text-green-700')}>{money(c.actual - c.plan)}</td>
                  <td className="r">{pct(c.actual, c.plan)}</td>
                  <td>{tagBadges(c.tags)}</td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
        <tfoot><tr><td>Total</td><td className="r">{money(d.total.plan)}</td><td className="r">{d.total.planCnt}</td><td className="r">{money(d.total.actual)}</td><td className="r">{d.total.actCnt}</td><td className="r">{money(d.total.actual - d.total.plan)}</td><td className="r">{pct(d.total.actual, d.total.plan)}</td><td /></tr></tfoot>
      </table>
    </TableWrap>
    </>
  )
}

function PvaFilters({ f, set, reset }: { f: { year: string; month: string; till: boolean; group: string; chart: boolean }; set: (p: Partial<typeof f>) => void; reset: () => void }) {
  const years = useInvoiceYears()
  return (
    <FilterBar onReset={reset}>
      <Field label="Year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
      <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v, till: v === 'all' ? false : f.till })} options={monthOptions()} /></Field>
      <Field label=" "><Toggle checked={f.till} disabled={f.month === 'all'} onChange={(v) => set({ till: v })} label="Year to month" /></Field>
      <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} /></Field>
      <Field label=" "><Toggle checked={f.chart} onChange={(v) => set({ chart: v })} label="Show chart" /></Field>
    </FilterBar>
  )
}

export function InvoicePlan() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('invPlan')
  const d = useMemo(() => invoicePlan(invoices, f), [invoices, f])
  const go = useGo()
  const tagCard = (t: string) => ({ selected: f.tag === t, onClick: () => set({ tag: f.tag === t ? 'all' : t }) })
  const tm = d.timing
  return (
    <Page title="Invoice Plan vs Actual" subtitle="Planned by Invoice Plan Date; actual by Invoice Date">
      <PvaFilters f={f} set={set} reset={reset} />
      {d.noPlanDates && <div className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">No Invoice Plan Dates found in the sheet — planned amounts will be empty.</div>}
      <KpiGrid cols={6}>
        <Kpi label="Planned" value={aed(d.total.plan)} sub={plural(d.total.planCnt, 'invoice')} icon={CalendarClock} accent={PLAN} hint="Open Invoice Tracking: all planned items" onClick={() => go('invoiceTracking', trackPatch({ grp: f.group, year: f.year, month: f.month, till: f.till, status: 'all' }), '/finance/invoices')} />
        <Kpi label="Invoiced" value={aed(d.total.actual)} sub={`${pct(d.total.actual, d.total.plan)} of plan`} icon={FileCheck2} accent={ACTUAL} hint="Open Invoice Tracking: invoiced items" onClick={() => go('invoiceTracking', trackPatch({ grp: f.group, year: f.year, month: f.month, till: f.till, status: 'closed' }), '/finance/invoices')} />
        <Kpi label="On schedule" value={aed(tm.onPlan.amt)} sub={plural(tm.onPlan.cnt, 'invoice')} icon={CalendarCheck2} tone="good" {...tagCard('onplan')} />
        <Kpi label="Backlog cleared" value={aed(tm.backlog.amt)} sub={`${tm.backlog.cnt} planned earlier`} icon={Landmark} tone="warning" {...tagCard('backlog')} />
        <Kpi label="In advance" value={aed(tm.advance.amt)} sub={`${tm.advance.cnt} planned later`} icon={FastForward} {...tagCard('advance')} />
        <Kpi label="Still pending" value={aed(tm.pending.amt)} sub={`${tm.pending.cnt} past plan, not raised`} icon={CalendarX2} tone={tm.pending.cnt ? 'critical' : 'good'} hint="Open Invoice Tracking: not invoiced, past plan date" onClick={() => go('invoiceTracking', trackPatch({ grp: f.group, status: 'open', range: 'overdue' }), '/finance/invoices')} />
      </KpiGrid>
      {f.chart && <BarCard title="By month" subtitle="Click a month to filter" data={d.months.map((m) => ({ month: MONTHS[m.m - 1], m: m.m, plan: m.plan, actual: m.actual }))} xKey="month" xLabel="Month" series={[{ key: 'plan', label: 'Planned', color: PLAN }, { key: 'actual', label: 'Invoiced', color: ACTUAL }]} fmt={aed} {...monthPick(f, set)} />}
      <Card title="By group and client" subtitle="Client rows show plan months → invoice months · click a client to see their invoices" pad={false}>
        <PvaTable d={d} tag={f.tag} planLabel="Planned" actLabel="Invoiced" openHint="Open Invoice Tracking"
          openClient={(c, g) => go('invoiceTracking', trackPatch({ grp: g, year: f.year, month: f.month, till: f.till, status: 'all', client: c }), '/finance/invoices')} tagBadges={(t) => (
          <div className="flex flex-wrap gap-1">
            {t.has('backlog') && <Badge tone="warning">Backlog</Badge>}
            {t.has('onplan') && <Badge tone="good">On plan</Badge>}
            {t.has('advance') && <Badge tone="info">Advance</Badge>}
          </div>
        )} />
      </Card>
    </Page>
  )
}

export function PaymentTarget() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('payTarget')
  const d = useMemo(() => paymentTarget(invoices, f), [invoices, f])
  const gap = d.total.plan - d.total.actual
  const go = useGo()
  const open = (status: 'all' | 'open' | 'closed', extra: object = {}) => go('paymentTracking', trackPatch({ grp: f.group, status, ...extra }), '/finance/payments')
  return (
    <Page title="Payment Target vs Actual" subtitle="Target = invoice amount by Payment Due month. Collected is counted in the due month (or payment month if no due date).">
      <PvaFilters f={f} set={set} reset={reset} />
      <KpiGrid cols={4}>
        <Kpi label="Target" value={aed(d.total.plan)} sub={plural(d.total.planCnt, 'invoice')} icon={CalendarClock} accent={PLAN} hint="Open Payment Tracking: all invoiced items" onClick={() => open('all')} />
        <Kpi label="Collected" value={aed(d.total.actual)} sub={plural(d.total.actCnt, 'payment')} icon={HandCoins} accent={ACTUAL} hint="Open Payment Tracking: collected items" onClick={() => open('closed')} />
        <Kpi label="Achieved" value={pct(d.total.actual, d.total.plan)} icon={CalendarCheck2} tone={d.total.plan && d.total.actual / d.total.plan >= 0.8 ? 'good' : 'warning'} hint="Open Payment Tracking: collected on time" onClick={() => open('all', { timing: 'ontime' })} />
        <Kpi label="Gap" value={aed(Math.max(0, gap))} icon={FileWarning} tone={gap > 0 ? 'serious' : 'good'} hint="Open Payment Tracking: balance still to collect" onClick={() => open('open')} />
      </KpiGrid>
      {f.chart && <BarCard title="By month" subtitle="Click a month to filter" data={d.months.map((m) => ({ month: MONTHS[m.m - 1], m: m.m, plan: m.plan, actual: m.actual }))} xKey="month" xLabel="Month" series={[{ key: 'plan', label: 'Target', color: PLAN }, { key: 'actual', label: 'Collected', color: ACTUAL }]} fmt={aed} {...monthPick(f, set)} />}
      <Card title="By group and client" subtitle="Client rows show due months → payment months · click a client to see their invoices" pad={false}>
        <PvaTable d={d} planLabel="Target" actLabel="Collected" openHint="Open Payment Tracking"
          openClient={(c, g) => open('all', { grp: g, client: c })} tagBadges={(t) => t.has('early') ? <Badge tone="good">Paid early</Badge> : null} />
      </Card>
    </Page>
  )
}
