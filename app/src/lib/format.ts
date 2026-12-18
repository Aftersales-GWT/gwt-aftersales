/** Full amount, two decimals: 1,234,567.89  (blank → '–') */
export function money(v: number | null | undefined): string {
  if (!v) return '–'
  return v.toLocaleString('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Compact AED: AED 3.86M / AED 445.4K / AED 812  (blank → '–') */
export function aed(v: number | null | undefined): string {
  if (!v) return '–'
  const a = Math.abs(v)
  const sign = v < 0 ? '−' : ''
  if (a >= 1_000_000) return `${sign}AED ${(a / 1_000_000).toFixed(2)}M`
  if (a >= 1_000) return `${sign}AED ${(a / 1_000).toFixed(1)}K`
  return `${sign}AED ${Math.round(a).toLocaleString('en-AE')}`
}

/** Axis-friendly compact number: 3.9M / 445K / 812 */
export function compact(v: number): string {
  const a = Math.abs(v)
  if (a >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M'
  if (a >= 1_000) return (v / 1_000).toFixed(0) + 'K'
  return v.toFixed(0)
}

export function pct(part: number, whole: number, digits = 0): string {
  if (!whole) return '–'
  return ((part / whole) * 100).toFixed(digits) + '%'
}

/** 05 Mar 2026 */
export function date(d: string | null | undefined): string {
  if (!d) return '–'
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m) return d
  return new Date(y, m - 1, day || 1).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** 05 Mar 26 */
export function shortDate(d: string | null | undefined): string {
  if (!d) return '–'
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m) return d
  return new Date(y, m - 1, day || 1).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
}

export const plural = (n: number, word: string, many = word + 's') => `${n} ${n === 1 ? word : many}`
