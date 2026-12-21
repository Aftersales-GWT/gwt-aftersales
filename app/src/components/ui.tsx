import clsx from 'clsx'
import { AlertOctagon, AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, ChevronDown, ChevronRight, Clock, Eye, EyeOff, Inbox, RotateCcw, type LucideIcon } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useChartStore } from '../store/charts'
import { useState, type ReactNode } from 'react'
import { GROUPS, MONTHS, groupColor } from '../lib/constants'
import { useSortStore, type SortState } from '../store/sorts'

/* ── Layout ─────────────────────────────────────────────────────────── */
export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5 px-4 py-5 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-ink-3">{subtitle}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-end gap-x-3 gap-y-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function Card({ title, subtitle, right, children, className, pad = true, chart }: { title?: ReactNode; subtitle?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean; chart?: string }) {
  // A chart card can be hidden with its own button or the top-bar switch; the choice is remembered per page
  const path = useLocation().pathname
  const id = chart ? `${path}|${chart}` : ''
  const hidden = useChartStore((st) => (id ? (st.own[id] ?? st.all) : false))
  const toggle = useChartStore((st) => st.toggle)
  return (
    <section className={clsx('card rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(11,37,69,0.06)]', hidden && 'no-print', className)}>
      {(title || right || chart) && (
        <header className={clsx('flex flex-wrap items-center justify-between gap-2 rounded-t-xl bg-navy-50/70 px-4 py-3', hidden ? 'rounded-b-xl' : 'border-b border-navy-100/70')}>
          <div className="min-w-0">
            {title && <h2 className="text-[14px] font-semibold text-navy-900">{title}</h2>}
            {subtitle && !hidden && <p className="text-xs text-ink-3">{subtitle}</p>}
          </div>
          {(right || chart) && (
            <div className="flex items-center gap-2">
              {!hidden && right}
              {chart && (
                <button type="button" onClick={() => toggle(id)} title={hidden ? 'Show this chart' : 'Hide this chart'}
                  className="no-print inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-ink-3 hover:bg-white hover:text-ink">
                  {hidden ? <><Eye className="size-3.5" />Show chart</> : <><EyeOff className="size-3.5" />Hide</>}
                </button>
              )}
            </div>
          )}
        </header>
      )}
      {!hidden && <div className={clsx(pad && 'p-4')}>{children}</div>}
    </section>
  )
}

/* ── KPIs ───────────────────────────────────────────────────────────── */
const BRAND = '#008dc4'
/** Themed card fill: a soft brand-blue wash, so the figures stand out from the white panels. */
const TINT = 'linear-gradient(135deg, #dcedf8 0%, #f2f8fc 100%)'
/** The same wash in any colour (flow cards use their stage colour). */
const tint = (c: string) => `linear-gradient(135deg, color-mix(in srgb, ${c} 15%, white) 0%, color-mix(in srgb, ${c} 4%, white) 100%)`
export function KpiGrid({ children, cols = 6 }: { children: ReactNode; cols?: number }) {
  const c = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6', 8: 'lg:grid-cols-4 xl:grid-cols-8' }[cols] ?? 'lg:grid-cols-6'
  return <div className={clsx('grid grid-cols-2 gap-3 md:grid-cols-3', c)}>{children}</div>
}

export function Kpi({ label, value, sub, icon: Icon, tone, accent, onClick, selected, hint }: { label: string; value: ReactNode; sub?: ReactNode; icon?: LucideIcon; tone?: Tone; accent?: string; onClick?: () => void; selected?: boolean; hint?: string }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      title={hint ?? (onClick ? (selected ? 'Click again to clear this filter' : 'Click to filter by this') : undefined)}
      className={clsx(
        'card relative flex flex-col justify-start overflow-hidden rounded-xl border py-3.5 pr-4 pl-5 text-left shadow-[0_1px_3px_rgba(11,37,69,0.08)] transition',
        selected ? 'border-navy-900 ring-2 ring-navy-900/25' : 'border-brand/20',
        onClick && !selected && 'cursor-pointer hover:border-brand/45 hover:shadow-md',
      )}
      style={{ background: TINT }}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: accent ?? (tone ? TONE[tone].dot : BRAND) }} />
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-navy-700 uppercase">{label}</span>
        {Icon && <span className="rounded-lg bg-white/80 p-1.5 shadow-xs"><Icon className="size-4 text-brand-600" strokeWidth={2} /></span>}
      </div>
      <div className="mt-1 text-[24px] leading-tight font-bold tracking-tight text-navy-900">{value}</div>
      {sub && <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">{tone && <StatusDot tone={tone} />}{sub}</div>}
    </Tag>
  )
}

