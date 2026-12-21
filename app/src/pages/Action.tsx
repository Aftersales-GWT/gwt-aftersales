import clsx from 'clsx'
import { CalendarClock, ChevronDown, ChevronRight, Coins, FileWarning, Hash, Wallet } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Badge, Card, Empty, ExpandControls, Expander, Field, FilterBar, Flow, FlowArrow, FlowCard, FlowSplit, StatusDot, GroupTag, Kpi, KpiGrid, Page, PickChip, Segmented, Select, TableWrap, Toggle, groupOptions, monthOptions, linkRow, sortRows, SortTh, toggleRow, useExpand, useSort, yearOptions, type Opt, type Tone } from '../components/ui'
import {
  cashInflow, contractValue, invoiceFlow, paymentFlow, groupTree, invState, invTrackDate, invoiceTracking, paymentTracking, renewals, splitTill, type CashEntry, type InvState,
} from '../calc/action'
import { GROUPS } from '../lib/constants'
import { daysUntil } from '../lib/dates'
import { aed, compact, date, pct, plural } from '../lib/format'
import { ACTUAL, PLAN } from './Overview'
import { useContractYears, useGo, useInvoiceYears } from '../lib/hooks'
import { InvoiceDetail } from '../components/InvoiceDetail'
import type { Invoice, Order } from '../lib/types'
import { useData } from '../store/data'
import { usePageFilters, type TrackFilter } from '../store/filters'

const RANGES: Opt[] = [
  { value: 'all', label: 'Any time' },
  { value: 'overdue', label: 'Overdue' },
  { value: '30', label: 'Next 30 days' },
  { value: '90', label: 'Next 90 days' },
  { value: '180', label: 'Next 180 days' },
  { value: '365', label: 'Next 12 months' },
]

const TIMING_LABEL: Record<TrackFilter['timing'], string> = { all: '', ontime: 'On time', delayed: 'Delayed', overdue: 'Overdue', upcoming: 'Upcoming' }

/** Year/Month and Range both narrow by date, so picking one clears the other. */
function TrackFilters({ f, set, reset, years, groups, statusLabels, rangeLabel }: { f: TrackFilter; set: (p: Partial<TrackFilter>) => void; reset: () => void; years: number[]; groups: Opt[]; statusLabels: [string, string]; rangeLabel: string }) {
  return (
    <FilterBar onReset={reset}>
      <Field label="Status">
        <Segmented value={f.status} onChange={(v) => set({ status: v })} options={[{ value: 'open', label: statusLabels[0] }, { value: 'closed', label: statusLabels[1] }, { value: 'all', label: 'All' }]} />
      </Field>
      <Field label="Year"><Select value={f.year} onChange={(v) => set({ year: v, ...(v !== 'all' && { range: 'all' }) })} options={yearOptions(years)} /></Field>
      <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v, ...(v !== 'all' ? { range: 'all' } : { till: false }) })} options={monthOptions()} /></Field>
      <Field label=" "><Toggle checked={f.till} disabled={f.month === 'all'} onChange={(v) => set({ till: v })} label="Till month" /></Field>
      <Field label={rangeLabel}><Select value={f.range} onChange={(v) => set({ range: v as TrackFilter['range'], ...(v !== 'all' && { year: 'all', month: 'all', till: false }) })} options={RANGES} /></Field>
      <Field label="Group"><Select value={f.grp} onChange={(v) => set({ grp: v })} options={groups} /></Field>
      {f.client && <PickChip label="Client" value={f.client} onClear={() => set({ client: '' })} />}
      {(f.timing !== 'all' || f.targeted) && (
        <Field label="Card filter">
          <button onClick={() => set({ timing: 'all', targeted: false })} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-navy-900 px-3 text-[12.5px] font-medium text-white hover:bg-navy-800" title="Clear the card filter">
            {[f.targeted && 'Targeted', f.timing !== 'all' && TIMING_LABEL[f.timing]].filter(Boolean).join(' · ')} <span aria-hidden>✕</span>
          </button>
        </Field>
      )}
    </FilterBar>
  )
}

function Section({ title, count, total, tone, children }: { title: string; count: number; total: string; tone: 'info' | 'warning' | 'critical'; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title={open ? 'Fold this section' : 'Open this section'}
        className="-mx-1 flex flex-wrap items-center gap-2 rounded-md px-1 py-0.5 text-left hover:bg-slate-50">
        {open ? <ChevronDown className="size-4 text-ink-4" /> : <ChevronRight className="size-4 text-ink-4" />}
        <Badge tone={tone}>{title}</Badge>
        <span className="text-xs text-ink-3">{plural(count, 'item')} · {total}</span>
      </button>
      {open && children}
    </div>
  )
}

