/** Privacy and security helpers that need no database: device names, the order of what BiLuna keeps. Pure. */

export const SUMMARY_KINDS = [
  'chats',
  'messages',
  'health_profile',
  'summaries',
  'active_shares',
  'medicines',
  'dose_records',
  'purchases',
  'helpers',
  'pharmacist_questions',
  'pharmacy_requests',
  'research_projects',
  'research_items',
  'history_entries',
] as const
export type SummaryKind = (typeof SUMMARY_KINDS)[number]

export type HistoryEntry = { at: string; action: string; role: string; name: string | null; byMe: boolean }
export type SignIn = { id: string; signedInAt: string; lastActive: string; device: string; network: string | null; twoStep: boolean; current: boolean }
export type AuditRow = {
  id: number
  at: string
  role: string
  action: string
  objectType: string | null
  objectId: string | null
  subjectName: string | null
  actorName: string | null
  detail: Record<string, unknown> | null
}

export const REPORT_ABOUT = ['doctor_note', 'pharmacist_answer', 'pharmacy_answer', 'medicine', 'health_profile', 'chat', 'other'] as const
export type ReportAbout = (typeof REPORT_ABOUT)[number]
export type RecordReport = {
  id: string
  about: ReportAbout
  details: string
  status: 'open' | 'fixed' | 'not_changed'
  ownerNote: string | null
  createdAt: string
  decidedAt: string | null
  patientName?: string | null
  bilunaId?: string | null
}
export type ServiceSwitch = { service: string; suspended: boolean; reason: string | null; changedAt: string | null }
export type ReportError = 'badDetails' | 'limit' | 'demo' | 'failed'

/** A database refusal code from a report, as a dictionary key. */
export function reportError(message: string): ReportError {
  if (message.includes('bad_details')) return 'badDetails'
  if (message.includes('limit')) return 'limit'
  if (message.includes('demo_account')) return 'demo'
  return 'failed'
}

/** "Chrome on Android" from a browser's user-agent text; "Unknown device" when it says nothing useful. */
export function describeDevice(ua: string): string {
  const s = ua || ''
  const os = /Android/i.test(s)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(s)
      ? 'iPhone/iPad'
      : /Windows/i.test(s)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(s)
          ? 'Mac'
          : /Linux/i.test(s)
            ? 'Linux'
            : null
  const browser = /Edg\//.test(s)
    ? 'Edge'
    : /OPR\/|Opera/.test(s)
      ? 'Opera'
      : /SamsungBrowser/.test(s)
        ? 'Samsung Internet'
        : /Firefox\//.test(s)
          ? 'Firefox'
          : /Chrome\//.test(s)
            ? 'Chrome'
            : /Safari\//.test(s)
              ? 'Safari'
              : null
  if (browser && os) return `${browser} · ${os}`
  return browser ?? os ?? 'Unknown device'
}

/** A 6-digit code from an authenticator app, spaces and Bangla digits allowed; null otherwise. */
export function cleanCode(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const digits = v.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\s+/g, '')
  return /^\d{6}$/.test(digits) ? digits : null
}

/** How long a signed-in page may sit untouched before BiLuna signs the person out. */
export const IDLE_LIMIT_MS = 2 * 60 * 60 * 1000

/** The account actions a person may add to their own history (the database refuses any other). */
export const MY_ACTIONS = ['data_downloaded', 'signed_out_everywhere', 'signed_out_others', 'two_step_on', 'two_step_off', 'account_deleted'] as const
export type MyAction = (typeof MY_ACTIONS)[number]
