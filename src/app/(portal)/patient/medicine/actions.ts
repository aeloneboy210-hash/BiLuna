'use server'

import { revalidatePath } from 'next/cache'
import { requirePortal } from '@/lib/auth/require-portal'
import { newFromBackup, type Restorable } from '@/lib/medicine/backup'
import { parsePurchaseForm } from '@/lib/medicine/costs'
import { dayBefore, dhakaDay, DOSE_STATUSES, parseMedicineForm, supplyEstimate, type DoseStatus } from '@/lib/medicine/logic'
import {
  addMedicine,
  addPurchase,
  deleteMedicine,
  deletePurchase,
  listMedicines,
  recentDoseLogs,
  recordDose,
  setQuantity,
  setStopped,
  updateMedicine,
} from '@/lib/medicine/store'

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

export type PurchaseFormState = { status: 'idle' | 'saved' | 'invalid' | 'failed'; key: number }

/** Records a purchase; if asked, adds what was bought to the medicine's estimated remaining supply. */
export async function savePurchaseAction(prev: PurchaseFormState, formData: FormData): Promise<PurchaseFormState> {
  await requirePortal('patient')
  const parsed = parsePurchaseForm(formData, dhakaDay())
  if (!parsed.ok) return { status: 'invalid', key: prev.key }
  if (!(await addPurchase(parsed.purchase))) return { status: 'failed', key: prev.key }
  if (parsed.addToSupply && parsed.purchase.medicineId && parsed.purchase.quantity) {
    const [medicines, logs] = await Promise.all([listMedicines(), recentDoseLogs(8)])
    const m = medicines.find((x) => x.id === parsed.purchase.medicineId)
    if (m) {
      const left = supplyEstimate(m, logs)?.remaining ?? 0
      await setQuantity(m.id, left + parsed.purchase.quantity)
    }
  }
  revalidatePath('/patient/medicine', 'layout')
  return { status: 'saved', key: prev.key + 1 }
}

export async function deletePurchaseAction(id: string): Promise<boolean> {
  await requirePortal('patient')
  if (!UUID.test(id)) return false
  const ok = await deletePurchase(id)
  if (ok) revalidatePath('/patient/medicine', 'layout')
  return ok
}

/**
 * Restores medicines from a backup the browser has already read. Each one is checked again here like a typed
 * entry; ones already in the list are skipped. Returns how many were added, or null if something failed.
 */
export async function restoreMedicinesAction(items: Restorable[]): Promise<number | null> {
  await requirePortal('patient')
  if (!Array.isArray(items) || items.length > 30) return null
  const current = await listMedicines()
  let added = 0
  for (const item of newFromBackup(current, items)) {
    const fd = new FormData()
    for (const k of ['name', 'ingredient', 'strength', 'instructions', 'prescribedBy'] as const) fd.set(k, String(item[k] ?? ''))
    for (const t of Array.isArray(item.times) ? item.times : []) fd.append('times', String(t))
    fd.set('unitsPerDose', String(item.unitsPerDose ?? 1))
    fd.set('quantity', item.quantity === null || item.quantity === undefined ? '' : String(item.quantity))
    const parsed = parseMedicineForm(fd)
    if (!parsed.ok) continue
    if ((await addMedicine(parsed.medicine)) !== 'ok') break
    added += 1
    if (item.stopped === true) {
      const fresh = (await listMedicines()).find((m) => m.name === parsed.medicine.name && m.strength === parsed.medicine.strength && m.stoppedOn === null)
      if (fresh) await setStopped(fresh.id, true)
    }
  }
  if (added) revalidatePath('/patient/medicine', 'layout')
  return added
}
