import {
  BarChart3, BookOpenCheck, CalendarClock, ClipboardList, Coins, FileSpreadsheet, FileText, Gauge, GitBranch,
  HandCoins, History, Landmark, MapPinned, PresentationIcon, RefreshCcw, Target, TimerReset, Wallet, type LucideIcon,
} from 'lucide-react'

export interface NavItem { path: string; label: string; icon: LucideIcon; desc: string }
export interface NavGroup { label: string; items: NavItem[]; more?: NavItem[] }

export const NAV: NavGroup[] = [
  {
    label: 'Dashboard',
    items: [
      { path: '/', label: 'Dashboard', icon: Gauge, desc: 'Key numbers across invoicing, collections and orders' },
      { path: '/cover', label: 'Cover', icon: PresentationIcon, desc: 'Review meeting cover page' },
      { path: '/guidelines', label: 'Guidelines', icon: BookOpenCheck, desc: "Review meeting do's & don'ts" },
    ],
  },
  {
    label: 'Field',
    items: [{ path: '/tracker', label: 'Field Tracker', icon: MapPinned, desc: 'Site visit → report → proposal → order' }],
  },
  {
    label: 'Sales',
    items: [
      { path: '/sales', label: 'Sales Overview', icon: BarChart3, desc: 'Orders received, invoiced and planned by group' },
      { path: '/sales/history', label: 'Sales History', icon: History, desc: 'Last three sales years by group and client' },
      { path: '/sales/pipeline', label: 'Order Pipeline', icon: GitBranch, desc: 'Proposals through to won / lost' },
      { path: '/renewals', label: 'Contract Renewals', icon: RefreshCcw, desc: 'AMC and O&M contracts by end date' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { path: '/ops/orders', label: 'Order Status', icon: ClipboardList, desc: 'Active and closed orders, progress and delays' },
      { path: '/ops/site', label: 'Site Report', icon: FileText, desc: 'Low lights and high lights from site' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { path: '/finance/invoices', label: 'Invoice Tracking', icon: FileSpreadsheet, desc: 'Planned invoices still to raise' },
      { path: '/finance/payments', label: 'Payment Tracking', icon: HandCoins, desc: 'Invoiced amounts still to collect' },
      { path: '/finance/cash', label: 'Cash Inflow', icon: Coins, desc: 'Expected collections by week and month' },
    ],
    more: [
      { path: '/finance/rc', label: 'R&C Overview', icon: Landmark, desc: 'Invoices raised and payments collected by group' },
      { path: '/finance/ar', label: 'AR & Recovery', icon: Wallet, desc: 'Outstanding receivables and aging' },
      { path: '/finance/late', label: 'Late Payers', icon: TimerReset, desc: 'Clients who pay after the due date' },
      { path: '/finance/inv-plan', label: 'Invoice Plan vs Actual', icon: CalendarClock, desc: 'Planned invoicing against invoices raised' },
      { path: '/finance/pay-target', label: 'Payment Target vs Actual', icon: Target, desc: 'Amounts due against amounts collected' },
    ],
  },
]

/** The restricted ?view=action link shows only the Action Centre pages. */
export const ACTION_PATHS = ['/finance/invoices', '/finance/payments', '/finance/cash', '/renewals']
export const LOCKED = new URLSearchParams(window.location.search).get('view') === 'action'

export const ALL_ITEMS = NAV.flatMap((g) => [...g.items, ...(g.more ?? [])])
export const findItem = (path: string) => ALL_ITEMS.find((i) => i.path === path)
