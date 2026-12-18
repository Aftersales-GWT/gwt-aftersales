import { col, fuzzyCol, num, parseCSV, parseCSVRows, pctCell } from './csv'
import { daysBetween, parseSheetDate, todayISO } from './dates'
import type { HighLight, Invoice, LatePayment, Lead, LowLight, Order } from './types'

export interface Parsed<T> {
  rows: T[]
  /** Required columns that the sheet's header row doesn't have. */
  missing: string[]
}

function missingCols(headers: string[], required: string[]): string[] {
  const have = new Set(headers.map((h) => h.trim()))
  return required.filter((r) => !have.has(r))
}

/* ── Invoices & Payments ─────────────────────────────────────────────── */
export function parseInvoices(text: string, required: string[]): Parsed<Invoice> {
  const raw = parseCSV(text)
  const today = todayISO()
  const rows = raw
    .filter((r) => {
      const inv = col(r, 'Invoice #')
      const iAmt = num(col(r, 'Invoice Amount', 'Invoiced Amount'))
      const plan = num(col(r, 'Invoice Plan + TAX', 'Invoice Plan Amount'))
      const g = col(r, 'Group')
      return ((inv && inv !== 'nan' && iAmt > 0) || plan > 0) && !!g && g !== 'nan'
    })
    .map((r): Invoice => {
      const invAmt = num(col(r, 'Invoice Amount', 'Invoiced Amount'))
      const payRaw = num(col(r, 'Amount Paid', 'Payment Received'))
      const dueRaw = num(col(r, 'Payment Due'))
      const payDate = parseSheetDate(col(r, 'Payment Date'))
      let status = col(r, 'Payment Status')
      let payRec = payRaw
      let payDue: number
      if (payRec >= invAmt && invAmt > 0) { payDue = 0; status = 'Paid' }
      else if (payDate && payRec === 0) { payRec = invAmt; payDue = 0; status = 'Paid' }
      else payDue = dueRaw > 0 ? dueRaw : invAmt - payRec
      const payDueDate = parseSheetDate(col(r, 'Payment Due Date'))
      const realDaysOD = payDueDate ? daysBetween(payDueDate, today) : 0
      if (!status) status = realDaysOD > 0 ? 'Overdue' : 'Not Due'
      const planDateRaw = col(r, 'Invoice Plan Date', 'Invoice Plan date', 'Plan Date')
      return {
        group: col(r, 'Group'),
        client: col(r, 'Client Name'),
        project: col(r, 'Project'),
        inv: col(r, 'Invoice #'),
        invDate: parseSheetDate(col(r, 'Invoice Date')),
        invPlanDate: parseSheetDate(planDateRaw),
        hasPlanDate: !!planDateRaw,
        invPlan: num(col(r, 'Invoice Plan + TAX', 'Invoice Plan Amount')),
        invAmt,
        payRec,
        payDue,
        payDueDate,
        payDate,
        daysOD: status === 'Paid' ? 0 : realDaysOD,
        status,
        creditDays: parseInt(col(r, 'Credit Days')) || 30,
        tgtDate: parseSheetDate(col(r, 'Target Date')),
        tgtPmt: num(col(r, 'Targeted Payment')),
        notes: col(r, 'Notes'),
      }
    })
  return { rows, missing: raw.length ? missingCols(Object.keys(raw[0]), required) : required }
}

/* ── Sales orders ────────────────────────────────────────────────────── */
export function parseOrders(text: string, required: string[]): Parsed<Order> {
  const raw = parseCSV(text)
  const rows = raw
    .filter((r) => r['Group'] && r['Client Name'])
    .map((r): Order => ({
      proj: col(r, 'Project'),
      client: col(r, 'Client Name'),
      group: col(r, 'Group'),
      desc: col(r, 'Description'),
      status: col(r, 'Status'),
      salesPerson: col(r, 'Hierarchy'),
      priority: col(r, 'Priority'),
      salesYear: parseInt(col(r, 'Sales Year')) || 0,
      startDate: parseSheetDate(col(r, 'Start Date')),
      endDate: parseSheetDate(col(r, 'End Date')),
      expComplDate: parseSheetDate(col(r, 'Expected Completion Date')),
      actComplDate: parseSheetDate(col(r, 'Actual Completion Date')),
      orderVal: num(col(r, 'Sale Order Value')),
      orderValTax: num(col(r, 'Sale Order Value  (Incl VAT)', 'Sale Order Value (Incl VAT)')),
      complPct: pctCell(col(r, 'Job Completion %', 'Job Completion%', 'Completion %')),
      challenges: col(r, 'Challenges'),
    }))
  return { rows, missing: raw.length ? missingCols(Object.keys(raw[0]), required) : required }
}

