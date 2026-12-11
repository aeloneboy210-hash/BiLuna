import type { DoseStatus } from './logic'

/**
 * Offline use: dose taps made without internet wait on this phone and are sent when it is back online.
 * The queue lives in this browser only. Signing out clears it, together with the saved copy of the page.
 */
export const QUEUE_KEY = 'biluna.medicine.queue'
export const OFFLINE_CACHE = 'biluna-medicine-v1'

export type QueuedDose = { medicineId: string; day: string; slot: string; status: DoseStatus; at: number }

/** Adds a tap; a later tap on the same dose replaces the earlier one. At most 200 waiting taps. */
export function enqueue(queue: QueuedDose[], dose: QueuedDose): QueuedDose[] {
  const rest = queue.filter((q) => !(q.medicineId === dose.medicineId && q.day === dose.day && q.slot === dose.slot))
  return [...rest, dose].slice(-200)
}

/** Reads the stored queue safely; anything malformed is dropped. */
export function parseQueue(raw: string | null): QueuedDose[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return v.filter(
      (q): q is QueuedDose =>
        !!q &&
        typeof q.medicineId === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(q.day) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(q.slot) &&
        ['taken', 'missed', 'skipped', 'later'].includes(q.status) &&
        typeof q.at === 'number',
    )
  } catch {
    return []
  }
}

/** A saved copy of the page from an earlier day must not record taps for today on the wrong day. */
export const canQueue = (pageDay: string, today: string) => pageDay === today
