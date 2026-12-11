import type { Purchase } from './costs'
import type { DoseLog, Medicine, MedicineInput } from './logic'

/**
 * Backup: one file with the medicine list, dose records and purchases, made in the browser from what the page
 * already shows. Restore brings back the medicine list only (doses and purchases stay in the file as a record),
 * skipping medicines already in the list. Everything read back is checked like a typed entry.
 */

export const BACKUP_KIND = 'biluna-medicine-backup'

export function makeBackup(medicines: Medicine[], logs: DoseLog[], purchases: Purchase[], exportedAt: string) {
  const byId = new Map(medicines.map((m) => [m.id, m.name]))
  return {
    kind: BACKUP_KIND,
    version: 1,
    exportedAt,
    note: 'Made by BiLuna from what you entered. Doses and prices are as you recorded them. Not medical advice.',
    medicines: medicines.map((m) => ({
      name: m.name,
      ingredient: m.ingredient,
      strength: m.strength,
      instructions: m.instructions,
      times: m.times,
      unitsPerDose: m.unitsPerDose,
      quantity: m.quantity,
      prescribedBy: m.prescribedBy,
      startedOn: m.startedOn,
      stoppedOn: m.stoppedOn,
    })),
    doses: logs.map((l) => ({ medicine: byId.get(l.medicineId) ?? '', day: l.day, time: l.slot, status: l.status })),
    purchases: purchases.map((p) => ({
      item: p.item,
      boughtOn: p.boughtOn,
      quantity: p.quantity,
      price: p.price,
      pharmacy: p.pharmacy,
    })),
  }
}

export type Restorable = MedicineInput & { stopped: boolean }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const str = (v: unknown, max: number): string | null => (typeof v === 'string' ? (v.trim().length <= max ? v.trim() : null) : v == null ? '' : null)

/** Reads a backup file. Returns the medicines that pass every check, or null if it is not a BiLuna backup. */
export function readBackup(text: string): Restorable[] | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object' || (data as { kind?: unknown }).kind !== BACKUP_KIND) return null
  const list = (data as { medicines?: unknown }).medicines
  if (!Array.isArray(list)) return null

  const out: Restorable[] = []
  for (const raw of list.slice(0, 30)) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const name = str(r.name, 80)
    const ingredient = str(r.ingredient, 80)
    const strength = str(r.strength, 40)
    const instructions = str(r.instructions, 300)
    const prescribedBy = str(r.prescribedBy, 80)
    if (!name || ingredient === null || strength === null || instructions === null || prescribedBy === null) continue
    const times = Array.isArray(r.times) ? r.times.filter((t): t is string => typeof t === 'string' && TIME.test(t)) : []
    if (times.length > 6) continue
    const units = typeof r.unitsPerDose === 'number' && r.unitsPerDose > 0 && r.unitsPerDose <= 50 ? r.unitsPerDose : 1
    const quantity = typeof r.quantity === 'number' && r.quantity >= 0 && r.quantity <= 10000 ? r.quantity : null
    out.push({
      name,
      ingredient,
      strength,
      instructions,
      times: [...new Set(times)].sort(),
      unitsPerDose: units,
      quantity,
      prescribedBy,
      stopped: typeof r.stoppedOn === 'string' && r.stoppedOn !== '',
    })
  }
  return out
}

/** The medicines from a backup that are not already in the list (same name and strength, case ignored). */
export function newFromBackup(current: Medicine[], restorable: Restorable[]): Restorable[] {
  const key = (m: { name: string; strength: string }) => `${m.name.toLowerCase().trim()}|${m.strength.toLowerCase().trim()}`
  const have = new Set(current.map(key))
  const seen = new Set<string>()
  return restorable.filter((r) => {
    const k = key(r)
    if (have.has(k) || seen.has(k)) return false
    seen.add(k)
    return true
  })
}
