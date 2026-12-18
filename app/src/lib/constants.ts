export const GROUPS = ['AMC', 'O&M', 'Service', 'Re-Routing', 'Retrofit', 'Trading'] as const
export type Group = (typeof GROUPS)[number]

/**
 * Group colours — validated categorical palette (colour-blind safe in this
 * fixed order). A group always keeps its colour, whatever is filtered.
 */
export const GROUP_COLORS: Record<string, string> = {
  AMC: '#257de0',
  'O&M': '#f47230',
  Service: '#00b894',
  'Re-Routing': '#f2a600',
  Retrofit: '#ee7fac',
  Trading: '#008a17',
}
export const groupColor = (g: string) => GROUP_COLORS[g] ?? '#94a3b8'

/** Status palette — reserved for good / warning / serious / critical. */
export const STATUS = {
  good: '#0aac23',
  warning: '#fbb315',
  serious: '#f18a59',
  critical: '#dc3c3d',
} as const

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Order statuses that count as "active". ('Project ' kept from the original rule set.) */
export const ACTIVE_STATUS = ['In Progress', 'In progress', 'Payment', 'Open', 'To Invoice', 'On hold', 'Project ']

export const CLIENT_GRADES: Record<string, 'A' | 'B' | 'C' | 'D'> = {
  'AL Maha A Luxury Collection Desert Resort & Spa': 'A',
  'H.H The Rulers Court (Nad al Shiba Palace)': 'A',
  'Aljada Developments llc': 'A',
  'Sharjah Chamber of Commerce & Industry': 'B',
  'Emirates National Facilities - Nad Al Shiba & Al Qudra': 'B',
  'Nihon Kohden Middle East (Branch)': 'B',
  'AWR Partners LLC': 'B',
  'Palma Beach Resort-AMC': 'B',
  'EMAAR Hospitality': 'B',
  'Pioneers Oil& Gas': 'B',
  'UAQ Municipality': 'B',
  'Kalba Municipality': 'B',
  'Kalba Municipality-AMC': 'B',
  'National Marine Dredging Company': 'B',
  'SMN Barka Power Company SAOC': 'B',
  'UAQ Properties': 'C',
  'Al Matrooshi': 'C',
  Omas: 'C',
  'Grundfos Gulf Distribution - Legoland': 'C',
  'Ahmad Abdulla Alshaikh Ahmad Al Shaikh- service': 'C',
}
export const gradeOf = (client: string): string => CLIENT_GRADES[client] ?? '–'

/** Normalise the sales sheet's legacy group names. */
export const normGroup = (g: string) => g.replace('RR-Trade', 'Re-Routing').replace('RR-Retrofit', 'Retrofit')
export const inGroup = (rowGroup: string, g: string) => g === 'all' || normGroup(rowGroup) === g || rowGroup === g

/** Free-text cell is "empty" if it only holds a placeholder. */
export const hasText = (v: string | undefined | null) => {
  const c = (v ?? '').trim().toLowerCase()
  return !!c && !['-', '–', '--', 'nan', 'n/a', 'none'].includes(c)
}
