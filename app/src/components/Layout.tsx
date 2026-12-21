import clsx from 'clsx'
import { AlertTriangle, BarChart3, ChevronDown, Database, Download, Loader2, Menu, Printer, RefreshCw, X } from 'lucide-react'
import { useChartStore } from '../store/charts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { SOURCES } from '../lib/sources'
import type { SourceKey } from '../lib/types'
import { ACTION_PATHS, ALL_ITEMS, LOCKED, NAV, type NavGroup, type NavItem } from '../nav'
import { useData } from '../store/data'
import { Badge, Button } from './ui'

const groupsFor = (): NavGroup[] => (LOCKED ? [{ label: 'Action Centre', items: ALL_ITEMS.filter((i) => ACTION_PATHS.includes(i.path)) }] : NAV)
const inGroup = (g: NavGroup, path: string) => [...g.items, ...(g.more ?? [])].some((i) => i.path === path)

/** One entry inside a dropdown menu: icon, label and a one-line description. */
function MenuItem({ item, onNav }: { item: NavItem; onNav: () => void }) {
  const I = item.icon
  return (
    <NavLink
      to={item.path}
      end
      onClick={onNav}
      className={({ isActive }) => clsx('flex items-start gap-3 rounded-lg px-3 py-2 transition-colors', isActive ? 'bg-brand-50' : 'hover:bg-slate-50')}
    >
      {({ isActive }) => (
        <>
          <I className={clsx('mt-0.5 size-4 shrink-0', isActive ? 'text-brand-600' : 'text-ink-4')} />
          <span className="min-w-0">
            <span className={clsx('block text-[13px] font-medium', isActive ? 'text-brand-600' : 'text-ink')}>{item.label}</span>
            <span className="block text-xs text-ink-3">{item.desc}</span>
          </span>
        </>
      )}
    </NavLink>
  )
}