/* ── Contract renewals ──────────────────────────────────────────────── */
function urgency(d: string | null): { tone: Tone; text: string } | null {
  const n = daysUntil(d)
  if (n === null) return null
  if (n < 0) return { tone: 'critical', text: `Expired ${-n}d ago` }
  if (n <= 30) return { tone: 'critical', text: `${n}d left` }
  if (n <= 90) return { tone: 'serious', text: `${n}d left` }
  return { tone: 'neutral', text: `${n}d left` }
}

function RenewalTable({ rows: all }: { rows: Order[] }) {
  const go = useGo()
  const sort = useSort()
  const rows = useMemo(() => sortRows(all, sort.s, (r, k) => ({
    client: r.client, proj: r.proj, group: r.group, start: r.startDate, end: r.endDate, value: contractValue(r), status: r.status,
  } as Record<string, SortVal>)[k]), [all, sort.s])
  if (!rows.length) return <Empty title="No contracts" />
  return (
    <TableWrap max={620}>
      <table className="tbl">
        <thead><tr><SortTh k="client" sort={sort} text>Client</SortTh><SortTh k="proj" sort={sort} text>Project</SortTh><SortTh k="group" sort={sort} text>Group</SortTh><SortTh k="start" sort={sort}>Start</SortTh><SortTh k="end" sort={sort} text>End</SortTh><SortTh k="end" sort={sort} text>Urgency</SortTh><SortTh k="value" sort={sort} className="r">Value</SortTh><SortTh k="status" sort={sort} text>Status</SortTh></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const u = urgency(r.endDate)
            return (
              <tr key={i} {...(r.client ? linkRow(() => go('orders', { client: r.client, group: 'all', year: 'all', status: 'all', sales: 'all', challengesOnly: false }, '/ops/orders'), `Open Order Status for ${r.client}`) : {})}>
                <td className="max-w-64 truncate font-medium" title={r.client}>{r.client || '—'}</td>
                <td className="text-ink-3">{r.proj || '—'}</td>
                <td><GroupTag group={r.group} /></td>
                <td className="whitespace-nowrap text-ink-2">{date(r.startDate)}</td>
                <td className="whitespace-nowrap font-medium">{date(r.endDate)}</td>
                <td>{u ? <Badge tone={u.tone}>{u.text}</Badge> : <span className="text-ink-4">—</span>}</td>
                <td className="r">{aed(contractValue(r))}</td>
                <td><Badge tone={['Closed', 'Renewed'].includes(r.status) ? 'good' : 'neutral'} icon={false}>{r.status || '—'}</Badge></td>
              </tr>
            )
          })}
        </tbody>
        <tfoot><tr><td colSpan={6}>Total — {plural(rows.length, 'contract')}</td><td className="r">{aed(rows.reduce((s, r) => s + contractValue(r), 0))}</td><td /></tr></tfoot>
      </table>
    </TableWrap>
  )
}

