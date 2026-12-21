import type PptxGenJS from 'pptxgenjs'
import { cashFocus, cashInflow, contractValue, groupTree, invTrackDate, invoiceFlow, invoiceTracking, paymentFlow, paymentTracking, renewals } from '../calc/action'
import { arRecovery, invoicePlan, latePayers, paymentTarget, pvaByTag, rcOverview } from '../calc/finance'
import { dashSections } from '../calc/dashboard'
import { TRACKER_PERIODS, TRACKER_STAGES, fieldTracker, siteReport } from '../calc/misc'
import { delayDays, orderStatus } from '../calc/orders'
import { PIPELINE_STAGES, normStage, orderPipeline, salesHistory, salesOverview } from '../calc/sales'
import { GROUP_COLORS, MONTHS } from '../lib/constants'
import { daysUntil } from '../lib/dates'
import { aed, date, money, pct } from '../lib/format'
import {
  INV_COL_VALS, PAY_COL_VALS, arClientVal, cashVal, dashOrderVal, highLightVal, historyVal, jobVal, lateVal, leadVal, lowLightVal,
  orderClientVal, orderVal, pvaVal, rcVal, renewalVal, salesGroupVal, sortRows, treeNodeVal,
} from '../lib/sortVals'
import type { Invoice } from '../lib/types'
import { LOCKED } from '../nav'
import { GUIDELINES } from '../pages/Overview'
import { ORDER_FLOW } from '../pages/Operations'
import { useData } from '../store/data'
import { useFilterStore, type TrackFilter } from '../store/filters'
import { useSortStore, type SortState } from '../store/sorts'

const NAVY = '0B2545'
const BRAND = '008DC4'
const INK = '191919'
const INK3 = '666666'
const LINE = 'E7E7E7'
const PLAN = '257DE0'
const ACTUAL = 'F47230'
const FONT = 'Calibri'

type Slide = PptxGenJS.Slide
type Cell = PptxGenJS.TableCell

const hdr = (t: string, align: 'left' | 'right' = 'left'): Cell => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: NAVY }, align, fontSize: 9 } })
const c = (t: string | number, o: Partial<PptxGenJS.TableCellProps> = {}): Cell => ({ text: String(t), options: { fontSize: 9, color: INK, ...o } })
const r = (t: string | number, o: Partial<PptxGenJS.TableCellProps> = {}) => c(t, { align: 'right', ...o })
const TOT_FILL = 'E6F4FA'
const tot = (t: string | number, align: 'left' | 'right' = 'right'): Cell => ({ text: String(t), options: { bold: true, fontSize: 9, fill: { color: TOT_FILL }, align } })

/* ── Subtitle text: every filter that is set, the way the page shows it ── */
const yr = (y: string) => (y === 'all' ? 'All years' : y)
const grp = (g: string) => (g === 'all' ? 'All groups' : g)
const join = (...parts: (string | false | null | undefined | 0)[]) => parts.filter(Boolean).join(' · ')
const monthTxt = (m: string, till: boolean) => (m === 'all' ? '' : `${till ? 'up to ' : ''}${MONTHS[+m - 1]}`)
const RANGE_TXT: Record<string, string> = { overdue: 'overdue', '30': 'next 30 days', '90': 'next 90 days', '180': 'next 6 months', '365': 'next 12 months' }
const TIMING_TXT: Record<string, string> = { ontime: 'on time', delayed: 'delayed', overdue: 'overdue', upcoming: 'upcoming' }
/** "sorted by <heading> ↑/↓" for the column clicked on the page */
const sortTxt = (s: SortState, heads: Record<string, string>) => (s && heads[s.key] ? `sorted by ${heads[s.key]} ${s.dir === 'asc' ? '↑' : '↓'}` : '')
const trackTxt = (f: TrackFilter, status: [string, string], rangeLabel: string) => join(
  f.status === 'open' ? status[0] : f.status === 'closed' ? status[1] : 'All',
  f.range !== 'all' ? `${rangeLabel} ${RANGE_TXT[f.range] ?? f.range}` : join(f.year !== 'all' && f.year, monthTxt(f.month, f.till)),
  f.grp !== 'all' && f.grp,
  f.client && `client ${f.client}`,
  f.targeted && 'targeted only',
  f.timing !== 'all' && TIMING_TXT[f.timing],
)

async function loadLogo(): Promise<string | null> {
  try {
    const res = await fetch('./gwt-logo.png')
    const b = await res.blob()
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result as string); fr.readAsDataURL(b) })
  } catch { return null }
}

/**
 * One slide (or more, when a table runs over) per page, in the order of the top menu.
 * Each slide uses that page's current filters — including the ones set by clicking cards, chart bars and rows —
 * and the column sort clicked on the page. In the Action Centre view (?view=action) only those pages are exported.
 */
