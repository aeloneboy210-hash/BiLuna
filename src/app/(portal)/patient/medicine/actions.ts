'use server'

import { revalidatePath } from 'next/cache'
import { requirePortal } from '@/lib/auth/require-portal'
import { dayBefore, dhakaDay, DOSE_STATUSES, parseMedicineForm, type DoseStatus } from '@/lib/medicine/logic'
import { addMedicine, deleteMedicine, recordDose, setStopped, updateMedicine } from '@/lib/medicine/store'

export type MedicineFormState = { status: 'idle' | 'saved' | 'invalid' | 'limit' | 'failed'; key: number }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLOT = /^([01]\d|2[0-3]):[0-5]\d$/

/** Each action runs as the signed-in person; the database only lets them touch their own medicines. */

export async function saveMedicineAction(prev: MedicineFormState, formData: FormData): Promise<MedicineFormState> {
  await requirePortal('patient')
  const parsed = parseMedicineForm(formData)
  if (!parsed.ok) return { status: 'invalid', key: prev.key }
  const id = formData.get('id')
  let result: 'ok' | 'limit' | 'failed'
  if (typeof id === 'string' && id) {
    if (!UUID.test(id)) return { status: 'failed', key: prev.key }
    result = (await updateMedicine(id, parsed.medicine)) ? 'ok' : 'failed'
  } else {
    result = await addMedicine(parsed.medicine)
  }
  if (result !== 'ok') return { status: result, key: prev.key }
  revalidatePath('/patient/medicine', 'layout')
  return { status: 'saved', key: prev.key + 1 }
}

export async function recordDoseAction(medicineId: string, day: string, slot: string, status: DoseStatus): Promise<boolean> {
  await requirePortal('patient')
  const today = dhakaDay()
  if (!UUID.test(medicineId) || !SLOT.test(slot) || !DOSE_STATUSES.includes(status)) return false
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || day < dayBefore(today, 7)) return false
  const ok = await recordDose(medicineId, day, slot, status)
  if (ok) revalidatePath('/patient/medicine', 'layout')
  return ok
}

export async function stopMedicineAction(id: string, stopped: boolean): Promise<boolean> {
  await requirePortal('patient')
  if (!UUID.test(id) || typeof stopped !== 'boolean') return false
  const ok = await setStopped(id, stopped)
  if (ok) revalidatePath('/patient/medicine', 'layout')
  return ok
}

export async function deleteMedicineAction(id: string): Promise<boolean> {
  await requirePortal('patient')
  if (!UUID.test(id)) return false
  const ok = await deleteMedicine(id)
  if (ok) revalidatePath('/patient/medicine', 'layout')
  return ok
}