function TopNav() {
  const loc = useLocation()
  const [open, setOpen] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => setOpen(null), [loc.pathname])
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <nav ref={ref} className="hidden items-center gap-0.5 lg:flex">
      {groupsFor().map((g) => {
        const active = inGroup(g, loc.pathname)
        const cls = clsx('inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[13.5px] font-medium transition-colors', active ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/8 hover:text-white')
        // A group with a single page is a plain link; locked mode lists its pages directly
        if (g.items.length === 1 && !g.more) return <NavLink key={g.label} to={g.items[0].path} end className={cls}>{g.items[0].label}</NavLink>
        if (LOCKED) return g.items.map((i) => <NavLink key={i.path} to={i.path} end className={({ isActive }) => clsx('inline-flex h-9 items-center rounded-lg px-3 text-[13.5px] font-medium', isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/8 hover:text-white')}>{i.label}</NavLink>)
        return (
          <div key={g.label} className="relative">
            <button className={cls} onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label}>
              {g.label}
              <ChevronDown className={clsx('size-3.5 transition-transform', open === g.label && 'rotate-180')} />
            </button>
            {open === g.label && (
              <div className={clsx('absolute top-11 left-0 z-50 rounded-xl border border-slate-200 bg-white p-2 shadow-xl', g.more ? 'grid w-[640px] grid-cols-2 gap-x-2' : 'w-80')}>
                <div>
                  {g.more && <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold tracking-wider text-ink-4 uppercase">Action Centre</div>}
                  {g.items.map((i) => <MenuItem key={i.path} item={i} onNav={() => setOpen(null)} />)}
                </div>
                {g.more && (
                  <div className="border-l border-slate-100 pl-2">
                    <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold tracking-wider text-ink-4 uppercase">Analysis</div>
                    {g.more.map((i) => <MenuItem key={i.path} item={i} onNav={() => setOpen(null)} />)}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

/** Small screens: the menu opens as a full list under the bar. */
function MobileMenu({ onClose }: { onClose: () => void }) {
  return (
    <div className="no-print fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="scroll-thin absolute inset-x-0 top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto bg-white p-3 shadow-xl">
        {groupsFor().map((g) => (
          <div key={g.label} className="mb-2">
            <div className="px-3 pt-2 pb-1 text-[10.5px] font-semibold tracking-wider text-ink-4 uppercase">{g.label}</div>
            {[...g.items, ...(g.more ?? [])].map((i) => <MenuItem key={i.path} item={i} onNav={onClose} />)}
          </div>
        ))}
      </div>
    </div>
  )
}

function DataPanel({ onClose }: { onClose: () => void }) {
  const { status, load, loading, lastLoaded, warnings } = useData()
  return (
    <div className="absolute top-11 right-0 z-50 w-[420px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 text-ink shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Data connection</div>
          <div className="text-xs text-ink-3">{lastLoaded ? `Last loaded ${new Date(lastLoaded).toLocaleTimeString()}` : 'Not loaded yet'}</div>
        </div>
        <button onClick={onClose} className="rounded p-1 text-ink-4 hover:bg-slate-100"><X className="size-4" /></button>
      </div>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {(Object.keys(SOURCES) as SourceKey[]).map((k) => {
          const s = status[k]
          return (
            <li key={k} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-[13px] font-medium">{SOURCES[k].sheet}</div>
                <div className="truncate text-xs text-ink-3">{s.state === 'error' ? s.error : s.state === 'ok' ? `${s.rows} rows · via ${s.via}` : s.state}</div>
              </div>
              {s.state === 'ok' ? <Badge tone="good">Live</Badge> : s.state === 'error' ? <Badge tone="critical">Failed</Badge> : <Badge tone="neutral">{s.state === 'loading' ? 'Loading' : 'Idle'}</Badge>}
            </li>
          )
        })}
      </ul>
      {warnings.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {warnings.map((w, i) => <li key={i} className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">{w.message}</li>)}
        </ul>
      )}
      <div className="mt-3 flex justify-end">
        <Button variant="primary" icon={loading ? Loader2 : RefreshCw} onClick={() => load()} disabled={loading}>{loading ? 'Testing…' : 'Test connection'}</Button>
      </div>
    </div>
  )
}

const barBtn = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50'

/** Hide or show every chart on every page at once. */
function ChartsSwitch() {
  const hidden = useChartStore((st) => st.all)
  const setAll = useChartStore((st) => st.setAll)
  return (
    <button className={clsx(barBtn, hidden && 'bg-white/15 text-white')} onClick={() => setAll(!hidden)} title={hidden ? 'Show the charts on every page' : 'Hide the charts on every page'} aria-pressed={hidden}>
      <BarChart3 className="size-4" /><span className="hidden 2xl:inline">{hidden ? 'Show charts' : 'Hide charts'}</span>
    </button>
  )
}

export function Layout({ children, onExport, exporting }: { children: ReactNode; onExport: () => void; exporting: boolean }) {
  const { loading, status, warnings, load } = useData()
  const [menu, setMenu] = useState(false)
  const [panel, setPanel] = useState(false)
  const loc = useLocation()
  useEffect(() => setMenu(false), [loc.pathname])
  const failed = Object.values(status).filter((s) => s.state === 'error').length
  const ok = Object.values(status).filter((s) => s.state === 'ok').length

  return (
    <div className="flex h-full flex-col">
      <header className="no-print sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 bg-navy-900 px-4 text-white shadow-[0_1px_0_rgba(255,255,255,0.06)] md:px-6">
        <button className="rounded-md p-1.5 text-slate-200 hover:bg-white/10 lg:hidden" onClick={() => setMenu((m) => !m)} aria-label="Menu">
          {menu ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <NavLink to={LOCKED ? ACTION_PATHS[0] : '/'} className="mr-3 flex shrink-0 items-center gap-2.5">
          <span className="rounded-md bg-white px-1.5 py-1"><img src="./gwt-logo.png" alt="GWT" className="h-5 w-auto" /></span>
          <span className="hidden leading-tight xl:block">
            <span className="block text-[13px] font-semibold">After Sales</span>
            <span className="block text-[10.5px] text-slate-400">Progress Review</span>
          </span>
        </NavLink>
        <TopNav />
        <div className="ml-auto flex items-center gap-1">
          <div className="relative">
            <button onClick={() => setPanel((p) => !p)} className={clsx(barBtn, failed && 'bg-red-500/20 text-red-100')} title="Data connection">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
              <span className="hidden sm:inline">{loading ? 'Loading…' : failed ? `${failed} failed` : `${ok}/4 live`}</span>
            </button>
            {panel && <DataPanel onClose={() => setPanel(false)} />}
          </div>
          <ChartsSwitch />
          <button className={barBtn} onClick={() => load()} disabled={loading} title="Reload data from the sheets"><RefreshCw className="size-4" /><span className="hidden 2xl:inline">Refresh</span></button>
          {!LOCKED && <button className={barBtn} onClick={() => window.print()} title="Print or save this page as PDF"><Printer className="size-4" /><span className="hidden 2xl:inline">Print</span></button>}
          {/* In the Action Centre view the deck holds only the Action Centre pages */}
          <button onClick={onExport} disabled={exporting || loading} title={LOCKED ? 'Download the Action Centre pages as PowerPoint' : 'Download every page as PowerPoint'} className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[13px] font-semibold text-navy-900 hover:bg-slate-100 disabled:opacity-60">
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            <span className="hidden sm:inline">{exporting ? 'Exporting…' : 'Export PPT'}</span>
          </button>
        </div>
      </header>
      {menu && <MobileMenu onClose={() => setMenu(false)} />}

      {warnings.length > 0 && (
        <div className="no-print flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 md:px-6">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-0.5">{warnings.map((w, i) => <div key={i}>{w.message}</div>)}</div>
        </div>
      )}

      <main className="print-full scroll-thin flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}
