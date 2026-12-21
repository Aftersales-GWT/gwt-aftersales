import clsx from 'clsx'
import { CalendarCheck, CalendarDays, ChevronDown, ChevronRight, FileText, LayoutGrid, List, Percent, Send, Trophy, Workflow, XCircle } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { Badge, Card, Empty, ExpandControls, Expander, Field, FilterBar, Kpi, KpiGrid, Page, PickChip, Segmented, Select, SortTh, TableWrap, monthOptions, sortRows, toggleRow, useExpand, useSort } from '../components/ui'
import { TRACKER_PERIODS, TRACKER_STAGES, effStage, fieldTracker, overdueFlag } from '../calc/misc'
import { aed, plural, shortDate } from '../lib/format'
import type { Lead } from '../lib/types'
import { useData } from '../store/data'
import { usePageFilters } from '../store/filters'

/** Stage colours: categorical slots in fixed order (Won / Lost use the reserved status colours). */
const STAGE_COLOR: Record<string, string> = {
  'Site Visit Planned': '#257de0',
  'Visit Completed': '#00b894',
  'Report Submitted': '#6a4ce2',
  'Under Proposal': '#f2a600',
  'Quote Submitted': '#f47230',
  'Client Review': '#ee7fac',
  Won: '#0aac23',
  Lost: '#dc3c3d',
}

const OPEN_STAGES = TRACKER_STAGES.map((s) => s.key as string).filter((x) => x !== 'Won' && x !== 'Lost')

function Flag({ r }: { r: Lead }) {
  const o = overdueFlag(r)
  return o ? <Badge tone={o.urgent ? 'critical' : 'warning'}>{o.text}</Badge> : null
}

