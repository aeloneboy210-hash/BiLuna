import 'server-only'
import type { Lang } from '@/lib/i18n/lang'
import { db } from '@/lib/health/chat-store'
import { historyLines, sortDoctors, type DoctorCard, type HistoryLine } from './doctors'
import { cleanReview, noteIsOlder } from './review'
import { EMPTY_SUMMARY, type SummaryContent } from './summary'

/** A doctor's note on a shared summary. Written by the doctor, never by BiLuna. */
/** older: the patient changed the summary after the doctor wrote this note. */
export type Review = { body: string; updatedAt: string; older: boolean }

/** What the patient sees for a chat's summary: the content, and whether (and since when) a doctor has it. */
export type PatientSummary = {
  id: string
  lang: Lang
  content: SummaryContent
  createdAt: string
  sharedAt: string | null
  /** The doctor it is shared with right now (one at a time), or null. */
  doctorId: string | null
  doctorName: string | null
  /** The doctor's note, if one arrived. The patient keeps it even after stopping the share. */
  review: (Review & { doctorName: string }) | null
  /** Who did what with this summary: shared, opened, wrote a note, sharing stopped. Written by the database. */
  history: HistoryLine[]
}

/** What the doctor sees: only summaries shared with them and still shared. */
export type SharedSummary = {
  id: string
  patientName: string
  lang: Lang
  content: SummaryContent
  sharedAt: string
  /** This doctor's own note on the summary, if written. */
  review: Review | null
}

const asContent = (v: unknown): SummaryContent => ({ ...EMPTY_SUMMARY, ...(v && typeof v === 'object' ? (v as object) : {}) })

/** The signed-in person's id. Every "my ..." query says so explicitly: a doctor also has a patient side. */
async function myId(supabase: Awaited<ReturnType<typeof db>>): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

/** Names of doctors the patient can still see (approved ones). Anyone else stays unnamed. */
async function doctorNames(supabase: Awaited<ReturnType<typeof db>>, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))]
  if (!wanted.length) return new Map()
  const { data } = await supabase.from('profiles').select('id, display_name').eq('role', 'doctor').in('id', wanted)
  return new Map((data ?? []).map((r) => [r.id as string, String(r.display_name)]))
}

const asLangs = (v: unknown): ('en' | 'bn')[] => (Array.isArray(v) ? v.filter((l): l is 'en' | 'bn' => l === 'en' || l === 'bn') : [])

/**
 * The doctors this person can share with, A to Z. The database shows only approved doctors on the same side
 * (the demo doctor to demo accounts, checked doctors to real accounts), and never the person themselves.
 */
export async function doctorsToShareWith(): Promise<DoctorCard[]> {
  const supabase = await db()
  const me = await myId(supabase)
  const { data: people } = await supabase.from('profiles').select('id, display_name').eq('role', 'doctor')
  const others = (people ?? []).filter((p) => p.id !== me)
  if (!others.length) return []
  const { data: details } = await supabase
    .from('doctor_details')
    .select('doctor_id, specialty, workplace, languages, bio')
    .in(
      'doctor_id',
      others.map((p) => p.id),
    )
  const detailOf = new Map((details ?? []).map((d) => [d.doctor_id as string, d]))
  return sortDoctors(
    others.map((p) => {
      const d = detailOf.get(p.id as string)
      return {
        id: p.id as string,
        name: String(p.display_name),
        specialty: d?.specialty ? String(d.specialty) : null,
        workplace: d?.workplace ? String(d.workplace) : null,
        languages: asLangs(d?.languages),
        bio: d?.bio ? String(d.bio) : null,
      }
    }),
  )
}

