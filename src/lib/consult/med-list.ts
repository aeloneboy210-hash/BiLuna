import type { Medicine } from '@/lib/medicine/logic'

/**
 * The patient's medicine list as attached to a shared summary: a dated snapshot of their current medicines, exactly
 * as they entered them. The doctor sees it only while the summary is shared with them, like the rest of it.
 */
export type SharedMedicine = { name: string; strength: string; ingredient: string; instructions: string; times: string[]; since: string }

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** The current medicines (not stopped by `day`) as a snapshot to attach. */
export function medicineSnapshot(medicines: Medicine[], day: string): SharedMedicine[] {
  return medicines
    .filter((m) => m.stoppedOn === null || m.stoppedOn > day)
    .slice(0, 30)
    .map((m) => ({
      name: m.name,
      strength: m.strength,
      ingredient: m.ingredient,
      instructions: m.instructions,
      times: m.times.slice(0, 6),
      since: m.startedOn,
    }))
}

/** Reads a stored snapshot back safely: wrong shapes are dropped and text is cut to size. */
export function cleanMedicineList(v: unknown): SharedMedicine[] {
  if (!Array.isArray(v)) return []
  return v
    .slice(0, 30)
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      name: s(x.name, 80),
      strength: s(x.strength, 40),
      ingredient: s(x.ingredient, 80),
      instructions: s(x.instructions, 300),
      times: Array.isArray(x.times) ? x.times.filter((t): t is string => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)).slice(0, 6) : [],
      since: /^\d{4}-\d{2}-\d{2}$/.test(s(x.since, 10)) ? s(x.since, 10) : '',
    }))
    .filter((m) => m.name)
}
