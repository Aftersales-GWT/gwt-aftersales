import type { ISODate } from './types'

const MON: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date → "YYYY-MM-DD" (never shifted by the time zone). */
export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function valid(y: number, m: number, d: number): ISODate | null {
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Parse the date formats the sheets use into a plain calendar date:
 *   "1-Sep-23", "01-Sep-2023", "20-04-2026" (DD-MM-YYYY), "2026-04-20",
 *   "4/20/2026" (M/D/YYYY as Google exports), "Sep 1, 2023".
 * The result is the date written in the cell — no UTC conversion, so a
 * "1-Sep" date never slides back to "31-Aug" in a UAE browser.
 */
export function parseSheetDate(raw: string | null | undefined): ISODate | null {
  if (!raw) return null
  const v = String(raw).trim()
  if (!v || v === '-' || v === '–') return null

  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return valid(+m[1], +m[2], +m[3])

  m = v.match(/^(\d{1,2})[-\s/]([A-Za-z]{3,4})[a-z]*[-\s/,]+(\d{2,4})$/)
  if (m) {
    const mon = MON[m[2].toLowerCase()]
    let y = +m[3]
    if (y < 100) y += 2000
    return mon ? valid(y, mon, +m[1]) : null
  }

  m = v.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/) // DD-MM-YYYY
  if (m) return valid(+m[3], +m[2], +m[1])

  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/) // M/D/YYYY (Google CSV export)
  if (m) {
    let y = +m[3]
    if (y < 100) y += 2000
    return valid(y, +m[1], +m[2])
  }

  const d = new Date(v)
  return isNaN(d.getTime()) ? null : toISO(d)
}

export function todayISO(): ISODate {
  return toISO(new Date())
}

export function ym(d: ISODate | null | undefined): { y: number; m: number } | null {
  if (!d) return null
  const [y, m] = d.split('-').map(Number)
  return y && m ? { y, m } : null
}

export const yearOf = (d: ISODate | null | undefined) => (d ? +d.slice(0, 4) : null)
export const monthOf = (d: ISODate | null | undefined) => (d ? +d.slice(5, 7) : null)

const dayNum = (d: ISODate) => {
  const [y, m, day] = d.split('-').map(Number)
  return Date.UTC(y, m - 1, day) / 86_400_000
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round(dayNum(b) - dayNum(a))
}

/** Whole days from today until d (negative = in the past). */
export function daysUntil(d: ISODate | null | undefined): number | null {
  return d ? daysBetween(todayISO(), d) : null
}

export function addDays(d: ISODate, n: number): ISODate {
  const [y, m, day] = d.split('-').map(Number)
  return toISO(new Date(y, m - 1, day + n))
}

/** Month filter shared by many pages: exact month, or Jan→month when `till` is on. */
export function monthMatches(d: ISODate | null | undefined, month: string, till: boolean): boolean {
  if (month === 'all') return true
  const mo = monthOf(d)
  if (!mo) return false
  return till ? mo <= +month : mo === +month
}