export async function exportPpt() {
  const { default: Pptx } = await import('pptxgenjs')
  const pptx = new Pptx()
  pptx.layout = 'LAYOUT_WIDE' // 13.33 × 7.5 in
  pptx.title = 'GWT After Sales Review'
  const logo = await loadLogo()
  const data = useData.getState()
  const F = useFilterStore.getState().f
  const S = useSortStore.getState().sorts
  const sortOf = (id: string): SortState => S[id] ?? null
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  pptx.defineSlideMaster({
    title: 'BODY',
    background: { color: 'FFFFFF' },
    objects: [
      { rect: { x: 0, y: 0, w: 13.33, h: 0.08, fill: { color: BRAND } } },
      { line: { x: 0.5, y: 7.0, w: 12.33, h: 0, line: { color: LINE, width: 1 } } },
      { text: { text: 'Gulf Water Treatment Co. Ltd · After Sales Progress Review', options: { x: 0.5, y: 7.05, w: 8, h: 0.3, fontSize: 8, color: INK3, fontFace: FONT } } },
      ...(logo ? [{ image: { data: logo, x: 11.9, y: 0.25, w: 0.95, h: 0.36 } }] : []),
    ],
    slideNumber: { x: 12.4, y: 7.05, w: 0.5, h: 0.3, fontSize: 8, color: INK3 },
  })

  let cur = { title: '', sub: '' }
  const body = (title: string, sub: string, cont = false): Slide => {
    if (!cont) cur = { title, sub }
    const s = pptx.addSlide({ masterName: 'BODY' })
    s.addText(title, { x: 0.5, y: 0.25, w: 11, h: 0.5, fontSize: 22, bold: true, color: NAVY, fontFace: FONT })
    s.addText(sub, { x: 0.5, y: 0.72, w: 11.2, h: 0.3, fontSize: 11, color: INK3, fontFace: FONT })
    return s
  }
  const kpis = (s: Slide, items: [string, string][], y = 1.2) => {
    const w = (12.33 - (items.length - 1) * 0.15) / items.length
    items.forEach(([label, value], i) => {
      const x = 0.5 + i * (w + 0.15)
      // Long values ("AED 14.39M · 89%") shrink to stay on one line
      const size = Math.max(11, Math.min(18, Math.floor(((w - 0.3) * 72) / (value.length * 0.56))))
      s.addShape(pptx.ShapeType.roundRect, { x, y, w, h: 0.85, fill: { color: 'E6F2FA' }, line: { color: 'BFDDEE', width: 0.75 }, rectRadius: 0.06 })
      s.addText(label.toUpperCase(), { x: x + 0.12, y: y + 0.06, w: w - 0.24, h: 0.25, fontSize: 8, bold: true, color: INK3, fontFace: FONT })
      s.addText(value, { x: x + 0.12, y: y + 0.32, w: w - 0.24, h: 0.45, fontSize: size, bold: true, color: INK, fontFace: FONT })
    })
  }
  /**
   * Table paginated by hand, header repeated, '(cont.)' slides titled. Each row's height is estimated from how many
   * lines its longest cell wraps to, so a slide never runs into the footer; maxFirst / maxNext cap the rows per slide.
   */
  const table = (s: Slide, rows: Cell[][], y: number, colW?: number[], maxFirst?: number, maxNext?: number) => {
    const [head, ...body0] = rows
    // A totals row sits straight under the headings, as on the pages
    const last = body0[body0.length - 1]
    const isTot = (last?.[0]?.options as { fill?: { color?: string } } | undefined)?.fill?.color === TOT_FILL
    const rest = isTot ? [last, ...body0.slice(0, -1)] : body0
    const widths = colW ?? Array(head.length).fill(12.33 / head.length)
    const rowH = (row: Cell[]) => {
      let col = 0, lines = 1
      for (const cell of row) {
        const span = (cell.options as { colspan?: number } | undefined)?.colspan ?? 1
        const w = widths.slice(col, col + span).reduce((a, b) => a + b, 0) - 0.1
        const text = String(cell.text ?? '')
        const l = text.split('\n').reduce((n, part) => n + Math.max(1, Math.ceil((part.length * 0.058) / Math.max(0.3, w))), 0)
        lines = Math.max(lines, l)
        col += span
      }
      return Math.max(0.26, lines * 0.14 + 0.1)
    }
    const BOTTOM = 6.85
    let slide = s, top = y, i = 0, first = true
    while (i < rest.length || first) {
      const max = first ? maxFirst : maxNext
      let h = rowH(head), n = 0
      while (i + n < rest.length && (max === undefined || n < max)) {
        const rh = rowH(rest[i + n])
        if (n > 0 && top + h + rh > BOTTOM) break
        h += rh; n++
      }
      slide.addTable([head, ...rest.slice(i, i + n)], { x: 0.5, y: top, w: 12.33, colW, fontFace: FONT, border: { type: 'solid', color: LINE, pt: 0.5 }, rowH: 0.26, margin: 0.04 })
      i += n; first = false
      if (i >= rest.length) break
      slide = body(`${cur.title} (cont.)`, cur.sub, true)
      top = 1.15
    }
  }
  const empty = (cols: number, text = 'Nothing matches these filters'): Cell[] => [c(text, { colspan: cols, color: INK3, italic: true })]
  const barChart = (s: Slide, labels: string[], series: { name: string; values: number[]; color: string }[], o: { x: number; y: number; w: number; h: number; stacked?: boolean; title?: string }) => {
    s.addChart(pptx.ChartType.bar, series.map((x) => ({ name: x.name, labels, values: x.values })), {
      x: o.x, y: o.y, w: o.w, h: o.h, barDir: 'col', barGrouping: o.stacked ? 'stacked' : 'clustered', chartColors: series.map((x) => x.color),
      showLegend: series.length > 1, legendPos: 'b', legendFontSize: 9, catAxisLabelFontSize: 9, valAxisLabelFontSize: 9, valAxisLabelFormatCode: '#,##0,"K"',
      valGridLine: { color: LINE, size: 0.5 }, catGridLine: { style: 'none' }, barGapWidthPct: 60,
      showTitle: !!o.title, title: o.title, titleFontSize: 11, titleColor: INK,
    })
  }
  const d8 = (x: string | null) => date(x)
  const siteDate = (x: string) => (/^\d{4}/.test(x) ? date(x) : x || '–')

  /* ── Cover ─────────────────────────────────────────────────────────── */
  {
    const s = pptx.addSlide()
    s.background = { color: 'FFFFFF' }
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.12, fill: { color: NAVY } })
    if (logo) s.addImage({ data: logo, x: 0.9, y: 0.9, w: 2.6, h: 0.98 })
    s.addText(LOCKED ? 'ACTION CENTRE' : 'AFTER SALES PROGRESS REVIEW', { x: 0.9, y: 2.6, w: 10, h: 0.4, fontSize: 16, bold: true, color: BRAND, charSpacing: 4, fontFace: FONT })
    s.addText('Gulf Water Treatment Co. Ltd', { x: 0.9, y: 3.05, w: 11, h: 0.8, fontSize: 38, bold: true, color: NAVY, fontFace: FONT })
    s.addShape(pptx.ShapeType.rect, { x: 0.9, y: 4.0, w: 1.0, h: 0.06, fill: { color: BRAND } })
    const reviewDate = localStorage.getItem('gwt_review_date')
    s.addText([
      { text: 'Date: ', options: { color: INK3 } }, { text: reviewDate ? date(reviewDate) : today, options: { bold: true, breakLine: true } },
      { text: 'Review meeting ref: ', options: { color: INK3 } }, { text: localStorage.getItem('gwt_review_ref') || '19', options: { bold: true, breakLine: true } },
      { text: 'Presented by: ', options: { color: INK3 } }, { text: 'Aftersales Team', options: { bold: true } },
    ], { x: 0.9, y: 4.4, w: 8, h: 1.3, fontSize: 14, color: INK, fontFace: FONT, paraSpaceAfter: 6 })
    s.addText('Engineering Every Drop', { x: 9, y: 6.8, w: 3.8, h: 0.4, fontSize: 12, italic: true, bold: true, color: BRAND, align: 'right', fontFace: FONT })
  }

  if (!LOCKED) {
    /* ── Guidelines ──────────────────────────────────────────────────── */
    {
      const s = body("Progress Review Meeting — Do's & Don'ts", 'All participants must follow these guidelines')
      table(s, GUIDELINES.map((g, i) => [c(String(i + 1).padStart(2, '0'), { bold: true, color: 'FFFFFF', fill: { color: NAVY }, align: 'center' }), c(g.text, { fontSize: 11 })]), 1.2, [0.6, 11.73])
    }

    /* ── Dashboard ───────────────────────────────────────────────────── */
    {
      const f = F.dashboard
      const { d, sales, ops, inv, pay, topGroup, salesByGroup, pendingByGroup } = dashSections(data.invoices, data.orders, f)
      const filt = join(yr(f.year), monthTxt(f.month, false), grp(f.group))
      const n = (x: number, w: string) => `${x} ${w}${x === 1 ? '' : 's'}`

      // Summary slide: one band per section — title, summary line, its cards
      const s = body('Dashboard', join('Summary by area', filt))
      const band = (y: number, title: string, summary: string, items: [string, string][]) => {
        s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y, w: 12.33, h: 1.32, fill: { color: 'F4F7FB' }, line: { color: 'D6E1EE', width: 0.75 }, rectRadius: 0.08 })
        s.addShape(pptx.ShapeType.roundRect, { x: 0.62, y: y + 0.08, w: 1.35, h: 0.3, fill: { color: NAVY }, rectRadius: 0.05 })
        s.addText(title.toUpperCase(), { x: 0.62, y: y + 0.08, w: 1.35, h: 0.3, fontSize: 9, bold: true, color: 'FFFFFF', align: 'center', fontFace: FONT, charSpacing: 1 })
        s.addText(summary, { x: 2.1, y: y + 0.08, w: 10.6, h: 0.3, fontSize: 10.5, color: INK, fontFace: FONT })
        const w = (12.09 - (items.length - 1) * 0.12) / items.length
        items.forEach(([label, value], i) => {
          const x = 0.62 + i * (w + 0.12)
          const size = Math.max(10, Math.min(16, Math.floor(((w - 0.24) * 72) / (value.length * 0.56))))
          s.addShape(pptx.ShapeType.roundRect, { x, y: y + 0.46, w, h: 0.76, fill: { color: 'E6F2FA' }, line: { color: 'BFDDEE', width: 0.75 }, rectRadius: 0.06 })
          s.addText(label.toUpperCase(), { x: x + 0.1, y: y + 0.5, w: w - 0.2, h: 0.24, fontSize: 7.5, bold: true, color: INK3, fontFace: FONT })
          s.addText(value, { x: x + 0.1, y: y + 0.74, w: w - 0.2, h: 0.4, fontSize: size, bold: true, color: INK, fontFace: FONT })
        })
      }
      band(1.15, 'Sales', `${n(sales.total.received, 'order')} received worth ${aed(sales.total.orderVal)}${topGroup ? ` · ${topGroup.group} is ${pct(topGroup.orderVal, sales.total.orderVal)} of the value` : ''}`, [
        ['Orders received', String(sales.total.received)], ['Order value (incl. tax)', aed(sales.total.orderVal)],
        ['Average order', sales.total.received ? aed(sales.total.orderVal / sales.total.received) : '–'], ['Top group', topGroup ? `${topGroup.group} · ${aed(topGroup.orderVal)}` : '–'],
      ])
      band(2.57, 'Operations', `${ops.stages.active.count} active orders worth ${aed(ops.stages.active.value)} · ${ops.kpi.avgPct}% average completion${d.kpi.delayed ? ` · ${d.kpi.delayed} delayed` : ''}`, [
        ['Orders booked', `${ops.stages.all.count} · ${aed(ops.stages.all.value)}`],
        ...ORDER_FLOW.map((x) => [x.label, `${ops.stages[x.key].count} · ${aed(ops.stages[x.key].value)}`] as [string, string]),
      ])
      band(3.99, 'Invoices', `${aed(inv.invoiced.value)} invoiced of ${aed(inv.planned.value)} planned (${pct(inv.invoiced.value, inv.planned.value)})${inv.pendingLate ? ` · ${n(inv.pendingLate, 'item')} past plan date` : ''}`, [
        ['Planned', aed(inv.planned.value)], ['Invoiced', `${aed(inv.invoiced.value)} · ${pct(inv.invoiced.value, inv.planned.value)}`],
        ['Pending', aed(inv.pending.value)], ['Invoiced on time', inv.onTimePct === null ? '–' : `${inv.onTimePct}%`],
        ['Invoice achievement', d.kpi.invAch === null ? '–' : `${d.kpi.invAch}%`],
      ])
      band(5.41, 'Payments', `${aed(pay.collected.value)} collected (${pct(pay.collected.value, pay.invoiced.value)} of invoiced) · ${aed(pay.balance.value)} to collect${pay.overdue.value ? ` · ${aed(pay.overdue.value)} overdue` : ''}`, [
        ['Invoiced', aed(pay.invoiced.value)], ['Collected', `${aed(pay.collected.value)} · ${pct(pay.collected.value, pay.invoiced.value)}`],
        ['Balance to collect', aed(pay.balance.value)], ['Overdue', aed(pay.overdue.value)], ['Paid on time', pay.onTimePct === null ? '–' : `${pay.onTimePct}%`],
      ])

      // One slide per section with what the section shows when opened
      function tblOpt(left: number, width: number, colW: number[]): PptxGenJS.TableProps {
        return { x: left, y: 4.75, w: width, colW, fontFace: FONT, border: { type: 'solid', color: LINE, pt: 0.5 }, rowH: 0.26, margin: 0.04 }
      }
      {
        const x = body('Dashboard — Sales', filt)
        const keys = sales.momRows.map((r) => r.key)
        const labels = keys.map((k) => `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}`)
        if (keys.length) barChart(x, labels, sales.groups.map((g) => ({ name: g, values: sales.momRows.map((r) => Number((r as Record<string, unknown>)[g] ?? 0)), color: GROUP_COLORS[g].slice(1) })), { x: 0.5, y: 1.15, w: 12.33, h: 3.4, stacked: true, title: 'Order value by month (by order Start Date)' })
        x.addTable([[hdr('Group'), hdr('Orders', 'right'), hdr('Order value', 'right'), hdr('Share', 'right')],
          ...(salesByGroup.length ? salesByGroup.map((g) => [c(g.group, { bold: true }), r(g.received), r(money(g.orderVal)), r(pct(g.orderVal, sales.total.orderVal))]) : [empty(4, 'No orders')])], tblOpt(0.5, 8, [3, 1.4, 2.4, 1.2]))
      }
      {
      const so = sortOf('dashOrders')
      const rows = sortRows(d.orderRows, so, dashOrderVal).slice(0, 25)
      const o = body('Dashboard — Operations: orders by delay', join(so ? sortTxt(so, { client: 'client', proj: 'project', group: 'group', status: 'status', end: 'end date', delay: 'delay', value: 'value' }) : 'Most delayed first', d.orderRows.length > 25 && `top 25 of ${d.orderRows.length}`))
      table(o, [
        [hdr('Client'), hdr('Project'), hdr('Group'), hdr('Status'), hdr('End date'), hdr('Delay', 'right'), hdr('Value', 'right')],
        ...(rows.length ? rows.map((x) => { const dd = delayDays(x); return [c(x.client || '—'), c(x.proj || '—'), c(x.group), c(x.status || '—'), c(d8(x.endDate)), r(dd && dd > 0 ? `${dd}d late` : '–'), r(money(x.orderValTax))] }) : [empty(7, 'No orders for this selection')]),
      ], 1.2, [3.6, 2, 1.2, 1.4, 1.4, 1.1, 1.63])
      }
      {
        const x = body('Dashboard — Invoices', filt)
        barChart(x, MONTHS, [{ name: 'Planned', values: d.monthly.map((m) => m.invPlan), color: PLAN }, { name: 'Invoiced', values: d.monthly.map((m) => m.invAct), color: ACTUAL }], { x: 0.5, y: 1.15, w: 12.33, h: 3.4, title: `Invoicing: plan vs actual · ${d.year}` })
        x.addTable([[hdr('Still to invoice by group'), hdr('Plan not yet invoiced', 'right')],
          ...(pendingByGroup.length ? pendingByGroup.map((g) => [c(g.group), r(money(g.amt))]) : [empty(2, 'Nothing left to invoice')])], tblOpt(0.5, 6.05, [3, 3.05]))
      }
      {
        const x = body('Dashboard — Payments', filt)
        barChart(x, MONTHS, [{ name: 'Target', values: d.monthly.map((m) => m.payTgt), color: PLAN }, { name: 'Collected', values: d.monthly.map((m) => m.payAct), color: ACTUAL }], { x: 0.5, y: 1.15, w: 12.33, h: 3.4, title: `Collections: target vs actual · ${d.year}` })
        x.addTable([[hdr('AR aging'), hdr('Amount', 'right'), hdr('%', 'right')], ...d.aging.map((a) => [c(a.label), r(money(a.amt)), r(`${a.pct}%`)])], tblOpt(0.5, 4, [1.9, 1.5, 0.6]))
        x.addTable([[hdr('Top late payers'), hdr('Overdue', 'right'), hdr('Worst', 'right')], ...(d.topLate.length ? d.topLate.slice(0, 5).map((t) => [c(t.name), r(money(t.amt)), r(`${t.maxDays}d`)]) : [empty(3, 'No overdue invoices')])], tblOpt(4.67, 4.3, [2.4, 1.3, 0.6]))
        x.addTable([[hdr('AR by group'), hdr('Open', 'right')], ...(d.arByGroup.length ? d.arByGroup.map((g) => [c(g.group), r(money(g.amt))]) : [empty(2, 'No open receivables')])], tblOpt(9.1, 3.73, [1.9, 1.83]))
      }

    }

    /* ── Field Tracker ───────────────────────────────────────────────── */
    {
      const f = F.tracker
      const d = fieldTracker(data.leads, f)
      const k = d.kpi
      const so = sortOf('tracker')
      const DATE_TXT: Record<string, string> = { svPlanned: 'visit planned in period', svCompleted: 'visit done in period', reportDate: 'report out in period', proposalDate: 'proposal sent in period' }
      const s = body('Field Tracker', join(
        TRACKER_PERIODS.find((p) => p.k === f.period)?.l, monthTxt(f.month, false),
        f.stages.length && `stage: ${f.stages.map((x) => TRACKER_STAGES.find((t) => t.key === x)?.label ?? x).join(', ')}`,
        f.dateField && DATE_TXT[f.dateField], f.client && `client ${f.client}`,
        sortTxt(so, { client: 'client', job: 'job #', scope: 'scope', planned: 'visit planned', done: 'visit done', proposal: 'proposal', amount: 'amount', remarks: 'remarks' }),
      ))
      kpis(s, [['Visits planned', String(k.svPlanned)], ['Visits done', String(k.svCompleted)], ['Reports out', String(k.reportOut)], ['Proposals sent', String(k.proposals)]])
      kpis(s, [['Won', `${k.won} · ${aed(k.wonVal)}`], ['Lost', String(k.lost)], ['In pipeline', `${k.active} · ${aed(k.pipeline)}`], ['Win rate', k.won + k.lost ? `${k.winRate}%` : '–']], 2.15)
      const groups = [...d.stages.map((x) => ({ label: x.label, rows: x.rows })), { label: 'Other status', rows: d.other }].filter((x) => x.rows.length)
      table(s, [
        [hdr('Stage'), hdr('Client'), hdr('Job #'), hdr('Scope'), hdr('Visit planned'), hdr('Visit done'), hdr('Proposal'), hdr('Amount', 'right')],
        ...(groups.length ? groups.flatMap((g) => sortRows(g.rows, so, leadVal).map((x) => [c(g.label), c(x.client || '—'), c(x.jobNum || '—'), c(x.scope || '—'), c(d8(x.svPlanned)), c(d8(x.svCompleted)), c(d8(x.proposalDate)), r(money(x.amount))])) : [empty(8, 'No leads for this period')]),
      ], 3.15, [1.4, 2.4, 1, 3.4, 1.05, 1.05, 1.05, 0.98])
    }

    /* ── Sales Overview ──────────────────────────────────────────────── */
    {
      const f = F.salesOverview
      const d = salesOverview(data.orders, data.invoices, f)
      const so = sortOf('salesOverview')
      const s = body('Sales Overview', join(yr(f.year), monthTxt(f.month, f.till), grp(f.group), sortTxt(so, { name: 'group', received: 'orders', orderVal: 'order value', invPlan: 'invoice plan', avgMonthly: 'avg / month', invRaised: 'invoices raised', pct: 'raised vs plan' })))
      kpis(s, [['Orders received', String(d.total.received)], ['Order value', aed(d.total.orderVal)], ['Invoice plan', aed(d.total.invPlan)], ['Invoices raised', aed(d.total.invRaised)]])
      table(s, [
        [hdr('Group'), hdr('Orders', 'right'), hdr('Order value', 'right'), hdr('Invoice plan', 'right'), hdr('Avg / month', 'right'), hdr('Invoices raised', 'right'), hdr('Raised vs plan', 'right')],
        ...sortRows(d.table, so, salesGroupVal).map((g) => [c(g.group, { bold: true }), r(g.received), r(money(g.orderVal)), r(money(g.invPlan)), r(money(g.avgMonthly)), r(money(g.invRaised)), r(pct(g.invRaised, g.invPlan))]),
        [tot('Total', 'left'), tot(d.total.received), tot(money(d.total.orderVal)), tot(money(d.total.invPlan)), tot(money(d.total.invPlan / 12)), tot(money(d.total.invRaised)), tot(pct(d.total.invRaised, d.total.invPlan))],
      ], 2.25, [2.6, 1.1, 1.9, 1.9, 1.5, 1.9, 1.43])
      if (d.yoyRows.length) barChart(s, d.yoyRows.map((x) => String(x.key)), d.groups.map((g) => ({ name: g, values: d.yoyRows.map((x) => Number(x[g] ?? 0)), color: GROUP_COLORS[g].slice(1) })), { x: 0.5, y: 4.5, w: 12.33, h: 2.4, stacked: true, title: 'Order value by sales year' })
    }

    /* ── Sales History ───────────────────────────────────────────────── */
    {
      const f = F.salesHistory
      const d = salesHistory(data.orders, data.invoices, f.group)
      const so = sortOf('salesHistory')
      const yh = (k: string) => { const [i, w] = k.split(':'); return `${d.years[+i]} ${w === 'count' ? 'orders' : w}` }
      const s = body('Sales History', join(`Sales years ${d.years.join(', ') || '—'}`, grp(f.group), so && sortTxt(so, { [so.key]: so.key === 'name' ? 'group' : yh(so.key) })))
      kpis(s, d.totals.map((t) => [`Sales year ${t.year}`, `${aed(t.value)} · ${t.count} orders`] as [string, string]))
      const w = (12.33 - 2.4) / Math.max(1, d.years.length * 3)
      table(s, [
        [hdr('Group'), ...d.years.flatMap((y) => [hdr(`${y} orders`, 'right'), hdr(`${y} value`, 'right'), hdr(`${y} invoiced`, 'right')])],
        ...sortRows(d.rows, so, (g, k) => historyVal(g.group, g.years, k)).map((g) => [c(g.group, { bold: true }), ...g.years.flatMap((x) => [r(x.count || '–'), r(money(x.value)), r(money(x.invoiced))])]),
        [tot('Total', 'left'), ...d.totals.flatMap((t) => [tot(t.count), tot(money(t.value)), tot(money(t.invoiced))])],
      ], 2.25, [2.4, ...d.years.flatMap(() => [w * 0.6, w * 1.2, w * 1.2])])
      barChart(s, d.years.map(String), d.rows.map((g) => ({ name: g.group, values: g.years.map((x) => x.value), color: GROUP_COLORS[g.group]?.slice(1) ?? '94A3B8' })), { x: 0.5, y: 4.5, w: 12.33, h: 2.4, stacked: true, title: 'Order value by year' })
    }

    /* ── Order Pipeline ──────────────────────────────────────────────── */
    {
      const f = F.pipeline
      const d = orderPipeline(data.leads, f.stage)
      const so = sortOf('pipeline')
      const jv = (j: (typeof d.rows)[number], k: string) => jobVal(j, k, normStage)
      const closed = d.byStage.Won.count + d.byStage.Lost.count
      const s = body('Order Pipeline', join(f.stage === 'all' ? 'All stages' : f.stage, `${d.rows.length} items · ${aed(d.total)}`, sortTxt(so, { job: 'client / job #', date: 'date', scope: 'scope', group: 'group', amount: 'amount', stage: 'stage' })))
      kpis(s, [...PIPELINE_STAGES.map((x) => [x, `${d.byStage[x].count} · ${aed(d.byStage[x].value)}`] as [string, string]), ['Win rate', closed ? `${Math.round((d.byStage.Won.count / closed) * 100)}%` : '–']])
      const clients = sortRows(d.clients, so, (cl, k) => (k === 'job' ? cl.client : k === 'amount' ? cl.total : jv(sortRows(cl.jobs, so, jv)[0], k)))
      table(s, [
        [hdr('Client'), hdr('Job #'), hdr('Date'), hdr('Scope of work'), hdr('Group'), hdr('Amount', 'right'), hdr('Stage')],
        ...(clients.length ? clients.flatMap((cl) => sortRows(cl.jobs, so, jv).map((j) => [c(cl.client || '—'), c(j.jobNum || '—'), c(d8(j.date)), c(j.scope || '—'), c(j.group || '—'), r(money(j.amount)), c(normStage(j.status))])) : [empty(7)]),
      ], 2.25, [2.6, 1.1, 1.1, 4.1, 1, 1.23, 1.2])
    }
  }

  /* ── Contract Renewals (last in the Action Centre deck, as in its menu) ── */
  const renewalsSlide = () => {
    const f = F.renewals
    const rows = renewals(data.orders, f)
    const unranged = renewals(data.orders, { ...f, range: 'all' })
    const so = sortOf('renewals')
    const val = (rs: typeof rows) => rs.reduce((a, x) => a + contractValue(x), 0)
    const s = body('Contract Renewals', join(trackTxt({ ...f, grp: f.grp === 'all' ? 'AMC + O&M' : f.grp }, ['Open', 'Closed'], 'end date'), sortTxt(so, { client: 'client', proj: 'project', group: 'group', start: 'start', end: 'end date', value: 'value', status: 'status' })))
    const exp30 = unranged.filter((x) => { const n = daysUntil(x.endDate); return n !== null && n >= 0 && n <= 30 }).length
    const expired = unranged.filter((x) => (daysUntil(x.endDate) ?? 1) < 0).length
    kpis(s, [['Contracts', String(unranged.length)], ['Contract value', aed(val(unranged))], ['Expiring in 30 days', String(exp30)], ['Already expired', String(expired)], ['Shown', `${rows.length} · ${aed(val(rows))}`]])
    const urg = (d: string | null) => { const n = daysUntil(d); return n === null ? '–' : n < 0 ? `Expired ${-n}d ago` : `${n}d left` }
    table(s, [
      [hdr('Client'), hdr('Project'), hdr('Group'), hdr('Start'), hdr('End'), hdr('Urgency'), hdr('Value', 'right'), hdr('Status')],
      ...(rows.length ? sortRows(rows, so, (x, k) => renewalVal(x, k, contractValue)).map((x) => [c(x.client || '—'), c(x.proj || '—'), c(x.group), c(d8(x.startDate)), c(d8(x.endDate)), c(urg(x.endDate)), r(money(contractValue(x))), c(x.status || '—')]) : [empty(8, 'No contracts')]),
      [tot('Total', 'left'), tot(''), tot(''), tot(''), tot(''), tot(''), tot(money(val(rows))), tot('')],
    ], 2.25, [3.3, 1.6, 0.9, 1.2, 1.2, 1.4, 1.53, 1.2])
  }
  if (!LOCKED) renewalsSlide()

  if (!LOCKED) {
    /* ── Order Status ────────────────────────────────────────────────── */
    {
      const f = F.orders
      const d = orderStatus(data.orders, f)
      const so = sortOf('orders')
      const s = body('Order Status', join(grp(f.group), yr(f.year), `status ${f.status}`, f.sales !== 'all' && f.sales, f.challengesOnly && 'with challenges only', f.client && `client ${f.client}`,
        sortTxt(so, { proj: 'client / project', group: 'group', status: 'status', sales: 'sales', start: 'start', end: 'end', pct: 'completion', delay: 'delay', value: 'value' })))
      const st = d.stages
      kpis(s, ([['Orders booked', st.all], ['Closed', st.closed], ['Payment', st.payment], ['In progress', st.inprogress], ['Open', st.open], ['Active', st.active]] as const).map(([l, x]) => [l, `${x.count} · ${aed(x.value)}`] as [string, string]))
      // Same order as the page: clients (by the clicked column, else by value), then their orders
      const rows = so ? sortRows(d.clients, so, orderClientVal(so)).flatMap((cl) => sortRows(cl.orders, so, orderVal)) : d.rows
      table(s, [
        [hdr('Client'), hdr('Project'), hdr('Group'), hdr('Status'), hdr('End date'), hdr('Done', 'right'), hdr('Delay', 'right'), hdr('Value', 'right')],
        ...(rows.length ? rows.map((x) => { const dd = delayDays(x); return [c(x.client), c(x.proj), c(x.group), c(x.status), c(d8(x.endDate)), r(`${x.complPct}%`), r(dd && dd > 0 ? `${dd}d` : '–'), r(money(x.orderValTax))] }) : [empty(8)]),
      ], 2.25, [3, 1.6, 1.1, 1.2, 1.3, 0.8, 0.9, 2.43])
    }

    /* ── Site Report ─────────────────────────────────────────────────── */
    {
      const f = F.site
      const d = siteReport(data.lowLights, data.highLights, f)
      const sl = sortOf('siteLow'), sh = sortOf('siteHigh')
      const s = body('Site Report', join(f.month === 'all' ? 'All months' : MONTHS[+f.month - 1], f.risk !== 'all' && `risk ${f.risk}`, f.status !== 'all' && `status ${f.status}`, f.project && f.project,
        sortTxt(sl, { project: 'project', date: 'reported', desc: 'description', risk: 'risk', solution: 'solution', closed: 'closed', status: 'status' })))
      kpis(s, [['Low lights', String(d.ll.length)], ['Open', String(d.kpi.open)], ['High risk', String(d.kpi.high)], ['High lights', String(d.hl.length)]])
      table(s, [
        [hdr('Project'), hdr('Reported'), hdr('Description'), hdr('Risk'), hdr('Closed'), hdr('Status')],
        ...(d.ll.length ? sortRows(d.ll, sl, lowLightVal).map((x) => [c(x.project), c(siteDate(x.date)), c(x.desc), c(x.risk), c(siteDate(x.solDate)), c(x.status)]) : [empty(6, 'No low lights')]),
      ], 2.25, [2.2, 1.2, 5.13, 1, 1.4, 1.4], 6, 9)
      if (d.hl.length) {
        const h = body('Site Report — High Lights', join(`${d.hl.length} items`, f.project && f.project, sortTxt(sh, { project: 'project', date: 'date', desc: 'description' })))
        table(h, [[hdr('Project'), hdr('Date'), hdr('Description')], ...sortRows(d.hl, sh, highLightVal).map((x) => [c(x.project), c(siteDate(x.date)), c(x.desc)])], 1.2, [2.6, 1.4, 8.33], 9, 9)
      }
    }
  }

  /* ── Invoice / Payment Tracking: cards, then a client summary in the page's order ── */
  const clientTable = (s: Slide, rows: Invoice[], sortId: string, colVals: typeof INV_COL_VALS, heads: string[], cells: (rs: Invoice[]) => Cell[], colW: number[]) => {
    const so = sortOf(sortId)
    const nv = treeNodeVal(colVals)
    const tree = sortRows(groupTree(rows), so, nv).map((g) => ({ ...g, clients: sortRows(g.clients, so, nv) }))
    table(s, [
      [hdr('Group'), hdr('Client'), hdr('Items', 'right'), ...heads.map((x) => hdr(x, 'right'))],
      ...(tree.length ? tree.flatMap((g) => [
        [c(g.key, { bold: true, fill: { color: 'F8FAFC' } }), c('', { fill: { color: 'F8FAFC' } }), r(g.rows.length, { bold: true, fill: { color: 'F8FAFC' } }), ...cells(g.rows).map((x) => ({ ...x, options: { ...x.options, bold: true, fill: { color: 'F8FAFC' } } }))],
        ...g.clients.map((cl) => [c(''), c(cl.key), r(cl.rows.length), ...cells(cl.rows)]),
      ]) : [empty(3 + heads.length)]),
      [tot('Total', 'left'), tot(''), tot(rows.length), ...cells(rows).map((x) => tot(String(x.text)))],
    ], 2.25, colW)
  }
  const sumOf = (rs: Invoice[], k: (x: Invoice) => number) => rs.reduce((a, x) => a + k(x), 0)
  const treeHeads = (cols: string[]) => Object.fromEntries([['label', 'group / client'], ...cols.map((h, i) => [String(i), h.toLowerCase()])])

  {
    const f = F.invoiceTracking
    const rows = invoiceTracking(data.invoices, f)
    const fl = invoiceFlow(invoiceTracking(data.invoices, { ...f, status: 'all', timing: 'all', targeted: false }))
    const so = sortOf('invoiceTracking')
    const s = body('Invoice Tracking', join(trackTxt(f, ['To invoice', 'Invoiced'], 'plan date'), sortTxt(so, treeHeads(['Plan date', 'Planned', 'Invoice date', 'Invoiced', 'Gap', 'Status']))))
    kpis(s, [
      ['Planned', `${aed(fl.planned.value)} · ${fl.planned.count}`], ['Invoiced', `${aed(fl.invoiced.value)} · ${pct(fl.invoiced.value, fl.planned.value)}`],
      ['Pending', `${aed(fl.pending.value)} · ${fl.pending.count}`], ['On time', fl.onTimePct === null ? '–' : `${fl.onTimePct}% · ${fl.onTime.count}`], ['Delayed', fl.onTimePct === null ? '–' : `${100 - fl.onTimePct}% · ${fl.delayed.count}`],
    ])
    const earliest = (rs: Invoice[]) => d8(rs.map(invTrackDate).filter(Boolean).sort()[0] ?? null)
    clientTable(s, rows, 'invoiceTracking', INV_COL_VALS, ['First plan date', 'Planned', 'Invoiced', 'Gap'],
      (rs) => [r(earliest(rs)), r(money(sumOf(rs, (x) => x.invPlan))), r(money(sumOf(rs, (x) => x.invAmt))), r(money(sumOf(rs, (x) => Math.max(0, x.invPlan - x.invAmt))))],
      [1.3, 4.43, 0.8, 1.4, 1.5, 1.5, 1.4])
  }
  {
    const f = F.paymentTracking
    const rows = paymentTracking(data.invoices, f)
    const fl = paymentFlow(paymentTracking(data.invoices, { ...f, status: 'all', timing: 'all', targeted: false }))
    const so = sortOf('paymentTracking')
    const s = body('Payment Tracking', join(trackTxt(f, ['Outstanding', 'Collected'], 'due date'), sortTxt(so, treeHeads(['Invoice date', 'Invoiced', 'Due date', 'Received', 'Outstanding', 'Status']))))
    kpis(s, [
      ['Invoiced', aed(fl.invoiced.value)], ['Targeted', aed(fl.targeted.value)], ['Collected', `${aed(fl.collected.value)} · ${pct(fl.collected.value, fl.invoiced.value)}`],
      ['Overdue', `${aed(fl.overdue.value)} · ${fl.overdue.count}`], ['Upcoming', `${aed(fl.upcoming.value)} · ${fl.upcoming.count}`], ['On time', fl.onTimePct === null ? '–' : `${fl.onTimePct}%`],
    ])
    const maxOD = (rs: Invoice[]) => { const m = Math.max(0, ...rs.map((x) => (x.payDue > 0 ? x.daysOD : 0))); return m ? `${m}d` : '–' }
    clientTable(s, rows, 'paymentTracking', PAY_COL_VALS, ['Invoiced', 'Received', 'Outstanding', 'Max days overdue'],
      (rs) => [r(money(sumOf(rs, (x) => x.invAmt))), r(money(sumOf(rs, (x) => x.payRec))), r(money(sumOf(rs, (x) => x.payDue))), r(maxOD(rs))],
      [1.3, 4.43, 0.8, 1.5, 1.5, 1.5, 1.3])
  }

  /* ── Cash Inflow ───────────────────────────────────────────────────── */
  {
    const f = F.cashInflow
    const d = cashInflow(data.invoices, f.forecast)
    const so = sortOf('cashInflow')
    const keep = cashFocus(f.focus)
    const tree = sortRows(d.tree.filter(keep), so, cashVal).map((g) => ({ ...g, clients: sortRows(g.clients.filter(keep), so, cashVal) }))
    const FOCUS_TXT: Record<string, string> = { overdue: 'overdue only', month: 'due this month', next: 'due in the next 5 months' }
    const heads: Record<string, string> = { label: 'group / client', overdue: 'overdue', total: 'total', ...Object.fromEntries(d.cols.map((x, i) => [`c${i}`, x.label])) }
    const s = body('Cash Inflow', join(f.forecast ? 'Including forecast' : 'Actual outstanding only', f.focus !== 'all' && FOCUS_TXT[f.focus], sortTxt(so, heads)))
    const add = (a: number[], b: number[], from: number, to?: number) => a.slice(from, to).reduce((x, y) => x + y, 0) + (f.forecast ? b.slice(from, to).reduce((x, y) => x + y, 0) : 0)
    kpis(s, [['Overdue', aed(d.total.overdue + d.total.overdueF)], ['Due this month', aed(add(d.total.cols, d.total.colsF, 0, 4))], ['Next 5 months', aed(add(d.total.cols, d.total.colsF, 4))], ['Total expected', aed(d.totalSum)]])
    const amt = (a: number, fc: number) => (a + fc ? money(a + fc) : '–')
    const w = (12.33 - 2.6) / (d.cols.length + 2)
    table(s, [
      [hdr('Group / client'), hdr('Overdue', 'right'), ...d.cols.map((x) => hdr(x.sub ? `${x.label} ${x.sub}` : x.label, 'right')), hdr('Total', 'right')],
      ...(tree.length ? tree.flatMap((g) => [
        [c(g.key, { bold: true, fill: { color: 'F8FAFC' } }), r(amt(g.overdue, g.overdueF), { bold: true, fill: { color: 'F8FAFC' } }), ...g.cols.map((x, i) => r(amt(x, g.colsF[i]), { bold: true, fill: { color: 'F8FAFC' } })), r(money(g.sum), { bold: true, fill: { color: 'F8FAFC' } })],
        ...g.clients.map((cl) => [c(`   ${cl.key}`), r(amt(cl.overdue, cl.overdueF)), ...cl.cols.map((x, i) => r(amt(x, cl.colsF[i]))), r(money(cl.sum))]),
      ]) : [empty(d.cols.length + 3)]),
      [tot('Total', 'left'), tot(amt(d.total.overdue, d.total.overdueF)), ...d.total.cols.map((x, i) => tot(amt(x, d.total.colsF[i]))), tot(money(d.totalSum))],
    ], 2.25, [2.6, ...Array(d.cols.length + 2).fill(w)])
  }

  if (LOCKED) renewalsSlide()

  if (!LOCKED) {
    /* ── R&C Overview ────────────────────────────────────────────────── */
    {
      const f = F.rc
      const d = rcOverview(data.invoices, f)
      const so = sortOf('rc')
      const s = body('Invoice & Payments (R&C)', join(yr(f.year), f.period === 'all' ? 'Whole year' : f.period, grp(f.group), sortTxt(so, { name: 'group', invRaised: 'invoice raised', payColl: 'payment collected', balance: 'balance', payDue: 'overdue', notDue: 'not due', maxDaysOD: 'max days overdue' })))
      kpis(s, [['Invoice raised', aed(d.total.invRaised)], ['Payment collected', aed(d.total.payColl)], ['Balance', aed(d.total.balance)], ['Overdue', aed(d.total.payDue)], ['Not due', aed(d.total.notDue)]])
      const groups = sortRows(d.groups, so, rcVal)
      table(s, [
        [hdr('Group'), hdr('Invoice raised', 'right'), hdr('Payment collected', 'right'), hdr('Balance', 'right'), hdr('Overdue', 'right'), hdr('Not due', 'right')],
        ...groups.map((g) => [c(g.name, { bold: true }), r(money(g.invRaised)), r(money(g.payColl)), r(money(g.balance)), r(money(g.payDue)), r(money(g.notDue))]),
        [tot('Total', 'left'), tot(money(d.total.invRaised)), tot(money(d.total.payColl)), tot(money(d.total.balance)), tot(money(d.total.payDue)), tot(money(d.total.notDue))],
      ], 2.25)
      barChart(s, groups.map((g) => g.name), [{ name: 'Invoice raised', values: groups.map((g) => g.invRaised), color: PLAN }, { name: 'Payment collected', values: groups.map((g) => g.payColl), color: ACTUAL }], { x: 0.5, y: 4.5, w: 12.33, h: 2.4 })
    }

    /* ── AR & Recovery ───────────────────────────────────────────────── */
    {
      const f = F.ar
      const d = arRecovery(data.invoices, f)
      const so = sortOf('ar')
      const AGING_TXT: Record<string, string> = { cur: '0–30 days', lt30: '< 30 days', b30: '31–60 days', b60: '61–90 days', b90: '91–120 days', gt30: '> 30 days', gt60: '> 60 days', gt90: '> 90 days', gt120: '> 120 days' }
      const s = body('AR & Recovery', join(grp(f.group), f.status !== 'all' && f.status, f.aging !== 'all' && `aging ${AGING_TXT[f.aging] ?? f.aging}`, f.grade !== 'all' && `grade ${f.grade}`, f.notesOnly && 'with notes only', f.client && `client ${f.client}`,
        so ? sortTxt(so, { client: 'client', grade: 'grade', invoiced: 'invoiced', total: 'outstanding', days: 'days overdue' }) : `sorted by ${f.sort === 'days' ? 'days overdue' : f.sort === 'client' ? 'client name' : 'outstanding'}`))
      kpis(s, [['Outstanding', aed(d.kpi.totOut)], ['Overdue', aed(d.kpi.totOD)], ['Not due', aed(d.kpi.totND)], ['Over 120 days', aed(d.kpi.tot120)], ['Clients', String(d.kpi.clientsCount)]])
      const clients = sortRows(d.clients, so, arClientVal)
      table(s, [
        [hdr('Client'), hdr('Grade'), hdr('Invoices', 'right'), hdr('Max days overdue', 'right'), hdr('Outstanding', 'right')],
        ...(clients.length ? clients.map((x) => [c(x.client), c(x.grade), r(x.rows.length), r(x.maxDays || '–'), r(money(x.total))]) : [empty(5, 'No receivables match these filters')]),
        [tot('Total', 'left'), tot(''), tot(d.invoiceCount), tot(''), tot(money(d.grand))],
      ], 2.25, [6.13, 1, 1.5, 1.7, 2])
    }

    /* ── Late Payers ─────────────────────────────────────────────────── */
    {
      const f = F.late
      const d = latePayers(data.late, f)
      const so = sortOf('late')
      const TREND_TXT: Record<string, string> = { worse: 'worsening', better: 'improving', stable: 'stable' }
      const s = body('Late Payers', join(grp(f.group), `${f.min}+ late payments`, f.trend !== 'all' && TREND_TXT[f.trend],
        so ? sortTxt(so, { name: 'client', group: 'group', count: 'late payments', avg: 'avg late', max: 'worst', risk: 'risk', trend: 'trend', total: 'amount paid late' }) : `sorted by ${f.sort === 'maxDays' ? 'worst delay' : f.sort === 'count' ? 'number of late payments' : 'average days late'}`))
      kpis(s, [['Clients', String(d.clients.length)], ['Average days late', `${d.avgAll}d`], ['Worsening', String(d.worsening)], ['Improving', String(d.improving)]])
      table(s, [
        [hdr('Client'), hdr('Group'), hdr('Late payments', 'right'), hdr('Avg late', 'right'), hdr('Worst', 'right'), hdr('Trend'), hdr('Amount', 'right')],
        ...(d.clients.length ? sortRows(d.clients, so, lateVal).map((x) => [c(x.name), c(x.group), r(x.count), r(`${x.avg}d`), r(`${x.max}d`), c(x.trend === 'worse' ? 'Worsening' : x.trend === 'better' ? 'Improving' : 'Stable'), r(money(x.total))]) : [empty(7, 'No late payers match these filters')]),
      ], 2.25, [4, 1.3, 1.3, 1.2, 1.2, 1.3, 2.03])
    }

    /* ── Invoice Plan vs Actual + Payment Target vs Actual ──────────── */
    for (const kind of ['plan', 'target'] as const) {
      const f = kind === 'plan' ? F.invPlan : F.payTarget
      const full = kind === 'plan' ? invoicePlan(data.invoices, F.invPlan) : paymentTarget(data.invoices, F.payTarget)
      // Invoice Plan's On schedule / Backlog / Advance cards keep only those clients
      const tag = kind === 'plan' ? F.invPlan.tag : 'all'
      const d = pvaByTag(full, tag)
      const so = sortOf(kind === 'plan' ? 'invPlan' : 'payTarget')
      const [pl, al] = kind === 'plan' ? ['Planned', 'Invoiced'] : ['Target', 'Collected']
      const TAG_TXT: Record<string, string> = { onplan: 'on schedule only', backlog: 'backlog cleared only', advance: 'in advance only' }
      const s = body(kind === 'plan' ? 'Invoice Plan vs Actual' : 'Payment Target vs Actual', join(yr(f.year), monthTxt(f.month, f.till), grp(f.group), tag !== 'all' && TAG_TXT[tag],
        sortTxt(so, { name: 'group / client', plan: pl.toLowerCase(), planCnt: `${pl.toLowerCase()} #`, actual: al.toLowerCase(), actCnt: `${al.toLowerCase()} #`, var: 'variance', ach: 'achieved' })))
      kpis(s, [[pl, aed(d.total.plan)], [al, aed(d.total.actual)], ['Variance', aed(d.total.actual - d.total.plan)], ['Achieved', pct(d.total.actual, d.total.plan)]])
      table(s, [
        [hdr('Group'), hdr(pl, 'right'), hdr(al, 'right'), hdr('Variance', 'right'), hdr('Achieved', 'right')],
        ...(d.groups.length ? sortRows(d.groups, so, (g, k) => pvaVal(g, k, g.group)).map((g) => [c(g.group, { bold: true }), r(money(g.plan)), r(money(g.actual)), r(money(g.actual - g.plan)), r(pct(g.actual, g.plan))]) : [empty(5, 'No data for this selection')]),
        [tot('Total', 'left'), tot(money(d.total.plan)), tot(money(d.total.actual)), tot(money(d.total.actual - d.total.plan)), tot(pct(d.total.actual, d.total.plan))],
      ], 2.25)
      // The month chart is the page's chart: all twelve months of the selected filters (the tag filter applies to the table)
      barChart(s, MONTHS, [{ name: pl, values: full.months.map((m) => m.plan), color: PLAN }, { name: al, values: full.months.map((m) => m.actual), color: ACTUAL }], { x: 0.5, y: 4.5, w: 12.33, h: 2.4 })
    }
  }

  await pptx.writeFile({ fileName: `GWT_${LOCKED ? 'ActionCentre' : 'AfterSales_Review'}_${new Date().toISOString().slice(0, 10)}.pptx` })
}
