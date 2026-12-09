/**
 * Choosing a doctor to share with, and the patient's access history. Pure rules, shared by the store and its tests.
 * Doctors are listed by name only: BiLuna never ranks doctors or calls one "the best".
 */
import { SPECIALTIES } from '@/lib/doctor/apply'
import { needsReply, type LastMessage } from './thread'

export type DoctorCard = {
  id: string
  name: string
  specialty: string | null
  workplace: string | null
  languages: ('en' | 'bn')[]
  bio: string | null
}

const byName = new Intl.Collator('en', { sensitivity: 'base' })

/** A to Z by name (capitals ignored); the same name keeps a fixed order. Returns a new list. */
export function sortDoctors(list: readonly DoctorCard[]): DoctorCard[] {
  return [...list].sort((a, b) => byName.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

export function filterBySpecialty(list: readonly DoctorCard[], specialty: string): DoctorCard[] {
  return specialty === 'all' ? [...list] : list.filter((d) => d.specialty === specialty)
}

/** The specialties that have at least one doctor, in the sign-up form's order. */
export function specialtiesIn(list: readonly DoctorCard[]): string[] {
  const present = new Set(list.map((d) => d.specialty))
  return SPECIALTIES.filter((s) => present.has(s))
}

export const HISTORY_KINDS = ['shared', 'opened', 'noted', 'stopped'] as const
export type HistoryKind = (typeof HISTORY_KINDS)[number]
export type HistoryLine = { kind: HistoryKind; at: string; doctorName: string | null }

/**
 * The database's record of who did what with one summary, oldest first. A doctor is named only when the patient can
 * still see them (an approved doctor); otherwise the line says "a doctor" on screen.
 */
export function historyLines(
  events: readonly { kind: string; at: string; doctorId: string | null }[],
  names: ReadonlyMap<string, string>,
): HistoryLine[] {
  return events
    .filter((e): e is { kind: HistoryKind; at: string; doctorId: string | null } => (HISTORY_KINDS as readonly string[]).includes(e.kind))
    .map((e) => ({ kind: e.kind, at: e.at, doctorName: (e.doctorId && names.get(e.doctorId)) || null }))
    .sort((a, b) => a.at.localeCompare(b.at))
}

/** The doctor home's two tabs. */
export type DoctorTab = 'new' | 'answered'

export function parseTab(v: string | string[] | undefined): DoctorTab {
  return [v].flat()[0] === 'answered' ? 'answered' : 'new'
}

/**
 * New: waiting for the doctor (nobody has written yet, or the patient wrote last), newest activity first.
 * Answered: the doctor wrote last, most recent first.
 */
export function splitShared<T extends { sharedAt: string; last: LastMessage }>(list: readonly T[]): { fresh: T[]; answered: T[] } {
  const activity = (s: T) => s.last?.at ?? s.sharedAt
  const fresh = list.filter((s) => needsReply(s.last)).sort((a, b) => activity(b).localeCompare(activity(a)))
  const answered = list.filter((s) => !needsReply(s.last)).sort((a, b) => activity(b).localeCompare(activity(a)))
  return { fresh, answered }
}
