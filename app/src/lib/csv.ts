/**
 * RFC-4180 CSV parser: handles quoted cells, escaped quotes ("") and line
 * breaks inside quoted cells. Returns rows of raw cell strings.
 */
export function parseCSVRows(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQ = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inQ) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++ }
        else inQ = false
      } else cell += c
      continue
    }
    if (c === '"') inQ = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

/** Parse CSV into objects keyed by the (trimmed) header text. */
export function parseCSV(text: string): Record<string, string>[] {
  const rows = parseCSVRows(text)
  if (!rows.length) return []
  const headers = rows[0].map((h) => h.trim())
  return rows.slice(1).map((vals) => {
    const o: Record<string, string> = {}
    headers.forEach((h, i) => { o[h] = (vals[i] ?? '').trim() })
    return o
  })
}

/** Number from a sheet cell: "  9,600.00 " → 9600, "-" → 0. */
export function num(v: string | undefined | null): number {
  if (!v || v === '-' || v === '–') return 0
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''))
  return isNaN(n) ? 0 : n
}

/** Percentage cell: "45%" → 45, "0.45" → 45, "45" → 45. */
export function pctCell(v: string | undefined | null): number {
  if (!v) return 0
  const s = String(v).trim()
  if (s.endsWith('%')) return parseFloat(s) || 0
  const n = parseFloat(s) || 0
  return n > 0 && n <= 1 ? Math.round(n * 100) : Math.round(n)
}

/** First matching column by exact name, in order. */
export function col(row: Record<string, string>, ...names: string[]): string {
  for (const n of names) {
    const v = row[n]
    if (v !== undefined && v !== '') return v
  }
  return ''
}

/** Column whose header contains all the given lowercase fragments (headers drift over time). */
export function fuzzyCol(row: Record<string, string>, fragments: string[]): string {
  const k = Object.keys(row).find((h) => {
    const hl = h.toLowerCase()
    return fragments.every((f) => hl.includes(f))
  })
  return k ? row[k] : ''
}