export function FieldTracker() {
  const leads = useData((s) => s.leads)
  const [f, set, reset] = usePageFilters('tracker')
  const d = useMemo(() => fieldTracker(leads, f), [leads, f])
  const k = d.kpi
  // Cards set the stage filter; clicking the selected card again clears it
  const only = (keys: string[]) => f.stages.length === keys.length && keys.every((x) => f.stages.includes(x))
  const pick = (keys: string[]) => set({ stages: only(keys) ? [] : keys })
  // Date cards: leads whose visit / report / proposal date falls in the selected period
  const byDate = (field: string) => ({ selected: f.dateField === field, onClick: () => set({ dateField: f.dateField === field ? '' : field }) })
  // List view: stage rows start open (`shut` holds the closed ones); a lead row opens to show its full text
  const shut = useExpand()
  const full = useExpand()
  const sort = useSort()
  const lv = (r: Lead, k: string) => ({ client: r.client, job: r.jobNum, scope: r.scope, planned: r.svPlanned, done: r.svCompleted, proposal: r.proposalDate, amount: r.amount, remarks: r.remarks } as Record<string, string | number | null>)[k]
  const boardStages = d.stages.filter((s) => !f.stages.length || f.stages.includes(s.key))
  const toggleStage = (s: string) => set({ stages: f.stages.includes(s) ? f.stages.filter((x) => x !== s) : [...f.stages, s] })

  return (
    <Page title="Field Tracker" subtitle="Site-visit leads through visit → report → proposal → order. Client-call leads go straight to Order Pipeline.">
      <FilterBar onReset={reset}>
        <Field label="Period"><Segmented value={f.period} onChange={(v) => set({ period: v })} options={TRACKER_PERIODS.map((p) => ({ value: p.k, label: p.l }))} /></Field>
        <Field label="Month"><Select value={f.month} onChange={(v) => set({ month: v })} options={monthOptions()} /></Field>
        {f.client && <PickChip label="Client" value={f.client} onClear={() => set({ client: '' })} />}
        <Field label="View"><Segmented value={f.view} onChange={(v) => set({ view: v })} options={[{ value: 'list', label: <span className="inline-flex items-center gap-1"><List className="size-3.5" />List</span> }, { value: 'kanban', label: <span className="inline-flex items-center gap-1"><LayoutGrid className="size-3.5" />Board</span> }]} /></Field>
      </FilterBar>

      <KpiGrid cols={8}>
        <Kpi label="Visits planned" value={k.svPlanned} icon={CalendarDays} {...byDate('svPlanned')} />
        <Kpi label="Visits done" value={k.svCompleted} icon={CalendarCheck} {...byDate('svCompleted')} />
        <Kpi label="Reports out" value={k.reportOut} icon={FileText} {...byDate('reportDate')} />
        <Kpi label="Proposals sent" value={k.proposals} icon={Send} {...byDate('proposalDate')} />
        <Kpi label="Won" value={k.won} sub={aed(k.wonVal)} icon={Trophy} selected={only(['Won'])} onClick={() => pick(['Won'])} />
        <Kpi label="Lost" value={k.lost} icon={XCircle} selected={only(['Lost'])} onClick={() => pick(['Lost'])} />
        <Kpi label="In pipeline" value={k.active} sub={aed(k.pipeline)} icon={Workflow} selected={only(OPEN_STAGES)} onClick={() => pick(OPEN_STAGES)} />
        <Kpi label="Win rate" value={k.won + k.lost ? `${k.winRate}%` : '–'} sub={`${k.won} of ${k.won + k.lost} closed`} icon={Percent} tone={k.won + k.lost ? (k.winRate >= 50 ? 'good' : 'warning') : undefined} selected={only(['Won', 'Lost'])} onClick={() => pick(['Won', 'Lost'])} />
      </KpiGrid>

      <div className="no-print flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">Stages</span>
        {d.stages.map((s) => {
          const on = f.stages.includes(s.key)
          return (
            <button key={s.key} onClick={() => toggleStage(s.key)} className={clsx('inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium', on ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-ink-2 hover:border-slate-400')}>
              <span className="size-2 rounded-full" style={{ background: STAGE_COLOR[s.key] }} />{s.label}
              <span className={clsx('num rounded-full px-1.5 text-[11px]', on ? 'bg-white/20' : 'bg-slate-100')}>{d.stageCounts[s.key]}</span>
            </button>
          )
        })}
        {f.stages.length > 0 && <button onClick={() => set({ stages: [] })} className="ml-1 text-xs font-medium text-brand-600 hover:underline">Clear</button>}
      </div>

      {f.view === 'kanban' ? (
        <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-xs text-ink-3">Click a lead to see its details · click a column title to show only that stage</span>
          <ExpandControls onExpand={() => full.setAll(boardStages.flatMap((s) => s.rows.map((_, i) => `k-${s.key}-${i}`)))} onCollapse={full.clear} />
        </div>
        <div className="scroll-thin flex gap-3 overflow-x-auto pb-2">
          {boardStages.map((s) => (
            <div key={s.key} className="w-72 shrink-0 rounded-xl bg-slate-100/80 p-2">
              <button type="button" onClick={() => pick([s.key])} title={only([s.key]) ? 'Show all stages' : `Show only ${s.label}`}
                className={clsx('flex w-full items-center justify-between rounded-lg px-1.5 py-1.5 text-left hover:bg-white/70', only([s.key]) && 'bg-white ring-1 ring-brand-600/30')}>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold"><span className="size-2.5 rounded-full" style={{ background: STAGE_COLOR[s.key] }} />{s.label}</span>
                <span className="text-xs text-ink-3">{s.rows.length} · {aed(s.value)}</span>
              </button>
              <div className="scroll-thin max-h-[560px] space-y-2 overflow-y-auto p-0.5">
                {s.rows.map((r, i) => {
                  const k = `k-${s.key}-${i}`, o = full.has(k)
                  const dates = [['Visit planned', r.svPlanned], ['Visit done', r.svCompleted], ['Report', r.reportDate], ['Proposal', r.proposalDate]] as const
                  return (
                    <button type="button" key={i} onClick={() => full.toggle(k)} aria-expanded={o}
                      className={clsx('block w-full rounded-lg border bg-white p-3 text-left shadow-xs transition-colors hover:border-brand-600/40', o ? 'border-brand-600/40 ring-1 ring-brand-600/20' : 'border-slate-200')}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[13px] font-medium">{r.client || '—'}</div>
                        {o ? <ChevronDown className="size-4 shrink-0 text-ink-4" /> : <ChevronRight className="size-4 shrink-0 text-ink-4" />}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-3">{r.jobNum || '—'}</div>
                      {r.scope && <div className={clsx('mt-1.5 text-xs text-ink-2', !o && 'line-clamp-2')}>{r.scope}</div>}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{aed(r.amount)}</span>
                        <Flag r={r} />
                      </div>
                      {o && (
                        <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-xs">
                          {r.group && <><dt className="text-ink-3">Group</dt><dd className="text-ink-2">{r.group}</dd></>}
                          {r.type && <><dt className="text-ink-3">Type</dt><dd className="text-ink-2">{r.type}</dd></>}
                          {dates.map(([l, v]) => <Fragment key={l}><dt className="text-ink-3">{l}</dt><dd className="text-ink-2">{shortDate(v)}</dd></Fragment>)}
                          {r.remarks && <><dt className="text-ink-3">Remarks</dt><dd className="whitespace-pre-line text-ink-2">{r.remarks}</dd></>}
                        </dl>
                      )}
                    </button>
                  )
                })}
                {!s.rows.length && <div className="py-6 text-center text-xs text-ink-4">Empty</div>}
              </div>
            </div>
          ))}
        </div>
        </div>
      ) : (
        <Card title={`${plural(d.rows.length, 'lead')} · ${aed(d.total)}`} subtitle="Click a lead to see its full scope and remarks" pad={false}
          right={<ExpandControls onExpand={shut.clear} onCollapse={() => shut.setAll([...d.stages.map((s) => s.key), 'other'])} />}>
          {d.rows.length ? (
            <TableWrap max={720}>
              <table className="tbl">
                <thead><tr><SortTh k="client" sort={sort} text>Client</SortTh><SortTh k="job" sort={sort} text>Job #</SortTh><SortTh k="scope" sort={sort} text>Scope</SortTh><SortTh k="planned" sort={sort}>Visit planned</SortTh><SortTh k="done" sort={sort}>Visit done</SortTh><SortTh k="proposal" sort={sort}>Proposal</SortTh><SortTh k="amount" sort={sort} className="r">Amount</SortTh><SortTh k="remarks" sort={sort} text>Remarks / flag</SortTh></tr></thead>
                <tbody>
                  {[...d.stages.map((s) => ({ key: s.key, label: s.label, rows: s.rows, value: s.value })), { key: 'other', label: 'Other status', rows: d.other, value: d.other.reduce((a, r) => a + r.amount, 0) }]
                    .filter((s) => s.rows.length)
                    .map((s) => [
                      <tr key={s.key} {...toggleRow(shut, s.key, 'bg-slate-50/80')}>
                        <td colSpan={6}><Expander open={!shut.has(s.key)} onClick={() => shut.toggle(s.key)}><span className="inline-flex items-center gap-2 font-semibold"><span className="size-2.5 rounded-full" style={{ background: STAGE_COLOR[s.key] ?? '#94a3b8' }} />{s.label}<span className="text-xs font-normal text-ink-3">({s.rows.length})</span></span></Expander></td>
                        <td className="r font-semibold">{aed(s.value)}</td><td />
                      </tr>,
                      ...(shut.has(s.key) ? [] : sortRows(s.rows, sort.s, lv)).map((r) => {
                        const i = s.rows.indexOf(r)
                        const k = `${s.key}-${i}`, o = full.has(k)
                        return (
                        <tr key={k} {...toggleRow(full, k, o ? 'bg-brand-50/40' : undefined)}>
                          <td className={clsx('max-w-56 pl-8 font-medium', !o && 'truncate')} title={r.client}>{r.client || '—'}</td>
                          <td className="text-ink-3">{r.jobNum || '—'}</td>
                          <td className={clsx('max-w-xs text-ink-2', !o && 'truncate')} title={r.scope}>{r.scope || '—'}</td>
                          <td className="whitespace-nowrap text-ink-2">{shortDate(r.svPlanned)}</td>
                          <td className="whitespace-nowrap text-ink-2">{shortDate(r.svCompleted)}</td>
                          <td className="whitespace-nowrap text-ink-2">{shortDate(r.proposalDate)}</td>
                          <td className="r">{aed(r.amount)}</td>
                          <td className="max-w-xs"><div className="flex flex-col items-start gap-1"><Flag r={r} />{r.remarks && <span className="text-xs text-ink-3">{r.remarks}</span>}{s.key === 'other' && <span className="text-xs text-ink-4">{effStage(r) || 'No status'}</span>}</div></td>
                        </tr>
                        )
                      }),
                    ])}
                </tbody>
              </table>
            </TableWrap>
          ) : <Empty title="No leads for this period" hint="Try All time or clear the stage filter." />}
        </Card>
      )}
    </Page>
  )
}
