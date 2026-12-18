import clsx from 'clsx'
import { AlertTriangle, ChevronDown, Database, Download, Loader2, Menu, Printer, RefreshCw, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { SOURCES } from '../lib/sources'
import type { SourceKey } from '../lib/types'
import { ACTION_PATHS, LOCKED, NAV, findItem, type NavItem } from '../nav'
import { useData } from '../store/data'
import { Badge, Button } from './ui'

function Item({ item, onNav }: { item: NavItem; onNav: () => void }) {
  const I = item.icon
  return (
    <NavLink
      to={item.path}
      end
      onClick={onNav}
      className={({ isActive }) =>
        clsx(
          'group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors',
          isActive ? 'bg-white/12 text-white shadow-[inset_2px_0_0_#38bdf8]' : 'text-slate-300 hover:bg-white/6 hover:text-white',
        )
      }
    >
      <I className="size-4 shrink-0 opacity-80" strokeWidth={2} />
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

function Sidebar({ onNav }: { onNav: () => void }) {
  const loc = useLocation()
  const groups = LOCKED
    ? [{ label: 'Action Centre', items: NAV.flatMap((g) => [...g.items, ...(g.more ?? [])]).filter((i) => ACTION_PATHS.includes(i.path)) }]
    : NAV
  const moreActive = NAV.some((g) => g.more?.some((m) => m.path === loc.pathname))
  const [moreOpen, setMoreOpen] = useState(moreActive)
  useEffect(() => { if (moreActive) setMoreOpen(true) }, [moreActive])

  return (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      <div className="flex items-center gap-3 px-4 pt-4 pb-5">
        <div className="rounded-lg bg-white px-2 py-1.5"><img src="./gwt-logo.png" alt="GWT" className="h-6 w-auto" /></div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold">After Sales</div>
          <div className="text-[11px] text-slate-400">Progress Review</div>
        </div>
      </div>
      <nav className="scroll-thin flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g.label}>
            <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">{g.label}</div>
            <div className="space-y-0.5">
              {g.items.map((i) => <Item key={i.path} item={i} onNav={onNav} />)}
              {'more' in g && g.more && (
                <>
                  <button onClick={() => setMoreOpen((o) => !o)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium text-slate-400 hover:bg-white/6 hover:text-white">
                    <ChevronDown className={clsx('size-4 transition-transform', !moreOpen && '-rotate-90')} />
                    More finance
                  </button>
                  {moreOpen && <div className="ml-3 space-y-0.5 border-l border-white/10 pl-2">{g.more.map((i) => <Item key={i.path} item={i} onNav={onNav} />)}</div>}
                </>
              )}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-[11px] text-slate-500">Gulf Water Treatment Co. · <span className="italic">Engineering Every Drop</span></div>
    </div>
  )
}

function DataPanel({ onClose }: { onClose: () => void }) {
  const { status, load, loading, lastLoaded, warnings } = useData()
  return (
    <div className="absolute top-11 right-0 z-50 w-[420px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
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
              {s.state === 'ok' ? <Badge tone="good">Live</Badge> : s.state === 'error' ? <Badge tone="critical">Failed</Badge> : s.state === 'loading' ? <Badge tone="neutral">Loading</Badge> : <Badge tone="neutral">Idle</Badge>}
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

export function Layout({ children, onExport, exporting }: { children: ReactNode; onExport: () => void; exporting: boolean }) {
  const loc = useLocation()
  const item = findItem(loc.pathname)
  const { loading, status, warnings, load } = useData()
  const [drawer, setDrawer] = useState(false)
  const [panel, setPanel] = useState(false)
  const failed = Object.values(status).filter((s) => s.state === 'error').length
  const ok = Object.values(status).filter((s) => s.state === 'ok').length

  return (
    <div className="flex h-full">
      <aside className="no-print hidden w-60 shrink-0 lg:block"><Sidebar onNav={() => {}} /></aside>
      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-64"><Sidebar onNav={() => setDrawer(false)} /></div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-6">
          <button className="rounded-md p-1.5 text-ink-2 hover:bg-slate-100 lg:hidden" onClick={() => setDrawer(true)}><Menu className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] text-ink-3">{LOCKED ? 'Action Centre' : NAV.find((g) => [...g.items, ...(g.more ?? [])].some((i) => i.path === loc.pathname))?.label}</div>
            <div className="-mt-0.5 truncate text-[15px] font-semibold">{item?.label ?? 'Not found'}</div>
          </div>
          <div className="relative">
            <button
              onClick={() => setPanel((p) => !p)}
              className={clsx('inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-[12.5px] font-medium', failed ? 'border-red-200 bg-red-50 text-red-800' : 'border-slate-300 bg-white text-ink-2 hover:bg-slate-50')}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
              <span className="hidden sm:inline">{loading ? 'Loading data…' : failed ? `${failed} source${failed > 1 ? 's' : ''} failed` : `${ok}/4 sheets live`}</span>
            </button>
            {panel && <DataPanel onClose={() => setPanel(false)} />}
          </div>
          <Button icon={RefreshCw} onClick={() => load()} disabled={loading} title="Reload data from the sheets"><span className="hidden md:inline">Refresh</span></Button>
          {!LOCKED && (
            <>
              <Button icon={Printer} onClick={() => window.print()} title="Print or save this page as PDF"><span className="hidden md:inline">Print</span></Button>
              <Button variant="primary" icon={exporting ? Loader2 : Download} onClick={onExport} disabled={exporting || loading}><span className="hidden sm:inline">{exporting ? 'Exporting…' : 'Export PPT'}</span></Button>
            </>
          )}
        </header>

        {warnings.length > 0 && (
          <div className="no-print flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 md:px-6">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-0.5">{warnings.map((w, i) => <div key={i}>{w.message}</div>)}</div>
          </div>
        )}

        <main className="print-full scroll-thin flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
