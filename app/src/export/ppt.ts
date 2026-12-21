import type PptxGenJS from 'pptxgenjs'
import { arRecovery, invoicePlan, latePayers, paymentTarget, rcOverview } from '../calc/finance'
import { siteReport } from '../calc/misc'
import { delayDays, orderStatus } from '../calc/orders'
import { salesOverview } from '../calc/sales'
import { GROUP_COLORS, MONTHS } from '../lib/constants'
import { aed, date, money, pct } from '../lib/format'
import { GUIDELINES } from '../pages/Overview'
import { useData } from '../store/data'
import { useFilterStore } from '../store/filters'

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
const tot = (t: string | number, align: 'left' | 'right' = 'right'): Cell => ({ text: String(t), options: { bold: true, fontSize: 9, fill: { color: 'F1F5F9' }, align } })

async function loadLogo(): Promise<string | null> {
  try {
    const res = await fetch('./gwt-logo.png')
    const b = await res.blob()
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result as string); fr.readAsDataURL(b) })
  } catch { return null }
}

export async function exportPpt() {
  const { default: Pptx } = await import('pptxgenjs')
  const pptx = new Pptx()
  pptx.layout = 'LAYOUT_WIDE' // 13.33 × 7.5 in
  pptx.title = 'GWT After Sales Review'
  const logo = await loadLogo()
  const data = useData.getState()
  const F = useFilterStore.getState().f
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
    s.addText(sub, { x: 0.5, y: 0.72, w: 11, h: 0.3, fontSize: 11, color: INK3, fontFace: FONT })
    return s
  }
  const kpis = (s: Slide, items: [string, string][], y = 1.2) => {
    const w = (12.33 - (items.length - 1) * 0.15) / items.length
    items.forEach(([label, value], i) => {
      const x = 0.5 + i * (w + 0.15)
      s.addShape(pptx.ShapeType.roundRect, { x, y, w, h: 0.85, fill: { color: 'F8FAFC' }, line: { color: LINE, width: 0.75 }, rectRadius: 0.06 })
      s.addText(label.toUpperCase(), { x: x + 0.12, y: y + 0.06, w: w - 0.24, h: 0.25, fontSize: 8, bold: true, color: INK3, fontFace: FONT })
      s.addText(value, { x: x + 0.12, y: y + 0.32, w: w - 0.24, h: 0.45, fontSize: 18, bold: true, color: INK, fontFace: FONT })
    })
  }
  /** Table paginated by hand: a fixed number of rows per slide, header repeated, '(cont.)' slides titled. */
  const table = (s: Slide, rows: Cell[][], y: number, colW?: number[], maxFirst?: number, maxNext?: number) => {
    const [head, ...rest] = rows
    const cap = (top: number) => Math.max(1, Math.floor((6.85 - top) / 0.27) - 1)
    let slide = s, top = y, i = 0, n = maxFirst ?? cap(y)
    for (;;) {
      slide.addTable([head, ...rest.slice(i, i + n)], { x: 0.5, y: top, w: 12.33, colW, fontFace: FONT, border: { type: 'solid', color: LINE, pt: 0.5 }, rowH: 0.26, margin: 0.04 })
      i += n
      if (i >= rest.length) break
      slide = body(`${cur.title} (cont.)`, cur.sub, true)
      top = 1.15
      n = maxNext ?? cap(top)
    }
  }
  const barChart = (s: Slide, labels: string[], series: { name: string; values: number[]; color: string }[], o: { x: number; y: number; w: number; h: number; stacked?: boolean; title?: string }) => {
    s.addChart(pptx.ChartType.bar, series.map((x) => ({ name: x.name, labels, values: x.values })), {
      x: o.x, y: o.y, w: o.w, h: o.h, barDir: 'col', barGrouping: o.stacked ? 'stacked' : 'clustered', chartColors: series.map((x) => x.color),
      showLegend: series.length > 1, legendPos: 'b', legendFontSize: 9, catAxisLabelFontSize: 9, valAxisLabelFontSize: 9, valAxisLabelFormatCode: '#,##0,"K"',
      valGridLine: { color: LINE, size: 0.5 }, catGridLine: { style: 'none' }, barGapWidthPct: 60,
      showTitle: !!o.title, title: o.title, titleFontSize: 11, titleColor: INK,
    })
  }
  const yr = (y: string) => (y === 'all' ? 'All years' : y)
  const grp = (g: string) => (g === 'all' ? 'All groups' : g)

  /* Cover */
  {
    const s = pptx.addSlide()
    s.background = { color: 'FFFFFF' }
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.12, fill: { color: NAVY } })
    if (logo) s.addImage({ data: logo, x: 0.9, y: 0.9, w: 2.6, h: 0.98 })
    s.addText('AFTER SALES PROGRESS REVIEW', { x: 0.9, y: 2.6, w: 10, h: 0.4, fontSize: 16, bold: true, color: BRAND, charSpacing: 4, fontFace: FONT })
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

  /* Guidelines */
  {
    const s = body("Progress Review Meeting — Do's & Don'ts", 'All participants must follow these guidelines')
    table(s, GUIDELINES.map((g, i) => [c(String(i + 1).padStart(2, '0'), { bold: true, color: 'FFFFFF', fill: { color: NAVY }, align: 'center' }), c(g.text, { fontSize: 11 })]), 1.2, [0.6, 11.73])
  }

  /* Sales overview */
  {
    const f = F.salesOverview
    const d = salesOverview(data.orders, data.invoices, f)
    const s = body('Sales Overview', `${yr(f.year)}${f.month !== 'all' ? ` · ${f.till ? 'to ' : ''}${MONTHS[+f.month - 1]}` : ''} · ${grp(f.group)}`)
    kpis(s, [['Orders received', String(d.total.received)], ['Order value', aed(d.total.orderVal)], ['Invoice plan', aed(d.total.invPlan)], ['Invoices raised', aed(d.total.invRaised)]])
    table(s, [
      [hdr('Group'), hdr('Orders', 'right'), hdr('Order value', 'right'), hdr('Invoice plan', 'right'), hdr('Avg / month', 'right'), hdr('Invoices raised', 'right')],
      ...d.table.map((g) => [c(g.group, { bold: true }), r(g.received), r(money(g.orderVal)), r(money(g.invPlan)), r(money(g.avgMonthly)), r(money(g.invRaised))]),
      [tot('Total', 'left'), tot(d.total.received), tot(money(d.total.orderVal)), tot(money(d.total.invPlan)), tot(money(d.total.invPlan / 12)), tot(money(d.total.invRaised))],
    ], 2.25, [3.2, 1.2, 2.1, 2.1, 1.6, 2.13])
    if (d.yoyRows.length) barChart(s, d.yoyRows.map((x) => String(x.key)), d.groups.map((g) => ({ name: g, values: d.yoyRows.map((x) => Number(x[g] ?? 0)), color: GROUP_COLORS[g].slice(1) })), { x: 0.5, y: 4.5, w: 12.33, h: 2.4, stacked: true, title: 'Order value by sales year' })
  }

  /* R&C */
  {
    const f = F.rc
    const d = rcOverview(data.invoices, f)
    const s = body('Invoice & Payments (R&C)', `${yr(f.year)} · ${f.period === 'all' ? 'Whole year' : f.period} · ${grp(f.group)}`)
    kpis(s, [['Invoice raised', aed(d.total.invRaised)], ['Payment collected', aed(d.total.payColl)], ['Balance', aed(d.total.balance)], ['Overdue', aed(d.total.payDue)], ['Not due', aed(d.total.notDue)]])
    table(s, [
      [hdr('Group'), hdr('Invoice raised', 'right'), hdr('Payment collected', 'right'), hdr('Balance', 'right'), hdr('Overdue', 'right'), hdr('Not due', 'right')],
      ...d.groups.map((g) => [c(g.name, { bold: true }), r(money(g.invRaised)), r(money(g.payColl)), r(money(g.balance)), r(money(g.payDue)), r(money(g.notDue))]),
      [tot('Total', 'left'), tot(money(d.total.invRaised)), tot(money(d.total.payColl)), tot(money(d.total.balance)), tot(money(d.total.payDue)), tot(money(d.total.notDue))],
    ], 2.25)
    barChart(s, d.groups.map((g) => g.name), [{ name: 'Invoice raised', values: d.groups.map((g) => g.invRaised), color: PLAN }, { name: 'Payment collected', values: d.groups.map((g) => g.payColl), color: ACTUAL }], { x: 0.5, y: 4.5, w: 12.33, h: 2.4 })
  }

  /* AR */
  {
    const f = F.ar
    const d = arRecovery(data.invoices, f)
    const s = body('AR & Recovery', `${grp(f.group)} · status ${f.status} · aging ${f.aging}`)
    kpis(s, [['Outstanding', aed(d.kpi.totOut)], ['Overdue', aed(d.kpi.totOD)], ['Not due', aed(d.kpi.totND)], ['Over 120 days', aed(d.kpi.tot120)], ['Clients', String(d.kpi.clientsCount)]])
    table(s, [
      [hdr('Client'), hdr('Grade'), hdr('Invoices', 'right'), hdr('Max days overdue', 'right'), hdr('Outstanding', 'right')],
      ...d.clients.map((x) => [c(x.client), c(x.grade), r(x.rows.length), r(x.maxDays || '–'), r(money(x.total))]),
      [tot('Total', 'left'), tot(''), tot(d.invoiceCount), tot(''), tot(money(d.grand))],
    ], 2.25, [6.13, 1, 1.5, 1.7, 2])
  }

  /* Site report */
  {
    const f = F.site
    const d = siteReport(data.lowLights, data.highLights, f)
    const s = body('Site Report', `${f.month === 'all' ? 'All months' : MONTHS[+f.month - 1]} · risk ${f.risk} · status ${f.status}${f.project ? ` · ${f.project}` : ''}`)
    kpis(s, [['Low lights', String(d.ll.length)], ['Open', String(d.kpi.open)], ['High risk', String(d.kpi.high)], ['High lights', String(d.hl.length)]])
    table(s, [
      [hdr('Project'), hdr('Reported'), hdr('Description'), hdr('Risk'), hdr('Closed'), hdr('Status')],
      ...(d.ll.length ? d.ll.map((x) => [c(x.project), c(/^\d{4}/.test(x.date) ? date(x.date) : x.date), c(x.desc), c(x.risk), c(/^\d{4}/.test(x.solDate) ? date(x.solDate) : x.solDate || '–'), c(x.status)]) : [[c('No low lights', { colspan: 6 })]]),
    ], 2.25, [2.2, 1.2, 5.13, 1, 1.4, 1.4], 6, 9)
    if (d.hl.length) {
      const h = body('Site Report — High Lights', `${d.hl.length} items`)
      table(h, [[hdr('Project'), hdr('Date'), hdr('Description')], ...d.hl.map((x) => [c(x.project), c(/^\d{4}/.test(x.date) ? date(x.date) : x.date), c(x.desc)])], 1.2, [2.6, 1.4, 8.33], 9, 9)
    }
  }

  /* Order status */
  {
    const f = F.orders
    const d = orderStatus(data.orders, f)
    const s = body('Order Status', `${grp(f.group)} · ${yr(f.year)} · status ${f.status}${f.sales !== 'all' ? ` · ${f.sales}` : ''}`)
    const st = d.stages
    kpis(s, ([['Orders booked', st.all], ['Closed', st.closed], ['Payment', st.payment], ['In progress', st.inprogress], ['Open', st.open], ['Active', st.active]] as const).map(([l, x]) => [l, `${x.count} · ${aed(x.value)}`] as [string, string]))
    table(s, [
      [hdr('Client'), hdr('Project'), hdr('Group'), hdr('Status'), hdr('End date'), hdr('Done', 'right'), hdr('Delay', 'right'), hdr('Value', 'right')],
      ...d.rows.map((x) => { const dd = delayDays(x); return [c(x.client), c(x.proj), c(x.group), c(x.status), c(date(x.endDate)), r(`${x.complPct}%`), r(dd && dd > 0 ? `${dd}d` : '–'), r(money(x.orderValTax))] }),
    ], 2.25, [3, 1.6, 1.1, 1.2, 1.3, 0.8, 0.9, 2.43])
  }

  /* Late payers */
  {
    const f = F.late
    const d = latePayers(data.late, f)
    const s = body('Late Payers', `${grp(f.group)} · ${f.min}+ late payments`)
    kpis(s, [['Clients', String(d.clients.length)], ['Average days late', `${d.avgAll}d`], ['Worsening', String(d.worsening)], ['Improving', String(d.improving)]])
    table(s, [
      [hdr('Client'), hdr('Group'), hdr('Late payments', 'right'), hdr('Avg late', 'right'), hdr('Worst', 'right'), hdr('Trend'), hdr('Amount', 'right')],
      ...d.clients.map((x) => [c(x.name), c(x.group), r(x.count), r(`${x.avg}d`), r(`${x.max}d`), c(x.trend === 'worse' ? 'Worsening' : x.trend === 'better' ? 'Improving' : 'Stable'), r(money(x.total))]),
    ], 2.25, [4, 1.3, 1.3, 1.2, 1.2, 1.3, 2.03])
  }

  /* Invoice plan vs actual + payment target */
  for (const kind of ['plan', 'target'] as const) {
    const f = kind === 'plan' ? F.invPlan : F.payTarget
    const d = kind === 'plan' ? invoicePlan(data.invoices, f) : paymentTarget(data.invoices, f)
    const [pl, al] = kind === 'plan' ? ['Planned', 'Invoiced'] : ['Target', 'Collected']
    const s = body(kind === 'plan' ? 'Invoice Plan vs Actual' : 'Payment Target vs Actual', `${yr(f.year)}${f.month !== 'all' ? ` · ${f.till ? 'to ' : ''}${MONTHS[+f.month - 1]}` : ''} · ${grp(f.group)}`)
    kpis(s, [[pl, aed(d.total.plan)], [al, aed(d.total.actual)], ['Variance', aed(d.total.actual - d.total.plan)], ['Achieved', pct(d.total.actual, d.total.plan)]])
    table(s, [
      [hdr('Group'), hdr(pl, 'right'), hdr(al, 'right'), hdr('Variance', 'right'), hdr('Achieved', 'right')],
      ...d.groups.map((g) => [c(g.group, { bold: true }), r(money(g.plan)), r(money(g.actual)), r(money(g.actual - g.plan)), r(pct(g.actual, g.plan))]),
      [tot('Total', 'left'), tot(money(d.total.plan)), tot(money(d.total.actual)), tot(money(d.total.actual - d.total.plan)), tot(pct(d.total.actual, d.total.plan))],
    ], 2.25)
    barChart(s, MONTHS, [{ name: pl, values: d.months.map((m) => m.plan), color: PLAN }, { name: al, values: d.months.map((m) => m.actual), color: ACTUAL }], { x: 0.5, y: 4.5, w: 12.33, h: 2.4 })
  }

  await pptx.writeFile({ fileName: `GWT_AfterSales_Review_${new Date().toISOString().slice(0, 10)}.pptx` })
}
