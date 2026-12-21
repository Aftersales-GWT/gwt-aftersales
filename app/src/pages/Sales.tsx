import { ArrowRight, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, FileCheck2, FileClock, Hash, Layers, Trophy, XCircle } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { BarCard } from '../components/charts'
import { Badge, Card, Empty, ExpandControls, Expander, Field, FilterBar, GroupChips, GroupTag, Kpi, KpiGrid, Page, Segmented, Select, TableWrap, Toggle, SortTh, linkRow, monthOptions, sortRows, toggleRow, useExpand, useSort, yearOptions } from '../components/ui'
import { PIPELINE_STAGES, normStage, orderPipeline, salesGroupCounts, salesHistory, salesOverview } from '../calc/sales'
import { MONTHS, groupColor } from '../lib/constants'
import { aed, date, money, pct, plural } from '../lib/format'
import { trackPatch, useGo, useSalesYears } from '../lib/hooks'
import { useData } from '../store/data'
import { usePageFilters } from '../store/filters'

const groupSeries = (groups: readonly string[]) => groups.map((g) => ({ key: g, label: g, color: groupColor(g) }))

export function SalesOverview() {
  const { orders, invoices } = useData()
  const [f, set, reset] = usePageFilters('salesOverview')
  const years = useSalesYears()
  const d = useMemo(() => salesOverview(orders, invoices, f), [orders, invoices, f])
  const counts = useMemo(() => salesGroupCounts(orders, f), [orders, f])
  const go = useGo()
  const toOrders = () => go('orders', { group: f.group, year: f.year, status: 'all', client: '' }, '/ops/orders')
  const ex = useExpand()
  const momData = d.momRows.map((r) => {
    const [y, m] = r.key.split('-')
    return { ...r, label: `${MONTHS[+m - 1]} ${y.slice(2)}` }
  })
  const series = groupSeries(d.groups)
  const sort = useSort()
  const table = sortRows(d.table, sort.s, (g, k) => (k === 'name' ? g.group : k === 'pct' ? (g.invPlan ? g.invRaised / g.invPlan : null) : ({ received: g.received, orderVal: g.orderVal, invPlan: g.invPlan, avgMonthly: g.avgMonthly, invRaised: g.invRaised } as Record<string, string | number | null>)[k]))
    .map((g) => ({ ...g, clients: sortRows(g.clients, sort.s, (c, k) => ({ name: c.client, received: c.count, orderVal: c.value } as Record<string, string | number | null>)[k] ?? null) }))

  return (
    <Page title="Sales Overview" subtitle="Orders received by Sales Year; invoice plan and invoices raised by Invoice Plan Date">
      <FilterBar onReset={reset}>
        <Field label="Sales year"><Select value={f.year} onChange={(v) => set({ year: v })} options={yearOptions(years)} /></Field>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v, till: v === 'all' ? false : f.till })} options={monthOptions()} /></Field>
        <Field label=" "><Toggle checked={f.till} disabled={f.month === 'all'} onChange={(v) => set({ till: v })} label="Up to this month" /></Field>
        <Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} counts={counts} badgeTitle="Orders received" /></Field>
      </FilterBar>

      <KpiGrid cols={4}>
        <Kpi label="Orders received" value={d.total.received} icon={Hash} sub={f.year === 'all' ? 'All years' : `Sales year ${f.year}`} hint="Open Order Status: all orders" onClick={toOrders} />
        <Kpi label="Order value (incl. tax)" value={aed(d.total.orderVal)} icon={ClipboardList} hint="Open Order Status: all orders" onClick={toOrders} />
        <Kpi label="Invoice plan" value={aed(d.total.invPlan)} icon={FileClock} sub={`Avg ${aed(d.total.invPlan / 12)} / month`} hint="Open Invoice Plan vs Actual" onClick={() => go('invPlan', { group: f.group, year: f.year, month: f.month, till: f.till, tag: 'all' }, '/finance/inv-plan')} />
        <Kpi label="Invoices raised" value={aed(d.total.invRaised)} icon={FileCheck2} sub={`${pct(d.total.invRaised, d.total.invPlan)} of plan`} tone={d.total.invPlan && d.total.invRaised / d.total.invPlan >= 0.8 ? 'good' : 'warning'} hint="Open Invoice Tracking: invoiced items" onClick={() => go('invoiceTracking', trackPatch({ grp: f.group, year: f.year, month: f.month, till: f.till, status: 'closed' }), '/finance/invoices')} />
      </KpiGrid>

      <div className="grid gap-4 xl:grid-cols-5">
        <BarCard className="xl:col-span-3" title="Order value by month" subtitle="By order Start Date, stacked by group · click a segment to filter by its group" data={momData} xKey="label" xLabel="Month" series={series} stacked fmt={aed}
          hint="Click a segment to filter by its group"
          onSelect={(_, s) => { if (s) set({ group: f.group === s ? 'all' : s }) }} />
        <BarCard className="xl:col-span-2" title="Order value by sales year" subtitle="Last five sales years · click a bar to filter" data={d.yoyRows} xKey="key" xLabel="Year" series={series} stacked fmt={aed}
          hint="Click to filter by this sales year (and group)"
          isSelected={(r) => f.year === String(r.key)}
          onSelect={(r, s) => set(f.year === String(r.key) && (!s || s === f.group) ? { year: 'all' } : { year: String(r.key), ...(s ? { group: s } : {}) })} />
      </div>

      <Card title="By group" subtitle="Click a group to see its clients" pad={false}
        right={<ExpandControls onExpand={() => ex.setAll(d.table.map((t) => t.group))} onCollapse={ex.clear} />}>
        <TableWrap>
          <table className="tbl">
            <thead><tr><SortTh k="name" sort={sort} text>Group / client</SortTh><SortTh k="received" sort={sort} className="r">Orders</SortTh><SortTh k="orderVal" sort={sort} className="r">Order value</SortTh><SortTh k="invPlan" sort={sort} className="r">Invoice plan</SortTh><SortTh k="avgMonthly" sort={sort} className="r">Avg / month</SortTh><SortTh k="invRaised" sort={sort} className="r">Invoices raised</SortTh><SortTh k="pct" sort={sort} className="r">Raised vs plan</SortTh></tr></thead>
            <tbody>
              {table.map((g) => (
                <Fragment key={g.group}>
                  <tr {...toggleRow(ex, g.group, 'bg-slate-50/60')}>
                    <td><Expander open={ex.has(g.group)} onClick={() => ex.toggle(g.group)}><GroupTag group={g.group} /></Expander></td>
                    <td className="r font-semibold">{g.received}</td>
                    <td className="r font-semibold">{money(g.orderVal)}</td>
                    <td className="r">{money(g.invPlan)}</td>
                    <td className="r text-ink-3">{money(g.avgMonthly)}</td>
                    <td className="r">{money(g.invRaised)}</td>
                    <td className="r">{pct(g.invRaised, g.invPlan)}</td>
                  </tr>
                  {ex.has(g.group) && (g.clients.length ? g.clients.map((c) => (
                    <tr key={c.client} {...(c.client ? linkRow(() => go('orders', { client: c.client, group: 'all', year: f.year, status: 'all', sales: 'all', challengesOnly: false }, '/ops/orders'), `Open Order Status for ${c.client}`) : {})}>
                      <td className="pl-12 text-ink-2">{c.client || '—'}</td>
                      <td className="r text-ink-2">{c.count}</td>
                      <td className="r text-ink-2">{money(c.value)}</td>
                      <td colSpan={4} />
                    </tr>
                  )) : <tr><td colSpan={7} className="pl-12 text-xs text-ink-3">No orders received in this period</td></tr>)}
                </Fragment>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td><td className="r">{d.total.received}</td><td className="r">{money(d.total.orderVal)}</td><td className="r">{money(d.total.invPlan)}</td><td className="r">{money(d.total.invPlan / 12)}</td><td className="r">{money(d.total.invRaised)}</td><td className="r">{pct(d.total.invRaised, d.total.invPlan)}</td></tr></tfoot>
          </table>
        </TableWrap>
      </Card>
    </Page>
  )
}

/* ── Sales history ──────────────────────────────────────────────────── */
export function SalesHistory() {
  const { orders, invoices } = useData()
  const [f, set] = usePageFilters('salesHistory')
  const d = useMemo(() => salesHistory(orders, invoices, f.group), [orders, invoices, f.group])
  const go = useGo()
  const ex = useExpand()
  const sort = useSort()
  const yv = (ys: { count: number; value: number; invoiced: number }[], k: string) => { const [i, f2] = k.split(':'); return ys[+i]?.[f2 as 'count' | 'value' | 'invoiced'] ?? null }
  const histRows = sortRows(d.rows, sort.s, (g, k) => (k === 'name' ? g.group : yv(g.years, k)))
    .map((g) => ({ ...g, clients: sortRows(g.clients, sort.s, (c, k) => (k === 'name' ? c.client : yv(c.years, k))) }))
  const chart = d.years.map((y, i) => {
    const row: Record<string, string | number> = { year: String(y) }
    d.rows.forEach((r) => (row[r.group] = r.years[i].value))
    return row
  })
  return (
    <Page title="Sales History" subtitle={`Sales years ${d.years.join(', ') || '—'} · order value by Sales Year, invoiced by Invoice Plan Date`}>
      <FilterBar><Field label="Group"><GroupChips value={f.group} onChange={(g) => set({ group: g })} /></Field></FilterBar>
      <KpiGrid cols={3}>
        {d.totals.map((t) => <Kpi key={t.year} label={`Sales year ${t.year}`} value={aed(t.value)} sub={`${plural(t.count, 'order')} · invoiced ${aed(t.invoiced)}`} icon={Layers} hint={`Open Sales Overview for ${t.year}`} onClick={() => go('salesOverview', { year: String(t.year), group: f.group, month: 'all', till: false }, '/sales')} />)}
      </KpiGrid>
      <BarCard title="Order value by year" subtitle="Stacked by group · click a bar to open that year in Sales Overview" data={chart} xKey="year" xLabel="Year" series={groupSeries(d.rows.map((r) => r.group))} stacked fmt={aed} height={240}
        hint="Click to open this year in Sales Overview"
        onSelect={(r, s) => go('salesOverview', { year: String(r.year), group: s ?? f.group, month: 'all', till: false }, '/sales')} />
      <Card title="By group and client" pad={false} right={<ExpandControls onExpand={() => ex.setAll(d.rows.map((r) => r.group))} onCollapse={ex.clear} />}>
        <TableWrap>
          <table className="tbl">
            <thead>
              <tr><SortTh k="name" sort={sort} text rowSpan={2}>Group / client</SortTh>{d.years.map((y) => <th key={y} colSpan={3} className="text-center! border-l border-line">{y}</th>)}</tr>
              <tr>{d.years.map((y, i) => <Fragment key={y}><SortTh k={`${i}:count`} sort={sort} className="r border-l border-line">Orders</SortTh><SortTh k={`${i}:value`} sort={sort} className="r">Value</SortTh><SortTh k={`${i}:invoiced`} sort={sort} className="r">Invoiced</SortTh></Fragment>)}</tr>
            </thead>
            <tbody>
              {histRows.map((g) => (
                <Fragment key={g.group}>
                  <tr {...toggleRow(ex, g.group, 'bg-slate-50/60')}>
                    <td><Expander open={ex.has(g.group)} onClick={() => ex.toggle(g.group)}><GroupTag group={g.group} /></Expander></td>
                    {g.years.map((c, i) => <Fragment key={i}><td className="r border-l border-slate-100 font-semibold">{c.count || '–'}</td><td className="r font-semibold">{aed(c.value)}</td><td className="r">{aed(c.invoiced)}</td></Fragment>)}
                  </tr>
                  {ex.has(g.group) && g.clients.map((c) => (
                    <tr key={c.client} {...(c.client ? linkRow(() => go('orders', { client: c.client, group: 'all', year: 'all', status: 'all', sales: 'all', challengesOnly: false }, '/ops/orders'), `Open Order Status for ${c.client}`) : {})}>
                      <td className="max-w-72 truncate pl-12 text-ink-2" title={c.client}>{c.client || '—'}</td>
                      {c.years.map((y, i) => <Fragment key={i}><td className="r border-l border-slate-100 text-ink-2">{y.count || '–'}</td><td className="r text-ink-2">{aed(y.value)}</td><td className="r text-ink-3">{aed(y.invoiced)}</td></Fragment>)}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td>{d.totals.map((t) => <Fragment key={t.year}><td className="r">{t.count}</td><td className="r">{aed(t.value)}</td><td className="r">{aed(t.invoiced)}</td></Fragment>)}</tr></tfoot>
          </table>
        </TableWrap>
      </Card>
    </Page>
  )
}

/* ── Order pipeline ─────────────────────────────────────────────────── */
const STAGE_META: Record<string, { icon: typeof Trophy; tone: 'info' | 'warning' | 'good' | 'critical' }> = {
  'Under Proposal': { icon: FileClock, tone: 'info' },
  'Client Review': { icon: ClipboardList, tone: 'warning' },
  Won: { icon: Trophy, tone: 'good' },
  Lost: { icon: XCircle, tone: 'critical' },
}

export function OrderPipeline() {
  const leads = useData((s) => s.leads)
  const [f, set] = usePageFilters('pipeline')
  const d = useMemo(() => orderPipeline(leads, f.stage), [leads, f.stage])
  const ex = useExpand()
  // A job row opens to show the whole lead; site-visit leads can also open in Field Tracker
  const det = useExpand()
  const go = useGo()
  const sort = useSort()
  const jv = (j: (typeof d.rows)[number], k: string) => ({ job: j.jobNum, date: j.date, scope: j.scope, group: j.group, amount: j.amount, stage: normStage(j.status) } as Record<string, string | number | null>)[k]
  const pClients = sortRows(d.clients, sort.s, (c, k) => (k === 'job' ? c.client : k === 'amount' ? c.total : jv(sortRows(c.jobs, sort.s, jv)[0], k)))
    .map((c) => ({ ...c, sorted: sortRows(c.jobs, sort.s, jv) }))
  const closed = d.byStage.Won.count + d.byStage.Lost.count
  return (
    <Page title="Order Pipeline" subtitle="Leads with a proposal out — site-visit leads join once their proposal is sent">
      <KpiGrid cols={5}>
        {PIPELINE_STAGES.map((s) => {
          const m = STAGE_META[s]
          return <Kpi key={s} label={s} value={d.byStage[s].count} sub={aed(d.byStage[s].value)} icon={m.icon} selected={f.stage === s} onClick={() => set({ stage: f.stage === s ? 'all' : s })} />
        })}
        <Kpi label="Win rate" value={closed ? `${Math.round((d.byStage.Won.count / closed) * 100)}%` : '–'} sub={`${d.byStage.Won.count} of ${closed} closed`} icon={CheckCircle2} hint="Show won orders" selected={f.stage === 'Won'} onClick={() => set({ stage: f.stage === 'Won' ? 'all' : 'Won' })} />
      </KpiGrid>
      <FilterBar>
        <Field label="Stage">
          <Segmented value={f.stage} onChange={(v) => set({ stage: v })} options={[{ value: 'all', label: 'All' }, ...PIPELINE_STAGES.map((s) => ({ value: s, label: `${s} (${d.byStage[s].count})` }))]} />
        </Field>
      </FilterBar>
      <Card title={`${plural(d.rows.length, 'item')} · ${aed(d.total)}`} subtitle="Click a job to see the whole lead" pad={false}
        right={<ExpandControls onExpand={() => ex.setAll(d.clients.map((c) => c.client))} onCollapse={() => { ex.clear(); det.clear() }} />}>
        {d.clients.length ? (
          <TableWrap max={640}>
            <table className="tbl">
              <thead><tr><SortTh k="job" sort={sort} text>Client / job #</SortTh><SortTh k="date" sort={sort}>Date</SortTh><SortTh k="scope" sort={sort} text>Scope of work</SortTh><SortTh k="group" sort={sort} text>Group</SortTh><SortTh k="amount" sort={sort} className="r">Amount</SortTh><SortTh k="stage" sort={sort} text>Stage</SortTh></tr></thead>
              <tbody>
                {pClients.map((c) => (
                  <Fragment key={c.client}>
                    <tr {...toggleRow(ex, c.client, 'bg-slate-50/60')}>
                      <td colSpan={4}><Expander open={ex.has(c.client)} onClick={() => ex.toggle(c.client)}><span className="font-medium">{c.client || '—'}</span><span className="text-xs text-ink-3">({c.jobs.length})</span></Expander></td>
                      <td className="r font-semibold">{aed(c.total)}</td><td />
                    </tr>
                    {ex.has(c.client) && c.sorted.map((j) => {
                      const i = c.jobs.indexOf(j)
                      const st = normStage(j.status)
                      const k = `${c.client}|${i}`, o = det.has(k)
                      return (
                        <Fragment key={i}>
                        <tr {...toggleRow(det, k, o ? 'bg-brand-50/40' : undefined)} title={o ? 'Hide details' : 'Show details'}>
                          <td className="pl-12 text-ink-2"><span className="inline-flex items-center gap-1">{o ? <ChevronDown className="size-3.5 text-ink-4" /> : <ChevronRight className="size-3.5 text-ink-4" />}{j.jobNum || '—'}</span></td>
                          <td className="whitespace-nowrap text-ink-2">{date(j.date)}</td>
                          <td className="max-w-md text-ink-2">{j.scope || '—'}</td>
                          <td>{j.group ? <GroupTag group={j.group} /> : <span className="text-ink-4">—</span>}</td>
                          <td className="r">{aed(j.amount)}</td>
                          <td><Badge tone={STAGE_META[st].tone}>{st}</Badge></td>
                        </tr>
                        {o && (
                          <tr className="bg-brand-50/40">
                            <td colSpan={6} className="pl-17">
                              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 py-1 text-xs sm:grid-cols-4">
                                {([
                                  ['Client', j.client || '—'], ['Type', j.type || '—'], ['Status in sheet', j.status || '—'], ['Amount', aed(j.amount)],
                                  ['Visit planned', date(j.svPlanned)], ['Visit done', date(j.svCompleted)], ['Report', date(j.reportDate)], ['Proposal', date(j.proposalDate)],
                                ] as const).map(([l, v]) => <div key={l}><dt className="text-ink-3">{l}</dt><dd className="font-medium text-ink-2">{v}</dd></div>)}
                              </dl>
                              {j.remarks && <div className="mt-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-xs text-ink-2"><span className="font-semibold">Remarks: </span>{j.remarks}</div>}
                              {j.type === 'Site Visit' && j.client && (
                                <button onClick={(e) => { e.stopPropagation(); go('tracker', { client: j.client, period: 'all', month: 'all', stages: [], dateField: '', view: 'list' }, '/tracker') }}
                                  className="mt-2 mb-1 inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-brand-600 ring-1 ring-brand-600/30 hover:bg-brand-50">
                                  Open in Field Tracker <ArrowRight className="size-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : <Empty title="No pipeline items match this filter" />}
      </Card>
    </Page>
  )
}