/* ── Status (reserved colours, always icon + label) ─────────────────── */
export type Tone = 'good' | 'warning' | 'serious' | 'critical' | 'neutral' | 'info'
const TONE: Record<Tone, { cls: string; icon: LucideIcon | null; dot: string }> = {
  good: { cls: 'bg-green-50 text-green-800 ring-green-600/20', icon: CheckCircle2, dot: '#0aac23' },
  warning: { cls: 'bg-amber-50 text-amber-800 ring-amber-500/25', icon: Clock, dot: '#fbb315' },
  serious: { cls: 'bg-orange-50 text-orange-800 ring-orange-500/25', icon: AlertTriangle, dot: '#f18a59' },
  critical: { cls: 'bg-red-50 text-red-800 ring-red-600/20', icon: AlertOctagon, dot: '#dc3c3d' },
  neutral: { cls: 'bg-slate-100 text-slate-700 ring-slate-500/15', icon: null, dot: '#94a3b8' },
  info: { cls: 'bg-sky-50 text-sky-800 ring-sky-600/20', icon: null, dot: '#257de0' },
}
export function Badge({ tone = 'neutral', children, icon = true }: { tone?: Tone; children: ReactNode; icon?: boolean }) {
  const t = TONE[tone]
  const I = icon ? t.icon : null
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset', t.cls)}>
      {I && <I className="size-3" strokeWidth={2.5} />}
      {children}
    </span>
  )
}
export function StatusDot({ tone }: { tone: Tone }) {
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: TONE[tone].dot }} />
}

export function GroupTag({ group }: { group: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-ink-2">
      <span className="size-2 rounded-sm" style={{ background: groupColor(group) }} />
      {group || '—'}
    </span>
  )
}

/* ── Filters ────────────────────────────────────────────────────────── */
export function FilterBar({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  return (
    <div className="no-print flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      {children}
      {onReset && (
        <button onClick={onReset} className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-ink-3 hover:bg-slate-100 hover:text-ink">
          <RotateCcw className="size-3.5" /> Reset
        </button>
      )}
    </div>
  )
}

/** The Reset link on its own, for filters placed beside a page heading. */
export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-ink-3 hover:bg-white hover:text-ink">
      <RotateCcw className="size-3.5" /> Reset
    </button>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10.5px] font-semibold tracking-wide text-ink-3 uppercase">{label}</span>
      {children}
    </label>
  )
}

export interface Opt { value: string; label: string }
export function Select({ value, onChange, options, className }: { value: string; onChange: (v: string) => void; options: Opt[]; className?: string }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx('h-8 appearance-none rounded-lg border border-slate-300 bg-white pr-8 pl-2.5 text-[13px] text-ink shadow-xs outline-none hover:border-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20', className)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-2 right-2 size-4 text-ink-4" />
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex h-8 items-center rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'h-7 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors',
            value === o.value ? 'bg-white text-ink shadow-sm ring-1 ring-slate-200' : 'text-ink-3 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx('inline-flex h-8 items-center gap-2 text-[12.5px] font-medium', disabled ? 'cursor-not-allowed text-ink-4' : 'text-ink-2')}
      title={disabled ? 'Pick a month first' : undefined}
    >
      <span className={clsx('relative h-4.5 w-8 rounded-full transition-colors', checked && !disabled ? 'bg-brand' : 'bg-slate-300')}>
        <span className={clsx('absolute top-0.5 size-3.5 rounded-full bg-white shadow transition-all', checked && !disabled ? 'left-4' : 'left-0.5')} />
      </span>
      {label}
    </button>
  )
}

