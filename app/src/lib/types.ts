/** ISO date string, "YYYY-MM-DD" (local calendar date, no time zone shift). */
export type ISODate = string

/** One row of the Invoice & Payments sheet (AS_Invoice). */
export interface Invoice {
  group: string
  client: string
  project: string
  inv: string
  invDate: ISODate | null
  invPlanDate: ISODate | null
  hasPlanDate: boolean
  invPlan: number
  invAmt: number
  payRec: number
  payDue: number
  payDueDate: ISODate | null
  payDate: ISODate | null
  /** Days past the payment due date (0 when paid). */
  daysOD: number
  /** 'Paid' | 'Overdue' | 'Not Due' | other text from the sheet */
  status: string
  creditDays: number
  tgtDate: ISODate | null
  tgtPmt: number
  notes: string
}

/** One row of the Sales sheet (AS_Sales → Sales tab). */
export interface Order {
  proj: string
  client: string
  group: string
  desc: string
  status: string
  salesPerson: string
  priority: string
  salesYear: number
  startDate: ISODate | null
  endDate: ISODate | null
  expComplDate: ISODate | null
  actComplDate: ISODate | null
  orderVal: number
  orderValTax: number
  complPct: number
  challenges: string
}

/** Site report — low light item. */
export interface LowLight {
  project: string
  date: string
  desc: string
  risk: string
  solDate: string
  solution: string
  status: string
}

/** Site report — high light item. */
export interface HighLight {
  project: string
  date: string
  desc: string
}

/** One lead / job from the Pipeline sheet. */
export interface Lead {
  date: ISODate | null
  client: string
  jobNum: string
  scope: string
  amount: number
  status: string
  /** 'Site Visit' | 'Client Call' */
  type: string
  group: string
  svPlanned: ISODate | null
  svCompleted: ISODate | null
  proposalDate: ISODate | null
  reportDate: ISODate | null
  remarks: string
}

/** A late payment, derived from invoices paid after their due date. */
export interface LatePayment {
  client: string
  group: string
  inv: string
  invDate: ISODate | null
  dueDate: ISODate
  paidDate: ISODate
  lateDays: number
  amt: number
  creditDays: number
}

export type SourceKey = 'invoices' | 'sales' | 'site' | 'pipeline'

export interface SourceStatus {
  state: 'idle' | 'loading' | 'ok' | 'error'
  rows: number
  via?: string
  error?: string
  loadedAt?: number
}
