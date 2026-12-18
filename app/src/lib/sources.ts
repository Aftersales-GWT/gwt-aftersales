import type { SourceKey } from './types'

export interface SheetSource {
  key: SourceKey
  label: string
  /** Where to fix the data — shown in warnings. */
  sheet: string
  url: string
  /** Columns the app reads. A missing one is reported as a data warning. */
  required: string[]
}

export const SOURCES: Record<SourceKey, SheetSource> = {
  invoices: {
    key: 'invoices',
    label: 'Invoices & Payments',
    sheet: 'AS_Invoice sheet',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQifc18SjaVhxuUobm3YKmjPZSLIY84KBn9olAvDwSeU9Ij1gfnR0T3ZXIOaScMAJguM1jgyYEAM9FI/pub?gid=1506445163&single=true&output=csv',
    required: [
      'Client Name', 'Group', 'Invoice #', 'Invoice Date', 'Invoice Amount', 'Invoice Plan Date',
      'Invoice Plan + TAX', 'Payment Due Date', 'Payment Date', 'Amount Paid', 'Payment Due',
      'Payment Status', 'Credit Days',
    ],
  },
  sales: {
    key: 'sales',
    label: 'Sales Orders',
    sheet: 'AS_Sales sheet → Sales tab',
    url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQm2xv8LInfyitwBt14bUtQBPSnKzoJRcns5umht6oEmC_X7StX5_9D06pqurpBWjNe6Yc6nHQRYZmd/pub?gid=412702087&single=true&output=csv',
    required: [
      'Client Name', 'Description', 'Group', 'Hierarchy', 'Status', 'Project', 'Sales Year',
      'Start Date', 'End Date', 'Sale Order Value', 'Actual Completion Date', 'Job Completion %', 'Challenges',
    ],
  },
  site: {
    key: 'site',
    label: 'Site Report',
    sheet: 'Site Report sheet',
    url: 'https://docs.google.com/spreadsheets/d/1u1n1HZEGMcv0QIgumR1kuj_cUtDQ-dez6erEjhAeqeA/export?format=csv&gid=1264035629',
    required: [],
  },
  pipeline: {
    key: 'pipeline',
    label: 'Order Pipeline',
    sheet: 'Pipeline tab (Site Report workbook)',
    url: 'https://docs.google.com/spreadsheets/d/1u1n1HZEGMcv0QIgumR1kuj_cUtDQ-dez6erEjhAeqeA/export?format=csv&gid=2000275936',
    required: ['Client', 'Quotation/Job #', 'Scope of Work', 'Amount', 'Status'],
  },
}

/** Candidate URLs, tried in order: direct first, then public CORS proxies. */
export function candidateUrls(url: string): { via: string; url: string }[] {
  const bust = (u: string) => u + (u.includes('?') ? '&' : '?') + 't=' + Date.now()
  return [
    { via: 'Google Sheets (direct)', url: bust(url) },
    { via: 'codetabs proxy', url: 'https://api.codetabs.com/v1/proxy?quest=' + url },
    { via: 'allorigins proxy', url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url) },
    { via: 'corsproxy.io', url: 'https://corsproxy.io/?' + encodeURIComponent(url) },
  ]
}

/** Fetch a published sheet as CSV text, trying each route until one returns CSV. */
export async function fetchSheet(url: string): Promise<{ text: string; via: string }> {
  const errors: string[] = []
  for (const c of candidateUrls(url)) {
    try {
      const res = await fetch(c.url, { cache: 'no-store', redirect: 'follow' })
      if (!res.ok) { errors.push(`${c.via}: HTTP ${res.status}`); continue }
      const text = await res.text()
      const head = text.trim().slice(0, 20).toLowerCase()
      if (text.length < 50) { errors.push(`${c.via}: empty response`); continue }
      if (head.startsWith('<!') || head.startsWith('<html')) { errors.push(`${c.via}: got a web page, not CSV`); continue }
      return { text, via: c.via }
    } catch (e) {
      errors.push(`${c.via}: ${(e as Error).message}`)
    }
  }
  throw new Error(errors.join(' · '))
}