/** Group chips with an optional count badge per group. */
export function GroupChips({ value, onChange, counts, groups = [...GROUPS], allLabel = 'All groups', badgeTitle }: { value: string; onChange: (g: string) => void; counts?: Record<string, number>; groups?: string[]; allLabel?: string; badgeTitle?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {['all', ...groups].map((g) => {
        const on = value === g
        const n = g === 'all' ? (counts ? groups.reduce((a, x) => a + (counts[x] ?? 0), 0) : undefined) : counts?.[g]
        return (
          <button
            key={g}
            onClick={() => onChange(g)}
            className={clsx(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
              on ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-ink-2 hover:border-slate-400',
            )}
          >
            {g !== 'all' && <span className="size-2 rounded-full" style={{ background: groupColor(g) }} />}
            {g === 'all' ? allLabel : g}
            {n !== undefined && (
              <span title={badgeTitle} className={clsx('num rounded-full px-1.5 text-[11px] font-semibold', on ? 'bg-white/20' : 'bg-slate-100 text-ink-2')}>{n}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export const monthOptions = (all = 'All months'): Opt[] => [{ value: 'all', label: all }, ...MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))]
export const yearOptions = (years: (string | number)[], all = 'All years'): Opt[] => [{ value: 'all', label: all }, ...years.map((y) => ({ value: String(y), label: String(y) }))]
export const groupOptions = (all = 'All groups'): Opt[] => [{ value: 'all', label: all }, ...GROUPS.map((g) => ({ value: g, label: g }))]

/* ── Misc ───────────────────────────────────────────────────────────── */
export function Empty({ title = 'Nothing to show', hint }: { title?: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Inbox className="size-8 text-slate-300" />
      <div className="text-sm font-medium text-ink-2">{title}</div>
      {hint && <div className="max-w-sm text-xs text-ink-3">{hint}</div>}
    </div>
  )
}

export function Button({ children, onClick, variant = 'secondary', icon: Icon, disabled, title }: { children?: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'ghost'; icon?: LucideIcon; disabled?: boolean; title?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={clsx(
        'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-colors disabled:opacity-50',
        variant === 'primary' && 'bg-navy-900 text-white hover:bg-navy-800',
        variant === 'secondary' && 'border border-slate-300 bg-white text-ink-2 shadow-xs hover:bg-slate-50',
        variant === 'ghost' && 'text-ink-2 hover:bg-slate-100',
      )}
    >
      {Icon && <Icon className="size-4" />}
      {children}
    </button>
  )
}

/** Expandable row trigger for tree tables. */
export function Expander({ open, onClick, children, depth = 0 }: { open: boolean; onClick: () => void; children: ReactNode; depth?: number }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); onClick() }} className="flex min-w-0 items-center gap-1.5 text-left" style={{ paddingLeft: depth * 20 }}>
      {open ? <ChevronDown className="size-4 shrink-0 text-ink-4" /> : <ChevronRight className="size-4 shrink-0 text-ink-4" />}
      {children}
    </button>
  )
}

/** Row classes for a table row you can click anywhere on. */
export const ROW_CLICK = 'cursor-pointer hover:bg-brand-50/60'

/** Props for a tree row that opens / closes when clicked anywhere. */
export const toggleRow = (ex: { toggle: (k: string) => void }, k: string, className?: string) => ({
  className: clsx(className, ROW_CLICK),
  onClick: () => ex.toggle(k),
})

/** Props for a row that opens another page when clicked anywhere. */
export const linkRow = (onClick: () => void, title: string, className?: string) => ({ className: clsx(className, ROW_CLICK), onClick, title })

/** "Expand all · Collapse all" links for tree tables. */
export function ExpandControls({ onExpand, onCollapse, className }: { onExpand: () => void; onCollapse: () => void; className?: string }) {
  return (
    <div className={clsx('no-print flex items-center gap-3 text-xs font-medium text-brand-600', className)}>
      <button className="hover:underline" onClick={onExpand}>Expand all</button>
      <button className="hover:underline" onClick={onCollapse}>Collapse all</button>
    </div>
  )
}

/** Filter chip for a single client / project picked by clicking a row; ✕ clears it. */
export function PickChip({ label, value, onClear }: { label: string; value: string; onClear: () => void }) {
  return (
    <Field label={label}>
      <button onClick={onClear} title={`Show all (clear ${label.toLowerCase()})`} className="inline-flex h-9 max-w-64 items-center gap-1.5 rounded-md bg-brand-50 px-3 text-sm font-medium text-brand-600 hover:bg-brand-50/70"><span className="truncate">{value}</span><span aria-hidden>✕</span></button>
    </Field>
  )
}

/** A card title that opens the page behind it. */
export function CardLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} title="Open the full page" className="group/l inline-flex items-center gap-1 text-left hover:text-brand-600">
      {children}<ChevronRight className="size-4 text-ink-4 transition-transform group-hover/l:translate-x-0.5 group-hover/l:text-brand-600" />
    </button>
  )
}