export function Renewals() {
  const orders = useData((s) => s.orders)
  const [f, set, reset] = usePageFilters('renewals')
  const years = useContractYears()
  const rows = useMemo(() => renewals(orders, f), [orders, f])
  const split = splitTill(rows, f, (r) => r.endDate)
  const val = (rs: Order[]) => aed(rs.reduce((s, r) => s + contractValue(r), 0))
  // Card filters use the End date range (and clear Year/Month, like the range dropdown does)
  const setRange = (r: TrackFilter['range']) => set(f.range === r ? { range: 'all' } : { range: r, year: 'all', month: 'all', till: false })
  // Card counts ignore the range so they don't collapse to the card that's selected
  const unranged = useMemo(() => renewals(orders, { ...f, range: 'all' }), [orders, f])
  const expiring30 = unranged.filter((r) => { const n = daysUntil(r.endDate); return n !== null && n >= 0 && n <= 30 }).length
  const expired = unranged.filter((r) => (daysUntil(r.endDate) ?? 1) < 0).length

  return (
    <Page title="Contract Renewals" subtitle="AMC and O&M contracts by End Date. Set Status to Closed or Renewed in the sheet to remove a contract from the Open list.">
      <TrackFilters f={f} set={set} reset={reset} years={years} groups={[{ value: 'all', label: 'AMC + O&M' }, { value: 'AMC', label: 'AMC' }, { value: 'O&M', label: 'O&M' }]} statusLabels={['Open', 'Closed']} rangeLabel="End date" />
      <KpiGrid cols={4}>
        <Kpi label="Contracts" value={unranged.length} sub={val(unranged)} icon={Hash} selected={f.range === 'all'} onClick={() => set({ range: 'all' })} />
        <Kpi label="Contract value" value={val(unranged)} icon={Wallet} sub="All contracts" selected={f.range === 'all'} onClick={() => set({ range: 'all' })} />
        <Kpi label="Expiring in 30 days" value={expiring30} icon={CalendarClock} tone={expiring30 ? 'serious' : 'good'} sub="Renew soon" selected={f.range === '30'} onClick={() => setRange('30')} />
        <Kpi label="Already expired" value={expired} icon={FileWarning} tone={expired ? 'critical' : 'good'} sub="Past end date" selected={f.range === 'overdue'} onClick={() => setRange('overdue')} />
      </KpiGrid>
      <Card pad={!split ? false : true} title={split ? undefined : `${plural(rows.length, 'contract')} · ${val(rows)}`}>
        {split ? (
          <div className="space-y-6">
            <Section title="Expiring in selected month" count={split.current.length} total={val(split.current)} tone="info"><RenewalTable rows={split.current} /></Section>
            <Section title="Overdue — ended before selected month" count={split.before.length} total={val(split.before)} tone="warning"><RenewalTable rows={split.before} /></Section>
          </div>
        ) : rows.length ? <RenewalTable rows={rows} /> : <Empty title="No contracts match the current filter" hint="Try changing the Year, Month, Status or Group filter." />}
      </Card>
    </Page>
  )
}

/* ── Group → client → item tree used by invoice and payment tracking ── */
interface Col<T> { head: string; cell: (r: T) => ReactNode; r?: boolean; sum?: (rows: T[]) => ReactNode; /** sort value */ v?: (r: T) => SortVal }
type SortVal = string | number | null | undefined
/** Group / client sort value: amounts add up, dates and text take the earliest. */
function aggVal<T>(rows: T[], v?: (r: T) => SortVal): SortVal {
  if (!v) return null
  const vs = rows.map(v).filter((x) => x !== null && x !== undefined && x !== '')
  if (!vs.length) return null
  return typeof vs[0] === 'number' ? (vs as number[]).reduce((a, b) => a + b, 0) : (vs as string[]).sort()[0]
}