export async function summaryForConversation(conversationId: string): Promise<PatientSummary | null> {
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return null
  const { data } = await supabase
    .from('consult_summaries')
    .select('id, lang, content, created_at, updated_at')
    .eq('conversation_id', conversationId)
    .eq('patient_id', me)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!data) return null
  const [{ data: share }, { data: review }, { data: events }] = await Promise.all([
    supabase
      .from('summary_shares')
      .select('doctor_id, shared_at')
      .eq('summary_id', data.id)
      .eq('patient_id', me)
      .is('revoked_at', null)
      .order('shared_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('summary_reviews')
      .select('doctor_id, body, updated_at')
      .eq('summary_id', data.id)
      .eq('patient_id', me)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('share_events').select('kind, at, doctor_id').eq('summary_id', data.id).eq('patient_id', me).order('at'),
  ])
  const names = await doctorNames(supabase, [share?.doctor_id, review?.doctor_id, ...(events ?? []).map((e) => e.doctor_id)])
  return {
    id: data.id as string,
    lang: data.lang as Lang,
    content: asContent(data.content),
    createdAt: data.created_at as string,
    sharedAt: (share?.shared_at as string | undefined) ?? null,
    doctorId: (share?.doctor_id as string | undefined) ?? null,
    doctorName: share ? (names.get(share.doctor_id as string) ?? null) : null,
    review: review
      ? {
          body: String(review.body),
          updatedAt: review.updated_at as string,
          older: noteIsOlder(review.updated_at as string, data.updated_at as string),
          doctorName: names.get(review.doctor_id as string) ?? '',
        }
      : null,
    history: historyLines(
      (events ?? []).map((e) => ({ kind: String(e.kind), at: e.at as string, doctorId: (e.doctor_id as string | null) ?? null })),
      names,
    ),
  }
}

/**
 * Saves the summary for a chat. A chat keeps one summary: making it again updates it (and keeps the
 * patient's note and any share), so the doctor always sees the latest version.
 */