/* ── Sortable column headers ─────────────────────────────────────────
   Click a heading: sort by it; click again: reverse; a third time: back to the table's own order. */
export type { SortState } from '../store/sorts'
export { sortRows } from '../lib/sortVals'
export type Sorter = { s: SortState; toggle: (key: string, first?: 'asc' | 'desc') => void; clear: () => void }

const nextSort = (p: SortState, key: string, first: 'asc' | 'desc'): SortState =>
  !p || p.key !== key ? { key, dir: first } : p.dir === first ? { key, dir: first === 'asc' ? 'desc' : 'asc' } : null

/** Column sort. With an id the sort is kept in the shared store, so it survives page changes and the PPT export follows it. */
export function useSort(id?: string): Sorter {
  const [local, setLocal] = useState<SortState>(null)
  const stored = useSortStore((st) => (id ? st.sorts[id] ?? null : null))
  const put = useSortStore((st) => st.put)
  const s = id ? stored : local
  return {
    s,
    toggle: (key, first = 'desc') => (id ? put(id, nextSort(s, key, first)) : setLocal((p) => nextSort(p, key, first))),
    clear: () => (id ? put(id, null) : setLocal(null)),
  }
}

/** A table heading you click to sort. Text columns start A→Z, number and date columns start highest / latest first. */
export function SortTh({ k, sort, children, className, text, colSpan, rowSpan }: { k: string; sort: Sorter; children: ReactNode; className?: string; text?: boolean; colSpan?: number; rowSpan?: number }) {
  const on = sort.s?.key === k ? sort.s.dir : null
  const Icon = on === 'asc' ? ArrowUp : on === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <th className={className} colSpan={colSpan} rowSpan={rowSpan} aria-sort={on === 'asc' ? 'ascending' : on === 'desc' ? 'descending' : undefined}>
      <button type="button" onClick={() => sort.toggle(k, text ? 'asc' : 'desc')} title="Sort by this column"
        className={clsx('group/s inline-flex items-center gap-1 uppercase hover:text-ink', on && 'text-ink')}>
        {children}
        <Icon className={clsx('size-3 shrink-0', on ? 'opacity-100' : 'opacity-0 group-hover/s:opacity-60')} />
      </button>
    </th>
  )
}

export function useExpand(initial: string[] = []) {
  const [open, setOpen] = useState<Set<string>>(new Set(initial))
  return {
    has: (k: string) => open.has(k),
    toggle: (k: string) => setOpen((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n }),
    setAll: (keys: string[]) => setOpen(new Set(keys)),
    clear: () => setOpen(new Set()),
  }
}

export function TableWrap({ children, max }: { children: ReactNode; max?: number }) {
  return <div className="scroll-thin overflow-auto" style={max ? { maxHeight: max } : undefined}>{children}</div>
}

export function Progress({ value, tone }: { value: number; tone?: Tone }) {
  const v = Math.max(0, Math.min(100, value))
  const color = tone ? TONE[tone].dot : '#257de0'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full" style={{ width: `${v}%`, background: color }} />
      </div>
      <span className="num text-xs text-ink-2">{Math.round(value)}%</span>
    </div>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs text-ink-3">{children}</p>
}

