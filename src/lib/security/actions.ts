'use server'

import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { requireSignedIn } from '@/lib/auth/require-portal'
import { createClient } from '@/lib/supabase/server'
import { cleanCode, type SignIn } from './logic'
import { decideReport, endSignIn, logMyAction, myRecordReports, reportMistake, setSwitch, signIns, verifyAudit, adminRecordReports, adminSwitches } from './store'
import { forgetSwitches } from './switches'
import { REPORT_ABOUT, type RecordReport, type ReportError, type ServiceSwitch } from './logic'

/** Sign-ins and two-step sign-in. Each action works on the signed-in person's own account only. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function endSignInAction(id: string): Promise<SignIn[] | null> {
  await requireSignedIn()
  if (!UUID.test(id) || !(await endSignIn(id))) return null
  return signIns()
}

export async function signOutOthersAction(): Promise<SignIn[] | null> {
  const session = await requireSignedIn()
  if (session.isDemo) return null
  const supabase = await createClient()
  if (!supabase) return null
  // Logged first: if the history cannot be written, nothing happens (fail-safe).
  if (!(await logMyAction('signed_out_others'))) return null
  const { error } = await supabase.auth.signOut({ scope: 'others' })
  return error ? null : signIns()
}

export async function signOutEverywhereAction(): Promise<void> {
  const session = await requireSignedIn()
  const supabase = await createClient()
  if (supabase && !session.isDemo) {
    await logMyAction('signed_out_everywhere')
    await supabase.auth.signOut({ scope: 'global' })
  } else {
    await supabase?.auth.signOut()
  }
  redirect('/sign-in')
}

/** The page went 2 hours without use: sign out here and say why. */
export async function idleSignOutAction(): Promise<void> {
  const supabase = await createClient()
  await supabase?.auth.signOut()
  redirect('/sign-in?idle=1')
}

export type TwoStepStart = { ok: true; factorId: string; qr: string; secret: string } | { ok: false; error: 'demo' | 'failed' }

/** Step 1 of turning on two-step sign-in: a new authenticator key, shown as a QR code and as text. */
export async function startTwoStepAction(): Promise<TwoStepStart> {
  const session = await getSession()
  if (!session) redirect('/sign-in')
  if (session.isDemo) return { ok: false, error: 'demo' }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: 'failed' }
  // An earlier try that was never confirmed would block a new one; remove it first.
  const { data: list } = await supabase.auth.mfa.listFactors()
  for (const f of list?.all ?? []) {
    if (f.factor_type === 'totp' && f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `BiLuna ${new Date().toISOString().slice(0, 16)}` })
  if (error || !data || data.type !== 'totp') return { ok: false, error: 'failed' }
  return { ok: true, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

export type CodeResult = { ok: true } | { ok: false; error: 'wrong' | 'failed' }

/** Step 2: the first code from the app proves it is set up; from then on two-step sign-in is on. */
export async function confirmTwoStepAction(factorId: string, code: string): Promise<CodeResult> {
  const session = await getSession()
  if (!session || session.isDemo) return { ok: false, error: 'failed' }
  const c = cleanCode(code)
  if (!c || !UUID.test(factorId)) return { ok: false, error: 'wrong' }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: 'failed' }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: c })
  if (error) return { ok: false, error: error.status === 422 || error.code === 'mfa_verification_failed' ? 'wrong' : 'failed' }
  await logMyAction('two_step_on')
  return { ok: true }
}

/** The code asked for after the password, on an account with two-step sign-in on. */
export async function verifyTwoStepAction(code: string): Promise<CodeResult> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'failed' }
  const c = cleanCode(code)
  if (!c) return { ok: false, error: 'wrong' }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: 'failed' }
  const { data: list } = await supabase.auth.mfa.listFactors()
  const factor = (list?.totp ?? []).find((f) => f.status === 'verified')
  if (!factor) return { ok: false, error: 'failed' }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: c })
  if (error) return { ok: false, error: error.status === 422 || error.code === 'mfa_verification_failed' ? 'wrong' : 'failed' }
  return { ok: true }
}

/** Turning it off needs a sign-in that already gave its code (the auth server refuses otherwise). */
export async function turnOffTwoStepAction(): Promise<CodeResult> {
  const session = await requireSignedIn()
  if (session.isDemo) return { ok: false, error: 'failed' }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: 'failed' }
  const { data: list } = await supabase.auth.mfa.listFactors()
  for (const f of list?.totp ?? []) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id })
    if (error) return { ok: false, error: 'failed' }
  }
  await logMyAction('two_step_off')
  return { ok: true }
}

/** The owner's check of the whole audit log. */
export async function verifyAuditAction(): Promise<{ total: number; brokenAt: number | null } | null> {
  await requireSignedIn()
  return verifyAudit()
}

export type ReportResult = { ok: true; reports: RecordReport[] } | { ok: false; error: ReportError }

/** A patient reports a mistake in their record; BiLuna's owner reviews it. */
export async function reportMistakeAction(about: string, details: string): Promise<ReportResult> {
  await requireSignedIn()
  if (!(REPORT_ABOUT as readonly string[]).includes(about)) return { ok: false, error: 'failed' }
  const text = typeof details === 'string' ? details.trim().slice(0, 1001) : ''
  const r = await reportMistake(about, text)
  if (!r.ok) return r
  return { ok: true, reports: await myRecordReports() }
}

/** The owner's decision on a report (the database checks it is the owner, with two-step sign-in). */
export async function decideReportAction(id: string, status: 'fixed' | 'not_changed', note: string): Promise<RecordReport[] | null> {
  await requireSignedIn()
  if (!UUID.test(id) || (status !== 'fixed' && status !== 'not_changed')) return null
  if (!(await decideReport(id, status, typeof note === 'string' ? note.trim().slice(0, 500) : ''))) return null
  return adminRecordReports()
}

/** The owner suspends or resumes an outside service. */
export async function setSwitchAction(service: string, suspended: boolean, reason: string): Promise<ServiceSwitch[] | null> {
  await requireSignedIn()
  if (!(await setSwitch(service, suspended === true, typeof reason === 'string' ? reason.trim().slice(0, 300) : ''))) return null
  forgetSwitches()
  return adminSwitches()
}