/* ── Site report: one table, "Group" routes each row to Low or High lights ── */
export function parseSiteReport(text: string): { low: LowLight[]; high: HighLight[] } {
  const rows = parseCSVRows(text).slice(1)
  const low: LowLight[] = []
  const high: HighLight[] = []
  rows.forEach((v) => {
    const project = (v[0] ?? '').trim()
    if (!project) return
    const kind = (v[2] ?? '').trim().toLowerCase()
    const date = parseSheetDate(v[1]) ?? (v[1] ?? '').trim()
    if (kind.includes('high') || kind.includes('hilight')) {
      high.push({ project, date, desc: (v[3] ?? '').trim() })
    } else {
      low.push({
        project,
        date,
        desc: (v[3] ?? '').trim(),
        risk: (v[4] ?? '').trim(),
        solDate: parseSheetDate(v[5]) ?? (v[5] ?? '').trim(),
        solution: (v[6] ?? '').trim(),
        status: (v[7] ?? '').trim() || 'Open',
      })
    }
  })
  return { low, high }
}

/* ── Pipeline / field tracker ───────────────────────────────────────── */
export function parsePipeline(text: string, required: string[]): Parsed<Lead> {
  const raw = parseCSV(text)
  const rows: Lead[] = []
  raw.forEach((r) => {
    const client = (r['Client'] ?? '').trim()
    if (!client) return
    const svPlanned = parseSheetDate(fuzzyCol(r, ['planned', 'date']))
    const svCompleted = parseSheetDate(fuzzyCol(r, ['completed', 'date']))
    const proposalDate = parseSheetDate(fuzzyCol(r, ['proposal', 'date']))
    const reportDate = parseSheetDate(fuzzyCol(r, ['report']))
    rows.push({
      date: parseSheetDate(r['Date']) || proposalDate || svCompleted || svPlanned,
      client,
      jobNum: (r['Quotation/Job #'] ?? '').trim(),
      scope: (r['Scope of Work'] ?? '').trim(),
      amount: num(r['Amount']),
      status: (r['Status'] ?? '').trim(),
      type: fuzzyCol(r, ['conversion']).trim(),
      group: fuzzyCol(r, ['group']).trim(),
      svPlanned,
      svCompleted,
      proposalDate,
      reportDate,
      remarks: (fuzzyCol(r, ['remark']) || fuzzyCol(r, ['flag'])).trim(),
    })
  })
  return { rows, missing: raw.length ? missingCols(Object.keys(raw[0]), required) : required }
}

/**
 * Late payments, derived live from the invoice sheet: every invoice whose
 * Payment Date is after its Payment Due Date. Oldest invoice first, so the
 * trend (first half vs second half) reads chronologically.
 */
export function deriveLatePayments(invoices: Invoice[]): LatePayment[] {
  return invoices
    .filter((r) => r.payDate && r.payDueDate && r.payDate > r.payDueDate && r.invAmt > 0)
    .map((r) => ({
      client: r.client,
      group: r.group,
      inv: r.inv,
      invDate: r.invDate,
      dueDate: r.payDueDate!,
      paidDate: r.payDate!,
      lateDays: daysBetween(r.payDueDate!, r.payDate!),
      amt: r.invAmt,
      creditDays: r.creditDays,
    }))
    .sort((a, b) => (a.invDate ?? '').localeCompare(b.invDate ?? ''))
}

/* ── Lead helpers shared by Order Pipeline and Field Tracker ─────────── */

/** A "Client Call" lead goes straight to the Order Pipeline; a "Site Visit" lead
 *  only once a proposal is out (date set, or status moved past the visit stages). */
export function leadInOrderStage(r: Lead): boolean {
  if (r.type === 'Client Call') return true
  if (r.proposalDate) return true
  return !['', 'Site Visit Planned', 'Visit Completed'].includes(r.status)
}
