import type { DoseLog, Medicine, ScheduleRow, Supply } from './logic'

/**
 * The Medicine notification center: what needs attention now, worked out from the person's own list and records.
 * Nothing here is sent anywhere; it is shown on the page (and, if the person allows, as a browser pop-up while
 * BiLuna is open).
 */
export type Notice =
  | { kind: 'due'; name: string; slot: string }
  | { kind: 'missed'; name: string; slot: string }
  | { kind: 'later'; name: string; slot: string }
  | { kind: 'empty'; name: string }
  | { kind: 'low'; name: string; days: number }
  | { kind: 'safety'; count: number }

const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5))

/** A dose counts as due from 30 minutes before its time until an hour after; later than that, unrecorded is "missed?". */
export function notices(schedule: ScheduleRow[], supplies: { name: string; supply: Supply | null }[], concerns: number, nowHm: string): Notice[] {
  const now = minutes(nowHm)
  const out: Notice[] = []
  for (const r of schedule) {
    const at = minutes(r.slot)
    if (r.status === null && at - 30 <= now && now <= at + 60) out.push({ kind: 'due', name: r.name, slot: r.slot })
    else if (r.status === null && now > at + 60) out.push({ kind: 'missed', name: r.name, slot: r.slot })
    else if (r.status === 'later') out.push({ kind: 'later', name: r.name, slot: r.slot })
  }
  for (const { name, supply } of supplies) {
    if (!supply) continue
    if (supply.remaining === 0) out.push({ kind: 'empty', name })
    else if (supply.low && supply.daysLeft !== null) out.push({ kind: 'low', name, days: supply.daysLeft })
  }
  if (concerns > 0) out.push({ kind: 'safety', count: concerns })
  const order: Notice['kind'][] = ['due', 'empty', 'missed', 'later', 'low', 'safety']
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
}

/** The doses still to come today that a browser pop-up could remind about, with minutes from now. */
export function upcomingReminders(schedule: ScheduleRow[], nowHm: string): { name: string; slot: string; inMinutes: number }[] {
  const now = minutes(nowHm)
  return schedule
    .filter((r) => r.status === null && minutes(r.slot) > now)
    .map((r) => ({ name: [r.name, r.strength].filter(Boolean).join(' '), slot: r.slot, inMinutes: minutes(r.slot) - now }))
}

export type Suggestion = { name: string; slot: string; missed: number; later: number }

/**
 * Gentle reminder suggestions: a dose time missed or skipped at least twice, or put off at least three times, in
 * the last 7 days. The page suggests asking the doctor about a time that fits better; BiLuna never moves it.
 */
export function reminderSuggestions(medicines: Medicine[], logs: DoseLog[], fromDay: string): Suggestion[] {
  const out: Suggestion[] = []
  for (const m of medicines) {
    if (m.stoppedOn !== null) continue
    for (const slot of m.times) {
      const mine = logs.filter((l) => l.medicineId === m.id && l.slot === slot && l.day >= fromDay)
      const missed = mine.filter((l) => l.status === 'missed' || l.status === 'skipped').length
      const later = mine.filter((l) => l.status === 'later').length
      if (missed >= 2 || later >= 3) out.push({ name: m.name, slot, missed, later })
    }
  }
  return out.sort((a, b) => b.missed + b.later - (a.missed + a.later))
}
