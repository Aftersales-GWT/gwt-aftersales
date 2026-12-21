import clsx from 'clsx'
import { BarChart3, Table2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compact } from '../lib/format'
import { Card, SortTh, sortRows, useSort } from './ui'

export interface Series { key: string; label: string; color: string }
type Row = Record<string, string | number>

const AXIS = { stroke: '#c2c2c2', tick: { fill: '#666666', fontSize: 11 }, tickLine: false }

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
      {series.map((s) => (
        <span key={s.key} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  )
}

function TipBox({ active, payload, label, fmt, series, total, hint }: { active?: boolean; payload?: { dataKey?: string | number; value?: number }[]; label?: string | number; fmt: (v: number) => string; series: Series[]; total?: boolean; hint?: string }) {
  if (!active || !payload?.length) return null
  const vals = series.map((s) => ({ s, v: Number(payload.find((p) => p.dataKey === s.key)?.value ?? 0) }))
  return (
    <div className="min-w-44 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-ink">{label}</div>
      {vals.map(({ s, v }) => (
        <div key={s.key} className="flex items-center justify-between gap-4 py-0.5">
          <span className="inline-flex items-center gap-1.5 text-ink-2"><span className="size-2 rounded-sm" style={{ background: s.color }} />{s.label}</span>
          <span className="num font-medium text-ink">{fmt(v)}</span>
        </div>
      ))}
      {total && series.length > 1 && (
        <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold text-ink">
          <span>Total</span><span className="num">{fmt(vals.reduce((a, b) => a + b.v, 0))}</span>
        </div>
      )}
      {hint && <div className="mt-1.5 border-t border-slate-100 pt-1 text-[11px] text-ink-3">{hint}</div>}
    </div>
  )
}

function DataTable({ data: all, series, xKey, xLabel, fmt, total, onSelect, isSelected }: { data: Row[]; series: Series[]; xKey: string; xLabel: string; fmt: (v: number) => string; total?: boolean; onSelect?: (row: Row, series?: string) => void; isSelected?: (row: Row) => boolean }) {
  const sort = useSort()
  const sum = (r: Row) => series.reduce((a, s) => a + Number(r[s.key] ?? 0), 0)
  // The first column keeps the chart's own order (months, years) unless a heading is clicked
  const data = sortRows(all, sort.s, (r, k) => (k === '__x' ? all.indexOf(r) : k === '__t' ? sum(r) : Number(r[k] ?? 0)))
  return (
    <div className="scroll-thin max-h-80 overflow-auto">
      <table className="tbl">
        <thead><tr><SortTh k="__x" sort={sort} text>{xLabel}</SortTh>{series.map((s) => <SortTh key={s.key} k={s.key} sort={sort} className="r">{s.label}</SortTh>)}{total && series.length > 1 && <SortTh k="__t" sort={sort} className="r">Total</SortTh>}</tr></thead>
        <tbody>
          {data.map((r, i) => (
            <tr key={i} className={clsx(onSelect && 'cursor-pointer hover:bg-brand-50/60', isSelected?.(r) && 'bg-brand-50')} onClick={onSelect && (() => onSelect(r))}>
              <td className="font-medium">{r[xKey]}</td>
              {series.map((s) => <td key={s.key} className={clsx('r', onSelect && 'hover:underline')} onClick={onSelect && ((e) => { e.stopPropagation(); onSelect(r, s.key) })}>{fmt(Number(r[s.key] ?? 0))}</td>)}
              {total && series.length > 1 && <td className="r font-semibold">{fmt(series.reduce((a, s) => a + Number(r[s.key] ?? 0), 0))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface BarProps {
  title: ReactNode
  subtitle?: ReactNode
  data: Row[]
  series: Series[]
  xKey: string
  xLabel?: string
  stacked?: boolean
  height?: number
  fmt?: (v: number) => string
  axisFmt?: (v: number) => string
  right?: ReactNode
  className?: string
  /** Click a bar / point (series = the bar's series) or a row of the table view */
  onSelect?: (row: Row, series?: string) => void
  /** Highlight the selected category; other bars fade */
  isSelected?: (row: Row) => boolean
  /** Tooltip hint shown under the values, e.g. "Click to filter" */
  hint?: string
  /** Name that remembers whether this chart is hidden (defaults to the title) */
  chartId?: string
}
const idOf = (title: ReactNode, series: Series[], chartId?: string) => chartId ?? (typeof title === 'string' ? title : series.map((s) => s.key).join(','))

/** Bar chart card: grouped or stacked, with a Chart / Table switch. */
export function BarCard({ title, subtitle, data, series, xKey, xLabel = 'Period', stacked, height = 260, fmt = (v) => compact(v), axisFmt = compact, right, className, onSelect, isSelected, hint = 'Click to filter', chartId }: BarProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  // A bar click (with its series) also bubbles to the chart click; the ref stops the second call
  const barHit = useRef(false)
  const anySel = !!isSelected && data.some((r) => isSelected(r))
  const chartClick = (st: { activeTooltipIndex?: number | string | null } | null) => {
    if (barHit.current) { barHit.current = false; return }
    const i = Number(st?.activeTooltipIndex)
    if (onSelect && Number.isInteger(i) && data[i]) onSelect(data[i])
  }
  const empty = !data.length || data.every((r) => series.every((s) => !Number(r[s.key])))
  return (
    <Card
      className={className}
      title={title}
      subtitle={subtitle}
      chart={idOf(title, series, chartId)}
      right={<>{right}<ViewSwitch view={view} onChange={setView} /></>}
    >
      {view === 'table' ? (
        <DataTable data={data} series={series} xKey={xKey} xLabel={xLabel} fmt={fmt} total={stacked} onSelect={onSelect} isSelected={isSelected} />
      ) : empty ? (
        <div className="flex items-center justify-center text-sm text-ink-3" style={{ height }}>No data for this selection</div>
      ) : (
        <div className="space-y-3">
          <Legend series={series} />
          <div style={{ height }} className={clsx(onSelect && '[&_.recharts-surface]:cursor-pointer')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%" onClick={onSelect ? chartClick : undefined}>
                <CartesianGrid vertical={false} stroke="#e7e7e7" strokeWidth={1} />
                <XAxis dataKey={xKey} {...AXIS} axisLine={{ stroke: '#c2c2c2' }} interval="preserveStartEnd" minTickGap={8} />
                <YAxis {...AXIS} axisLine={false} width={52} tickFormatter={axisFmt} />
                <Tooltip cursor={{ fill: 'rgba(15,23,42,0.04)' }} content={(p) => <TipBox {...(p as object)} fmt={fmt} series={series} total={stacked} hint={onSelect ? hint : undefined} />} />
                {series.map((s, i) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color}
                    stackId={stacked ? 'a' : undefined}
                    maxBarSize={24}
                    radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
                    stroke={stacked ? '#fff' : undefined}
                    strokeWidth={stacked ? 1 : 0}
                    isAnimationActive={false}
                    onClick={onSelect ? (e: { payload?: Row }) => { if (e?.payload) { barHit.current = true; onSelect(e.payload, s.key) } } : undefined}
                  >
                    {anySel && data.map((r, j) => <Cell key={j} fillOpacity={isSelected!(r) ? 1 : 0.3} />)}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Card>
  )
}

/** Line chart card (one axis only). */
export function LineCard({ title, subtitle, data, series, xKey, xLabel = 'Period', height = 240, fmt = (v) => compact(v), axisFmt = compact, right, className, chartId }: BarProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  return (
    <Card className={className} title={title} subtitle={subtitle} chart={idOf(title, series, chartId)} right={<>{right}<ViewSwitch view={view} onChange={setView} /></>}>
      {view === 'table' ? (
        <DataTable data={data} series={series} xKey={xKey} xLabel={xLabel} fmt={fmt} />
      ) : (
        <div className="space-y-3">
          <Legend series={series} />
          <div style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#e7e7e7" />
                <XAxis dataKey={xKey} {...AXIS} axisLine={{ stroke: '#c2c2c2' }} />
                <YAxis {...AXIS} axisLine={false} width={52} tickFormatter={axisFmt} />
                <Tooltip cursor={{ stroke: '#c2c2c2' }} content={(p) => <TipBox {...(p as object)} fmt={fmt} series={series} />} />
                {series.map((s) => (
                  <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: s.color }} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Card>
  )
}

export function ViewSwitch({ view, onChange }: { view: 'chart' | 'table'; onChange: (v: 'chart' | 'table') => void }) {
  return (
    <div className="no-print inline-flex rounded-md bg-slate-100 p-0.5">
      {(['chart', 'table'] as const).map((v) => {
        const I = v === 'chart' ? BarChart3 : Table2
        return (
          <button key={v} onClick={() => onChange(v)} title={v === 'chart' ? 'Chart view' : 'Table view'} className={clsx('rounded px-1.5 py-1', view === v ? 'bg-white text-ink shadow-sm' : 'text-ink-4 hover:text-ink-2')}>
            <I className="size-3.5" />
          </button>
        )
      })}
    </div>
  )
}

/** Horizontal bar list in HTML — ranked items with value labels. */
export function HBarList({ items, fmt, color = '#257de0', empty = 'No data' }: { items: { label: ReactNode; value: number; color?: string; sub?: ReactNode; key: string; onClick?: () => void; hint?: string; selected?: boolean }[]; fmt: (v: number) => string; color?: string; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (!items.length) return <div className="py-8 text-center text-sm text-ink-3">{empty}</div>
  return (
    <ul className="space-y-2.5">
      {items.map((it) => (
        <li key={it.key} className="group">
          {(() => {
            const body = (
              <>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className={clsx('min-w-0 truncate text-ink-2', it.onClick && 'group-hover:text-ink group-hover:underline')}>{it.label}</span>
                  <span className="num shrink-0 font-medium text-ink">{fmt(it.value)}{it.sub && <span className="ml-1.5 text-xs font-normal text-ink-3">{it.sub}</span>}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${(it.value / max) * 100}%`, background: it.color ?? color }} />
                </div>
              </>
            )
            return it.onClick ? (
              <button type="button" onClick={it.onClick} title={it.hint} className={clsx('-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-1 text-left hover:bg-slate-50', it.selected && 'bg-brand-50 ring-1 ring-brand-600/30')}>{body}</button>
            ) : body
          })()}
        </li>
      ))}
    </ul>
  )
}

/** Tiny sparkline (inline SVG) — used for late-payment history. */
export function Sparkline({ values, color = '#257de0', w = 96, h = 26 }: { values: number[]; color?: string; w?: number; h?: number }) {
  if (values.length < 2) return <span className="text-xs text-ink-4">—</span>
  const max = Math.max(...values, 1), min = Math.min(...values, 0)
  const x = (i: number) => 4 + (i / (values.length - 1)) * (w - 8)
  const y = (v: number) => h - 4 - ((v - min) / (max - min || 1)) * (h - 8)
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  return (
    <svg width={w} height={h} className="overflow-visible">
      <title>{values.join(', ')} days</title>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={3} fill={color} stroke="#fff" strokeWidth={1.5} />
    </svg>
  )
}