/* ── Flow cards: stages joined by arrows, each with a value and a count ── */
export function Flow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-stretch gap-2">{children}</div>
}

export function FlowArrow() {
  return (
    <div className="flex items-center text-ink-4" aria-hidden>
      <ChevronRight className="size-5" strokeWidth={2.5} />
    </div>
  )
}

export function FlowCard({ label, primary, secondary, sub, accent, selected, onClick, className }: { label: string; primary: ReactNode; secondary?: ReactNode; sub?: ReactNode; accent?: string; selected?: boolean; onClick?: () => void; className?: string }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      title={onClick ? (selected ? 'Click again to clear this filter' : 'Click to filter by this') : undefined}
      className={clsx(
        'card relative flex min-w-[150px] flex-1 flex-col justify-start overflow-hidden rounded-xl border px-4 py-3 text-left shadow-[0_1px_3px_rgba(11,37,69,0.08)] transition',
        selected ? 'border-navy-900 ring-2 ring-navy-900/25' : 'border-slate-300/60',
        onClick && !selected && 'hover:border-slate-400 hover:shadow-md',
        className,
      )}
      style={{ background: accent ? tint(accent) : TINT }}
    >
      {accent && <span className="absolute inset-x-0 top-0 h-1" style={{ background: accent }} />}
      <div className="text-[11px] font-semibold tracking-wide text-navy-700 uppercase">{label}</div>
      <div className="mt-1 text-[24px] leading-tight font-bold tracking-tight whitespace-nowrap text-navy-900">{primary}</div>
      {secondary && <div className="mt-0.5 text-[13px] font-medium text-ink-2">{secondary}</div>}
      {sub && <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">{sub}</div>}
    </Tag>
  )
}

/** One card split into two halves (e.g. Overdue | Upcoming, On time | Delayed). The header and each half can be clicked. */
export function FlowSplit({ label, total, parts, className, selected, onClick }: { label: string; total?: ReactNode; parts: { label: string; primary: ReactNode; secondary?: ReactNode; tone?: Tone; onClick?: () => void; selected?: boolean }[]; className?: string; selected?: boolean; onClick?: () => void }) {
  const hint = (on?: boolean) => (on ? 'Click again to clear this filter' : 'Click to filter by this')
  return (
    <div className={clsx('card min-w-[260px] flex-[1.6] rounded-xl border px-2 py-2 shadow-[0_1px_3px_rgba(11,37,69,0.08)]', selected ? 'border-navy-900 ring-2 ring-navy-900/25' : 'border-brand/20', className)} style={{ background: TINT }}>
      {onClick ? (
        <button onClick={onClick} title={hint(selected)} className="flex w-full items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left hover:bg-white/60">
          <span className="text-[11px] font-semibold tracking-wide text-navy-700 uppercase">{label}</span>
          {total && <span className="text-[13px] font-semibold text-navy-900">{total}</span>}
        </button>
      ) : (
        <div className="flex items-baseline justify-between gap-2 px-2 py-1">
          <span className="text-[11px] font-semibold tracking-wide text-navy-700 uppercase">{label}</span>
          {total && <span className="text-[13px] font-semibold text-navy-900">{total}</span>}
        </div>
      )}
      <div className="mt-0.5 grid grid-cols-2 gap-1">
        {parts.map((p) => {
          const T = p.onClick ? 'button' : 'div'
          return (
            <T key={p.label} onClick={p.onClick} title={p.onClick ? hint(p.selected) : undefined}
              className={clsx('rounded-lg bg-white/70 px-2 py-1.5 text-left transition', p.selected ? 'ring-2 ring-navy-900/50' : p.onClick && 'hover:bg-white')}>
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink-2">{p.tone && <StatusDot tone={p.tone} />}{p.label}</div>
              <div className="mt-0.5 text-[18px] leading-tight font-bold tracking-tight whitespace-nowrap text-navy-900">{p.primary}</div>
              {p.secondary && <div className="text-xs text-ink-3">{p.secondary}</div>}
            </T>
          )
        })}
      </div>
    </div>
  )
}