export async function saveSummary(input: {
  conversationId: string
  patientName: string
  lang: Lang
  content: SummaryContent
}): Promise<string | null> {
  const supabase = await db()
  const { data: existing } = await supabase
    .from('consult_summaries')
    .select('id, content')
    .eq('conversation_id', input.conversationId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (existing) {
    const content = { ...input.content, note: asContent(existing.content).note }
    const { error } = await supabase
      .from('consult_summaries')
      .update({ content, lang: input.lang, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
    return error ? null : (existing.id as string)
  }
  const { data, error } = await supabase
    .from('consult_summaries')
    .insert({
      conversation_id: input.conversationId,
      patient_name: input.patientName.slice(0, 80),
      lang: input.lang,
      content: input.content,
    })
    .select('id')
    .single()
  return error ? null : (data.id as string)
}

export async function saveNote(summaryId: string, note: string): Promise<boolean> {
  const supabase = await db()
  const { data } = await supabase.from('consult_summaries').select('content').eq('id', summaryId).maybeSingle()
  if (!data) return false
  const content = { ...asContent(data.content), note: note.trim().slice(0, 500) }
  const { error } = await supabase.from('consult_summaries').update({ content, updated_at: new Date().toISOString() }).eq('id', summaryId)
  return !error
}

/**
 * Shares the summary with the doctor the patient chose. One doctor at a time: a share with someone else stops first.
 * The database checks again that it is the patient's own summary and an approved doctor on their side.
 */
export async function shareSummary(summaryId: string, doctorId: string): Promise<boolean> {
  if (!(await doctorsToShareWith()).some((d) => d.id === doctorId)) return false
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return false
  const { error: stopError } = await supabase
    .from('summary_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('summary_id', summaryId)
    .eq('patient_id', me)
    .neq('doctor_id', doctorId)
    .is('revoked_at', null)
  if (stopError) return false
  const { error } = await supabase.from('summary_shares').insert({ summary_id: summaryId, doctor_id: doctorId })
  return !error || error.code === '23505'
}

/** Stops every live share of the summary. The doctor loses access at once (the database enforces it). */
export async function stopSharing(summaryId: string): Promise<boolean> {
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return false
  const { error } = await supabase
    .from('summary_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('summary_id', summaryId)
    .eq('patient_id', me)
    .is('revoked_at', null)
  return !error
}

export async function sharedWithMe(): Promise<SharedSummary[]> {
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return []
  // Only shares made TO this doctor: their own patient-side shares (My health) are not "shared with me".
  const { data: shares } = await supabase
    .from('summary_shares')
    .select('summary_id, shared_at')
    .eq('doctor_id', me)
    .is('revoked_at', null)
    .order('shared_at', { ascending: false })
  if (!shares?.length) return []
  const { data: rows } = await supabase
    .from('consult_summaries')
    .select('id, patient_name, lang, content, updated_at')
    .in(
      'id',
      shares.map((s) => s.summary_id),
    )
  const byId = new Map((rows ?? []).map((r) => [r.id as string, r]))
  // The database returns only this doctor's own notes, and only on summaries still shared.
  const { data: reviews } = await supabase.from('summary_reviews').select('summary_id, body, updated_at').eq('doctor_id', me)
  const reviewOf = new Map(
    (reviews ?? []).map((r) => [
      r.summary_id as string,
      {
        body: String(r.body),
        updatedAt: r.updated_at as string,
        older: noteIsOlder(r.updated_at as string, byId.get(r.summary_id as string)?.updated_at as string | undefined),
      },
    ]),
  )
  return shares.flatMap((s) => {
    const r = byId.get(s.summary_id as string)
    return r
      ? [
          {
            id: r.id as string,
            patientName: String(r.patient_name),
            lang: r.lang as Lang,
            content: asContent(r.content),
            sharedAt: s.shared_at as string,
            review: reviewOf.get(r.id as string) ?? null,
          },
        ]
      : []
  })
}

export async function sharedSummary(id: string): Promise<SharedSummary | null> {
  const found = (await sharedWithMe()).find((s) => s.id === id) ?? null
  if (found) {
    // The patient's "Who has seen this" shows when the doctor opened it. The database writes the line (at most once
    // every 30 minutes per doctor); a failure here must never stop the doctor reading the summary.
    await (await db()).rpc('record_summary_opened', { sid: id }).then(
      () => undefined,
      () => undefined,
    )
  }
  return found
}

/**
 * The doctor writes or edits their note on a shared summary. The database refuses it once the patient
 * stops sharing, and fills in which patient it belongs to from the summary itself.
 */
export async function saveReview(summaryId: string, body: unknown): Promise<Review | null> {
  const text = cleanReview(body)
  if (!text) return null
  const supabase = await db()
  const now = new Date().toISOString()
  const { data: updated } = await supabase
    .from('summary_reviews')
    .update({ body: text, updated_at: now })
    .eq('summary_id', summaryId)
    .select('body, updated_at')
    .maybeSingle()
  if (updated) return { body: String(updated.body), updatedAt: updated.updated_at as string, older: false }
  const { data, error } = await supabase
    .from('summary_reviews')
    .insert({ summary_id: summaryId, body: text })
    .select('body, updated_at')
    .single()
  return error ? null : { body: String(data.body), updatedAt: data.updated_at as string, older: false }
}

/** For the patient's home page: every doctor's note on their summaries, newest first. */
export type DoctorNote = {
  summaryId: string
  conversationId: string | null
  concern: string
  review: Review & { doctorName: string }
}

export async function doctorNotesForMe(): Promise<DoctorNote[]> {
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return []
  // Notes on this person's own summaries only (a doctor's notes to their patients are not "for me").
  const { data: reviews } = await supabase
    .from('summary_reviews')
    .select('summary_id, doctor_id, body, updated_at')
    .eq('patient_id', me)
    .order('updated_at', { ascending: false })
    .limit(10)
  if (!reviews?.length) return []
  const { data: rows } = await supabase
    .from('consult_summaries')
    .select('id, conversation_id, content, updated_at')
    .in(
      'id',
      reviews.map((r) => r.summary_id),
    )
  const byId = new Map((rows ?? []).map((r) => [r.id as string, r]))
  const names = await doctorNames(
    supabase,
    reviews.map((r) => r.doctor_id as string),
  )
  return reviews.flatMap((r) => {
    const s = byId.get(r.summary_id as string)
    return s
      ? [
          {
            summaryId: s.id as string,
            conversationId: (s.conversation_id as string | null) ?? null,
            concern: asContent(s.content).concern,
            review: {
              body: String(r.body),
              updatedAt: r.updated_at as string,
              older: noteIsOlder(r.updated_at as string, s.updated_at as string),
              doctorName: names.get(r.doctor_id as string) ?? '',
            },
          },
        ]
      : []
  })
}
