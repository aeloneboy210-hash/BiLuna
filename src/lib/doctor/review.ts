/** The owner's check of a doctor: the form's rules (review_doctor in the database checks again). */

/** BMDC's own search page for registered doctors (it asks for a captcha, so it is opened by hand). */
export const BMDC_SEARCH_URL = 'https://www.bmdc.org.bd/search-mats'

export type Decision = { doctor: string; decision: 'approved' | 'rejected'; reason: string | null }
export type DecisionError = 'reasonNeeded' | 'reasonTooLong' | 'failed'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseDecision(form: FormData): { ok: true; value: Decision } | { ok: false; error: DecisionError } {
  const doctor = String(form.get('doctor') ?? '')
  const decision = String(form.get('decision') ?? '')
  if (!UUID.test(doctor) || (decision !== 'approved' && decision !== 'rejected')) return { ok: false, error: 'failed' }
  const reason =
    String(form.get('reason') ?? '')
      .replace(/\s+/g, ' ')
      .trim() || null
  if (reason && reason.length > 300) return { ok: false, error: 'reasonTooLong' }
  if (decision === 'rejected' && !reason) return { ok: false, error: 'reasonNeeded' }
  return { ok: true, value: { doctor, decision, reason } }
}
