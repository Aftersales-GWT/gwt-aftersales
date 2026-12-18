import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { exportPpt } from './export/ppt'
import { ACTION_PATHS, LOCKED } from './nav'
import { CashInflow, InvoiceTracking, PaymentTracking, Renewals } from './pages/Action'
import { ArRecovery, InvoicePlan, LatePayers, PaymentTarget, RcOverview } from './pages/Finance'
import { OrderStatus, SiteReport } from './pages/Operations'
import { Cover, Dashboard, Guidelines } from './pages/Overview'
import { OrderPipeline, SalesHistory, SalesOverview } from './pages/Sales'
import { FieldTracker } from './pages/Tracker'
import { useData } from './store/data'

const ROUTES: [string, () => React.ReactElement][] = [
  ['/', Dashboard],
  ['/cover', Cover],
  ['/guidelines', Guidelines],
  ['/tracker', FieldTracker],
  ['/sales', SalesOverview],
  ['/sales/history', SalesHistory],
  ['/sales/pipeline', OrderPipeline],
  ['/renewals', Renewals],
  ['/ops/orders', OrderStatus],
  ['/ops/site', SiteReport],
  ['/finance/invoices', InvoiceTracking],
  ['/finance/payments', PaymentTracking],
  ['/finance/cash', CashInflow],
  ['/finance/rc', RcOverview],
  ['/finance/ar', ArRecovery],
  ['/finance/late', LatePayers],
  ['/finance/inv-plan', InvoicePlan],
  ['/finance/pay-target', PaymentTarget],
]

function FirstLoad() {
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-ink-3">
      <Loader2 className="size-6 animate-spin text-brand" />
      <div className="text-sm">Loading live data from Google Sheets…</div>
    </div>
  )
}

export default function App() {
  const { load, lastLoaded } = useData()
  const [exporting, setExporting] = useState(false)
  useEffect(() => { load() }, [load])

  const onExport = async () => {
    setExporting(true)
    try { await exportPpt() } catch (e) { alert(`Export failed: ${(e as Error).message}`) } finally { setExporting(false) }
  }

  const routes = LOCKED ? ROUTES.filter(([p]) => ACTION_PATHS.includes(p)) : ROUTES
  const home = LOCKED ? ACTION_PATHS[0] : '/'

  return (
    <HashRouter>
      <Layout onExport={onExport} exporting={exporting}>
        {lastLoaded === null ? <FirstLoad /> : (
          <Routes>
            {routes.map(([path, C]) => <Route key={path} path={path} element={<C />} />)}
            <Route path="*" element={<Navigate to={home} replace />} />
          </Routes>
        )}
      </Layout>
    </HashRouter>
  )
}