function TreeTable<T extends Invoice>({ rows, cols, label }: { rows: T[]; cols: Col<T>[]; label: (r: T) => ReactNode }) {
  const ex = useExpand()
  const det = useExpand()
  const sort = useSort()
  // Headings sort groups, clients inside them and the invoices inside those
  const tree = useMemo(() => {
    const at = (k: string) => (k === 'label' ? undefined : cols[+k]?.v)
    return sortRows(groupTree(rows), sort.s, (g, k) => (k === 'label' ? g.key : aggVal(g.rows, at(k)))).map((g) => ({
      ...g,
      clients: sortRows(g.clients, sort.s, (c, k) => (k === 'label' ? c.key : aggVal(c.rows, at(k)))).map((c) => ({
        ...c,
        sorted: sortRows(c.rows, sort.s, (r, k) => (k === 'label' ? r.inv || r.project : at(k)?.(r))),
      })),
    }))
  }, [rows, cols, sort.s])
  if (!rows.length) return <Empty title="Nothing here" />
  return (
    <div>
      <ExpandControls className="justify-end px-4 pt-2" onExpand={() => ex.setAll(tree.flatMap((g) => [g.key, ...g.clients.map((c) => `${g.key}|${c.key}`)]))} onCollapse={() => { ex.clear(); det.clear() }} />
      <TableWrap max={640}>
        <table className="tbl">
          <thead><tr><SortTh k="label" sort={sort} text>Group / client / invoice</SortTh>{cols.map((c, i) => c.v ? <SortTh key={c.head} k={String(i)} sort={sort} text={!c.r && c.head === 'Status'} className={c.r ? 'r' : ''}>{c.head}</SortTh> : <th key={c.head} className={c.r ? 'r' : ''}>{c.head}</th>)}</tr></thead>
          <tbody>
            {tree.map((g) => (
              <Fragment key={g.key}>
                <tr {...toggleRow(ex, g.key, 'bg-slate-50/80')}>
                  <td><Expander open={ex.has(g.key)} onClick={() => ex.toggle(g.key)}><GroupTag group={g.key} /><span className="text-xs text-ink-3">({g.rows.length})</span></Expander></td>
                  {cols.map((c) => <td key={c.head} className={clsx(c.r && 'r', 'font-semibold')}>{c.sum?.(g.rows)}</td>)}
                </tr>
                {ex.has(g.key) && g.clients.map((c) => {
                  const ck = `${g.key}|${c.key}`
                  return (
                    <Fragment key={ck}>
                      <tr {...toggleRow(ex, ck)}>
                        <td><Expander depth={1} open={ex.has(ck)} onClick={() => ex.toggle(ck)}><span className="max-w-72 truncate font-medium text-ink-2" title={c.key}>{c.key}</span><span className="text-xs text-ink-3">({c.rows.length})</span></Expander></td>
                        {cols.map((col) => <td key={col.head} className={clsx(col.r && 'r', 'font-medium')}>{col.sum?.(c.rows)}</td>)}
                      </tr>
                      {ex.has(ck) && c.sorted.map((r) => {
                        const i = c.rows.indexOf(r)
                        const k = `${ck}|${i}`, o = det.has(k)
                        return (
                          <Fragment key={i}>
                            <tr {...toggleRow(det, k, o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                              <td className="pl-12 text-ink-3"><span className="inline-flex items-center gap-1">{o ? <ChevronDown className="size-3.5 text-ink-4" /> : <ChevronRight className="size-3.5 text-ink-4" />}{label(r)}</span></td>
                              {cols.map((col) => <td key={col.head} className={clsx(col.r && 'r', 'text-ink-2')}>{col.cell(r)}</td>)}
                            </tr>
                            {o && <tr className="bg-brand-50/40"><td colSpan={cols.length + 1} className="pl-17"><InvoiceDetail r={r} /></td></tr>}
                          </Fragment>
                        )
                      })}
                    </Fragment>
                  )
                })}
              </Fragment>
            ))}
          </tbody>
          <tfoot><tr><td>Total — {plural(rows.length, 'item')}</td>{cols.map((c) => <td key={c.head} className={c.r ? 'r' : ''}>{c.sum?.(rows)}</td>)}</tr></tfoot>
        </table>
      </TableWrap>
    </div>
  )
}

const sumAed = <T,>(f: (r: T) => number) => (rows: T[]) => aed(rows.reduce((s, r) => s + f(r), 0))

/* ── Invoice tracking ───────────────────────────────────────────────── */
const INV_STATE: Record<InvState, { tone: Tone; label: string }> = {
  invoiced: { tone: 'good', label: 'Invoiced' },
  partial: { tone: 'warning', label: 'Partial' },
  overdue: { tone: 'critical', label: 'Overdue' },
  pending: { tone: 'neutral', label: 'Pending' },
}
const gap = (r: Invoice) => Math.max(0, r.invPlan - r.invAmt)
const invCols: Col<Invoice>[] = [
  { head: 'Plan date', cell: (r) => date(r.invPlanDate), v: (r) => r.invPlanDate },
  { head: 'Planned', r: true, cell: (r) => aed(r.invPlan), sum: sumAed((r) => r.invPlan), v: (r) => r.invPlan },
  { head: 'Invoice date', cell: (r) => date(r.invDate), v: (r) => r.invDate },
  { head: 'Invoiced', r: true, cell: (r) => aed(r.invAmt), sum: sumAed((r) => r.invAmt), v: (r) => r.invAmt },
  { head: 'Gap', r: true, cell: (r) => aed(gap(r)), sum: sumAed(gap), v: gap },
  { head: 'Status', cell: (r) => { const s = INV_STATE[invState(r)]; return <Badge tone={s.tone}>{s.label}</Badge> }, v: (r) => INV_STATE[invState(r)].label },
]

export function InvoiceTracking() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('invoiceTracking')
  const years = useInvoiceYears()
  const rows = useMemo(() => invoiceTracking(invoices, f), [invoices, f])
  // Cards use every filter except Status, so the whole flow stays visible
  const fl = useMemo(() => invoiceFlow(invoiceTracking(invoices, { ...f, status: 'all', timing: 'all', targeted: false })), [invoices, f])
  const card = (p: Partial<TrackFilter>) => set({ timing: 'all', targeted: false, ...p })
  const plain = f.timing === 'all' && !f.targeted
  const split = splitTill(rows, f, invTrackDate)
  const tot = (rs: Invoice[], k: (r: Invoice) => number) => rs.reduce((s, r) => s + k(r), 0)

  return (
    <Page title="Invoice Tracking" subtitle="Planned invoices by Invoice Plan Date (falls back to Invoice Date). Click a card to filter the table.">
      <TrackFilters f={f} set={set} reset={reset} years={years} groups={groupOptions()} statusLabels={['To invoice', 'Invoiced']} rangeLabel="Plan date" />
      <Flow>
        <FlowCard label="Planned" primary={aed(fl.planned.value)} secondary={plural(fl.planned.count, 'invoice')} accent={PLAN} selected={f.status === 'all' && plain} onClick={() => card({ status: 'all' })} />
        <FlowArrow />
        <FlowCard label="Invoiced" primary={aed(fl.invoiced.value)} secondary={`${plural(fl.invoiced.count, 'invoice')} · ${pct(fl.invoiced.value, fl.planned.value)} of plan`} accent={ACTUAL} selected={f.status === 'closed' && plain} onClick={() => card({ status: f.status === 'closed' && plain ? 'all' : 'closed' })} />
        <FlowArrow />
        <FlowCard label="Pending" primary={aed(fl.pending.value)} secondary={plural(fl.pending.count, 'item')} sub={fl.pendingLate ? <><StatusDot tone="critical" />{fl.pendingLate} past plan date</> : undefined} accent="#f2a600" selected={f.status === 'open' && plain} onClick={() => card({ status: f.status === 'open' && plain ? 'all' : 'open' })} />
        <FlowArrow />
        <FlowSplit label="Invoiced vs plan date" onClick={() => card({ status: f.status === 'closed' && plain ? 'all' : 'closed' })} parts={[
          { label: 'On time', tone: 'good', primary: fl.onTimePct === null ? '–' : `${fl.onTimePct}%`, secondary: `${fl.onTime.count} · ${aed(fl.onTime.value)}`, selected: f.timing === 'ontime', onClick: () => card(f.timing === 'ontime' ? { status: 'all' } : { timing: 'ontime', status: 'all' }) },
          { label: 'Delayed', tone: 'critical', primary: fl.onTimePct === null ? '–' : `${100 - fl.onTimePct}%`, secondary: `${fl.delayed.count} · ${aed(fl.delayed.value)}`, selected: f.timing === 'delayed', onClick: () => card(f.timing === 'delayed' ? { status: 'all' } : { timing: 'delayed', status: 'all' }) },
        ]} />
      </Flow>
      <Card pad={!!split}>
        {split ? (
          <div className="space-y-6">
            <Section title="Selected month" count={split.current.length} total={`Gap ${aed(tot(split.current, gap))}`} tone="info"><TreeTable rows={split.current} cols={invCols} label={(r) => r.inv || r.project || '—'} /></Section>
            <Section title="Overdue — planned before selected month" count={split.before.length} total={`Gap ${aed(tot(split.before, gap))}`} tone="warning"><TreeTable rows={split.before} cols={invCols} label={(r) => r.inv || r.project || '—'} /></Section>
          </div>
        ) : rows.length ? <TreeTable rows={rows} cols={invCols} label={(r) => r.inv || r.project || '—'} /> : <Empty title="No invoice items match the current filter" hint="Try changing the Year, Month or Status filter." />}
      </Card>
    </Page>
  )
}

/* ── Payment tracking ───────────────────────────────────────────────── */
function ageBadge(r: Invoice) {
  if (r.payDue <= 0) return <Badge tone="good">Collected</Badge>
  const d = r.daysOD
  if (d > 90) return <Badge tone="critical">{d}d overdue</Badge>
  if (d > 30) return <Badge tone="serious">{d}d overdue</Badge>
  if (d > 0) return <Badge tone="warning">{d}d overdue</Badge>
  const n = daysUntil(r.payDueDate)
  if (n !== null && n <= 0) return <Badge tone="warning">Due today</Badge>
  return <Badge tone="neutral">Upcoming</Badge>
}
const payCols: Col<Invoice>[] = [
  { head: 'Invoice date', cell: (r) => date(r.invDate), v: (r) => r.invDate },
  { head: 'Invoiced', r: true, cell: (r) => aed(r.invAmt), sum: sumAed((r) => r.invAmt), v: (r) => r.invAmt },
  { head: 'Due date', cell: (r) => date(r.payDueDate), v: (r) => r.payDueDate },
  { head: 'Received', r: true, cell: (r) => aed(r.payRec), sum: sumAed((r) => r.payRec), v: (r) => r.payRec },
  { head: 'Outstanding', r: true, cell: (r) => aed(r.payDue), sum: sumAed((r) => r.payDue), v: (r) => r.payDue },
  { head: 'Status', cell: ageBadge, v: (r) => r.status },
]

export function PaymentTracking() {
  const invoices = useData((s) => s.invoices)
  const [f, set, reset] = usePageFilters('paymentTracking')
  const years = useInvoiceYears()
  const rows = useMemo(() => paymentTracking(invoices, f), [invoices, f])
  const fl = useMemo(() => paymentFlow(paymentTracking(invoices, { ...f, status: 'all', timing: 'all', targeted: false })), [invoices, f])
  const card = (p: Partial<TrackFilter>) => set({ timing: 'all', targeted: false, ...p })
  const plain = f.timing === 'all' && !f.targeted
  const pick = (t: TrackFilter['timing'], status: TrackFilter['status']) => card(f.timing === t ? { status: 'all' } : { timing: t, status })
  const split = splitTill(rows, f, invTrackDate)
  const tot = (rs: Invoice[], k: (r: Invoice) => number) => rs.reduce((s, r) => s + k(r), 0)

  return (
    <Page title="Payment Tracking" subtitle="Invoiced items. Year/Month use the Invoice Plan Date; the range filter uses the Payment Due Date. Click a card to filter the table.">
      <TrackFilters f={f} set={set} reset={reset} years={years} groups={groupOptions()} statusLabels={['Outstanding', 'Collected']} rangeLabel="Due date" />
      <Flow>
        <FlowCard label="Invoiced" primary={aed(fl.invoiced.value)} secondary={plural(fl.invoiced.count, 'invoice')} accent={PLAN} selected={f.status === 'all' && plain} onClick={() => card({ status: 'all' })} />
        <FlowArrow />
        <FlowCard label="Targeted" primary={aed(fl.targeted.value)} secondary={plural(fl.targeted.count, 'invoice')} accent="#6a4ce2" selected={f.targeted} onClick={() => card(f.targeted ? { status: 'all' } : { targeted: true, status: 'all' })} />
        <FlowArrow />
        <FlowCard label="Collected" primary={aed(fl.collected.value)} secondary={plural(fl.collected.count, 'payment')} sub={`${pct(fl.collected.value, fl.invoiced.value)} of invoiced`} accent={ACTUAL} selected={f.status === 'closed' && plain} onClick={() => card({ status: f.status === 'closed' && plain ? 'all' : 'closed' })} />
        <FlowArrow />
        <FlowSplit label="Balance to collect" total={aed(fl.balance.value)} selected={f.status === 'open' && plain} onClick={() => card({ status: f.status === 'open' && plain ? 'all' : 'open' })} parts={[
          { label: 'Overdue', tone: 'critical', primary: aed(fl.overdue.value), secondary: plural(fl.overdue.count, 'invoice'), selected: f.timing === 'overdue', onClick: () => pick('overdue', 'open') },
          { label: 'Upcoming', tone: 'neutral', primary: aed(fl.upcoming.value), secondary: plural(fl.upcoming.count, 'invoice'), selected: f.timing === 'upcoming', onClick: () => pick('upcoming', 'open') },
        ]} />
        <FlowArrow />
        <FlowSplit label="Collected vs due date" onClick={() => card({ status: f.status === 'closed' && plain ? 'all' : 'closed' })} parts={[
          { label: 'On time', tone: 'good', primary: fl.onTimePct === null ? '–' : `${fl.onTimePct}%`, secondary: `${fl.onTime.count} · ${aed(fl.onTime.value)}`, selected: f.timing === 'ontime', onClick: () => pick('ontime', 'all') },
          { label: 'Delayed', tone: 'critical', primary: fl.onTimePct === null ? '–' : `${100 - fl.onTimePct}%`, secondary: `${fl.delayed.count} · ${aed(fl.delayed.value)}`, selected: f.timing === 'delayed', onClick: () => pick('delayed', 'all') },
        ]} />
      </Flow>
      <Card pad={!!split}>
        {split ? (
          <div className="space-y-6">
            <Section title="Selected month" count={split.current.length} total={`Outstanding ${aed(tot(split.current, (r) => r.payDue))}`} tone="info"><TreeTable rows={split.current} cols={payCols} label={(r) => r.inv || '—'} /></Section>
            <Section title="From before selected month" count={split.before.length} total={`Outstanding ${aed(tot(split.before, (r) => r.payDue))}`} tone="critical"><TreeTable rows={split.before} cols={payCols} label={(r) => r.inv || '—'} /></Section>
          </div>
        ) : rows.length ? <TreeTable rows={rows} cols={payCols} label={(r) => r.inv || '—'} /> : <Empty title="No payment items match the current filter" hint="Try changing the Year, Month or Status filter." />}
      </Card>
    </Page>
  )
}

/* ── Cash inflow ────────────────────────────────────────────────────── */
export function CashInflow() {
  const invoices = useData((s) => s.invoices)
  const [f, set] = usePageFilters('cashInflow')
  const d = useMemo(() => cashInflow(invoices, f.forecast), [invoices, f.forecast])
  const ex = useExpand()
  const det = useExpand()
  const v = (a: number, fc: number) => {
    if (!a && !fc) return <span className="text-ink-4">—</span>
    return (
      <div className="leading-tight">
        {a > 0 && <div>{compact(a)}</div>}
        {fc > 0 && <div className="text-[11px] text-brand-600 italic">+{compact(fc)}</div>}
      </div>
    )
  }
  // Card filter: keep groups/clients with money in that bucket (hidden ones have 0 there, so the column still adds up)
  const bucket = (n: { overdue: number; overdueF: number; cols: number[]; colsF: number[] }) => {
    const add = (a: number[], from: number, to?: number) => a.slice(from, to).reduce((x, y) => x + y, 0)
    if (f.focus === 'overdue') return n.overdue + n.overdueF > 0
    if (f.focus === 'month') return add(n.cols, 0, 4) + add(n.colsF, 0, 4) > 0
    if (f.focus === 'next') return add(n.cols, 4) + add(n.colsF, 4) > 0
    return true
  }
  const sort = useSort()
  // Sort value of a group / client / invoice line for the heading clicked
  const amt = (n: { overdue: number; overdueF: number; cols: number[]; colsF: number[]; sum: number }, k: string) =>
    k === 'overdue' ? n.overdue + n.overdueF : k === 'total' ? n.sum : n.cols[+k.slice(1)] + n.colsF[+k.slice(1)]
  const tree = sortRows(d.tree.filter(bucket), sort.s, (g, k) => (k === 'label' ? g.key : amt(g, k))).map((g) => ({
    ...g,
    clients: sortRows(g.clients.filter(bucket), sort.s, (c, k) => (k === 'label' ? c.key : amt(c, k))),
  }))
  const entryVal = (e: CashEntry, k: string): SortVal =>
    k === 'label' ? e.inv : k === 'total' ? e.amt : k === 'overdue' ? (e.bucket === 'overdue' ? e.amt : null) : e.bucket === +k.slice(1) ? e.amt : null
  const focus = (k: string) => ({ selected: f.focus === k, onClick: () => set({ focus: f.focus === k ? 'all' : k }) })
  const thisMonth = d.total.cols.slice(0, 4).reduce((a, b) => a + b, 0) + (f.forecast ? d.total.colsF.slice(0, 4).reduce((a, b) => a + b, 0) : 0)
  const next5 = d.total.cols.slice(4).reduce((a, b) => a + b, 0) + (f.forecast ? d.total.colsF.slice(4).reduce((a, b) => a + b, 0) : 0)
  const overdue = d.total.overdue + d.total.overdueF

  return (
    <Page title="Cash Inflow" subtitle="Outstanding amounts by Payment Due Date: overdue, the weeks of this month, then the next five months">
      <FilterBar>
        <Toggle checked={f.forecast} onChange={(x) => set({ forecast: x })} label="Include forecast (planned invoices not yet raised, expected at Plan Date + Credit Days)" />
      </FilterBar>
      <KpiGrid cols={4}>
        <Kpi label="Overdue" value={aed(overdue)} icon={FileWarning} tone={overdue ? 'critical' : 'good'} sub="Past due date" {...focus('overdue')} />
        <Kpi label="Due this month" value={aed(thisMonth)} icon={CalendarClock} {...focus('month')} />
        <Kpi label="Next 5 months" value={aed(next5)} icon={Coins} {...focus('next')} />
        <Kpi label="Total expected" value={aed(d.totalSum)} icon={Wallet} sub={f.forecast ? 'Incl. forecast' : 'Actual outstanding only'} selected={f.focus === 'all'} onClick={() => set({ focus: 'all' })} />
      </KpiGrid>
      <Card pad={false} title="Inflow by group and client" subtitle={f.forecast ? 'Forecast amounts in italics (+)' : undefined}
        right={<ExpandControls onExpand={() => ex.setAll(tree.flatMap((g) => [g.key, ...g.clients.map((c) => `${g.key}|${c.key}`)]))} onCollapse={() => { ex.clear(); det.clear() }} />}>
        {tree.length ? (
          <TableWrap max={680}>
            <table className="tbl">
              <thead>
                <tr>
                  <SortTh k="label" sort={sort} text className="min-w-56">Group / client</SortTh>
                  <SortTh k="overdue" sort={sort} className="r bg-red-50!">Overdue</SortTh>
                  {d.cols.map((c, i) => <SortTh key={i} k={`c${i}`} sort={sort} className={clsx('r', c.isCurr && 'bg-sky-50!')}><span className="flex flex-col items-end"><span>{c.label}</span>{c.sub && <span className="text-[10px] font-normal normal-case">{c.sub}</span>}</span></SortTh>)}
                  <SortTh k="total" sort={sort} className="r">Total</SortTh>
                </tr>
              </thead>
              <tbody>
                {tree.map((g) => (
                  <Fragment key={g.key}>
                    <tr {...toggleRow(ex, g.key, 'bg-slate-50/80')}>
                      <td><Expander open={ex.has(g.key)} onClick={() => ex.toggle(g.key)}><GroupTag group={g.key} /></Expander></td>
                      <td className="r font-semibold">{v(g.overdue, g.overdueF)}</td>
                      {g.cols.map((x, i) => <td key={i} className={clsx('r font-semibold', d.cols[i].isPast && 'text-ink-4')}>{v(x, g.colsF[i])}</td>)}
                      <td className="r font-semibold">{compact(g.sum)}</td>
                    </tr>
                    {ex.has(g.key) && g.clients.map((c) => {
                      const ck = `${g.key}|${c.key}`
                      return (
                        <Fragment key={ck}>
                          <tr {...toggleRow(ex, ck)}>
                            <td><Expander depth={1} open={ex.has(ck)} onClick={() => ex.toggle(ck)}><span className="max-w-60 truncate text-ink-2" title={c.key}>{c.key}</span></Expander></td>
                            <td className="r">{v(c.overdue, c.overdueF)}</td>
                            {c.cols.map((x, i) => <td key={i} className="r">{v(x, c.colsF[i])}</td>)}
                            <td className="r font-medium">{compact(c.sum)}</td>
                          </tr>
                          {ex.has(ck) && sortRows(c.entries.filter((e) => e.bucket !== -1), sort.s, entryVal).map((e) => {
                            const i = c.entries.indexOf(e)
                            const k = `${ck}|${i}`, o = det.has(k)
                            return (
                              <Fragment key={i}>
                                <tr {...toggleRow(det, k, o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                                  <td className="pl-12 text-xs text-ink-3"><span className="inline-flex items-center gap-1">{o ? <ChevronDown className="size-3.5 text-ink-4" /> : <ChevronRight className="size-3.5 text-ink-4" />}{e.inv} · {date(e.date)}{e.forecast && <span className="ml-1 text-brand-600 italic">forecast</span>}</span></td>
                                  <td className="r text-xs">{e.bucket === 'overdue' ? compact(e.amt) : ''}</td>
                                  {d.cols.map((_, j) => <td key={j} className="r text-xs">{e.bucket === j ? compact(e.amt) : ''}</td>)}
                                  <td />
                                </tr>
                                {o && <tr className="bg-brand-50/40"><td colSpan={d.cols.length + 3} className="pl-17"><InvoiceDetail r={e.row} /></td></tr>}
                              </Fragment>
                            )
                          })}
                        </Fragment>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="r">{v(d.total.overdue, d.total.overdueF)}</td>
                  {d.total.cols.map((x, i) => <td key={i} className="r">{v(x, d.total.colsF[i])}</td>)}
                  <td className="r">{compact(d.totalSum)}</td>
                </tr>
              </tfoot>
            </table>
          </TableWrap>
        ) : <Empty title="No outstanding amounts" />}
      </Card>
      <p className="text-xs text-ink-3">Amounts due after the last column are not shown. Groups: {GROUPS.join(', ')}.</p>
    </Page>
  )
}
