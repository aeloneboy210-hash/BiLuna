'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireSignedIn } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { createClient } from '@/lib/supabase/server'
import { applicationError, parseApplication } from './apply'
import { parseProfileEdit, profileError } from './profile'
import { parseDecision } from './review'

export type ApplyState = { error: string | null }

/** "Send for checking": the details go to the database, which checks them again and marks the account a doctor. */
export async function applyAsDoctor(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const { dict } = await getDict()
  const t = dict.joinDoctor
  const session = await requireSignedIn()
  if (session.isDemo) return { error: t.demoAccount }
  const parsed = parseApplication(formData)
  if (!parsed.ok) return { error: t[parsed.error] }
  const supabase = await createClient()
  if (!supabase) return { error: t.failed }
  const { specialty, bmdc, workplace, languages } = parsed.value
  const { error } = await supabase.rpc('apply_as_doctor', {
    p_specialty: specialty,
    p_bmdc: bmdc,
    p_workplace: workplace,
    p_languages: languages,
  })
  if (error) return { error: t[applicationError(error.message)] }
  redirect('/doctor')
}

export type DecisionState = { error: string | null }

/** The owner's Approve or Reject. Only the admin account gets past the database. */
export async function decideDoctor(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  const { dict } = await getDict()
  const t = dict.admin
  await requireSignedIn()
  const parsed = parseDecision(formData)
  if (!parsed.ok) return { error: t[parsed.error] }
  const supabase = await createClient()
  if (!supabase) return { error: t.failed }
  const { error } = await supabase.rpc('review_doctor', {
    p_doctor: parsed.value.doctor,
    p_decision: parsed.value.decision,
    p_reason: parsed.value.reason,
  })
  if (error) return { error: error.message === 'reason_needed' ? t.reasonNeeded : t.failed }
  revalidatePath('/admin')
  return { error: null }
}

export type ProfileState = { error: string | null; saved: boolean }

/** A doctor saves their own workplace, languages and "about me". The database lets them change only their own row. */
export async function updateDoctorProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const { dict } = await getDict()
  const t = dict.doctor.profile
  const session = await requireSignedIn()
  if (session.role !== 'doctor' || session.isDemo) return { error: t.failed, saved: false }
  const parsed = parseProfileEdit(formData)
  if (!parsed.ok) return { error: t[parsed.error], saved: false }
  const supabase = await createClient()
  if (!supabase) return { error: t.failed, saved: false }
  const { error } = await supabase.rpc('update_my_doctor_profile', {
    p_workplace: parsed.value.workplace,
    p_languages: parsed.value.languages,
    p_bio: parsed.value.bio,
  })
  if (error) return { error: t[profileError(error.message)], saved: false }
  revalidatePath('/doctor')
  return { error: null, saved: true }
}
