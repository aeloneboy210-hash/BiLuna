'use server'

import { revalidatePath } from 'next/cache'
import { requirePortal } from '@/lib/auth/require-portal'
import { newFromBackup, type Restorable } from '@/lib/medicine/backup'
import { parsePurchaseForm } from '@/lib/medicine/costs'
import { checkAttachment, type Attachment } from '@/lib/health/attachment'
import { spendAiQuota } from '@/lib/health/chat-store'
import { addDays, toDrafts, type Draft } from '@/lib/medicine/prescription'
import { readPrescription } from '@/lib/medicine/read-prescription'
import { cleanPosition, findPharmacies } from '@/lib/medicine/pharmacies-server'
import type { Pharmacy } from '@/lib/medicine/pharmacies'
import { dayBefore, dhakaDay, DOSE_STATUSES, parseMedicineForm, supplyEstimate, type DoseStatus } from '@/lib/medicine/logic'
import {
  addMedicine,
  addPurchase,
  answerInvite,
  inviteHelper,
  removeHelper,
  deleteMedicine,
  deletePurchase,
  listMedicines,
  recentDoseLogs,
  recordDose,
  searchPrices,
  searchPackPrices,
  setUsername,
  setQuantity,
  setStopped,
  updateMedicine,
  type InviteResult,
  type PriceRow,
  type PackPrice,
  type UsernameResult,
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

export type ReadRxState =
  | { ok: true; drafts: Draft[]; unreadable: number }
  | { ok: false; error: 'busy' | 'error' | 'notRx' | 'limit' | 'fileType' | 'fileSize' | 'empty' }

/**
 * Reads an uploaded prescription into medicines ready to save. One AI call, counted in the daily limit. The file
 * is read once and not kept; nothing is saved until the patient checks the list and taps Save.
 */
export async function readPrescriptionAction(file: Attachment): Promise<ReadRxState> {
  await requirePortal('patient')
  if (!file || typeof file !== 'object') return { ok: false, error: 'fileType' }
  const checked = checkAttachment(file)
  if (!checked.ok) return { ok: false, error: checked.error }
  const quota = await spendAiQuota()
  if (quota !== 'ok') return { ok: false, error: quota }
  const read = await readPrescription(file)
  if (!read.ok) return { ok: false, error: read.error }
  const drafts = toDrafts(read.rx, dhakaDay())
  const unreadable = read.rx.items.filter((i) => i.clarity === 'unreadable').length
  if (!drafts.length && !unreadable) return { ok: false, error: 'empty' }
  return { ok: true, drafts, unreadable }
}

/** Saves the medicines the patient ticked. Each one is checked again like a typed entry. Returns how many were saved. */
export async function saveDraftsAction(drafts: Draft[]): Promise<number | null> {
  await requirePortal('patient')
  if (!Array.isArray(drafts) || drafts.length > 15) return null
  const today = dhakaDay()
  let saved = 0
  for (const d of drafts) {
    if (!d || typeof d !== 'object') continue
    const fd = new FormData()
    fd.set('name', String(d.name ?? ''))
    fd.set('ingredient', String(d.ingredient ?? ''))
    fd.set('strength', String(d.strength ?? ''))
    fd.set('instructions', String(d.instructions ?? ''))
    fd.set('prescribedBy', String(d.prescribedBy ?? ''))
    fd.set('unitsPerDose', String(d.unitsPerDose ?? 1))
    for (const t of Array.isArray(d.times) ? d.times : []) fd.append('times', String(t))
    const parsed = parseMedicineForm(fd)
    if (!parsed.ok) continue
    const ends = typeof d.endsOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.endsOn) && d.endsOn > today && d.endsOn <= addDays(today, 366) ? d.endsOn : null
    const r = await addMedicine(parsed.medicine, ends)
    if (r === 'limit') break
    if (r === 'ok') saved += 1
  }
  if (saved) revalidatePath('/patient/medicine', 'layout')
  return saved
}

/** Prices other BiLuna users recorded for a medicine (only when at least 3 people did). */
export async function searchPricesAction(q: string): Promise<PriceRow[] | null> {
  await requirePortal('patient')
  if (typeof q !== 'string') return null
  const query = q.trim().slice(0, 80)
  if (query.length < 2) return []
  return searchPrices(query)
}

/** Prices printed on the pack (MRP) from BiLuna's reference list. */
export async function packPricesAction(q: string): Promise<PackPrice[] | null> {
  await requirePortal('patient')
  if (typeof q !== 'string') return null
  const query = q.trim().slice(0, 80)
  if (query.length < 2) return []
  return searchPackPrices(query)
}

export type HelperFormState = { status: 'idle' | 'sent' | 'invalid' | Exclude<InviteResult, 'ok'>; key: number; to?: string }

const USERNAME = /^@?[a-zA-Z][a-zA-Z0-9._]{2,19}$/

/** Sends a family-helper invitation to a BiLuna username; it arrives inside BiLuna (no email). */
export async function inviteHelperAction(prev: HelperFormState, formData: FormData): Promise<HelperFormState> {
  await requirePortal('patient')
  const username = String(formData.get('username') ?? '').trim()
  if (!USERNAME.test(username)) return { status: 'invalid', key: prev.key }
  const r = await inviteHelper(username)
  if (r !== 'ok') return { status: r, key: prev.key }
  revalidatePath('/patient', 'layout')
  return { status: 'sent', key: prev.key + 1, to: username.replace(/^@/, '').toLowerCase() }
}

export type UsernameFormState = { status: 'idle' | UsernameResult; key: number }

/** Sets or changes the signed-in person's username. */
export async function setUsernameAction(prev: UsernameFormState, formData: FormData): Promise<UsernameFormState> {
  await requirePortal('patient')
  const u = String(formData.get('username') ?? '').trim()
  if (!USERNAME.test(u)) return { status: 'invalid', key: prev.key }
  const r = await setUsername(u)
  if (r === 'ok') revalidatePath('/patient', 'layout')
  return { status: r, key: r === 'ok' ? prev.key + 1 : prev.key }
}

/** The patient removes a helper, or a helper leaves. Access ends at once. */
export async function removeHelperAction(id: string): Promise<boolean> {
  await requirePortal('patient')
  if (!UUID.test(id)) return false
  const ok = await removeHelper(id)
  if (ok) revalidatePath('/patient', 'layout')
  return ok
}

/** Accepts or declines an invitation sent to the signed-in person's email. */
export async function answerInviteAction(id: string, accept: boolean): Promise<boolean> {
  await requirePortal('patient')
  if (!UUID.test(id) || typeof accept !== 'boolean') return false
  const ok = await answerInvite(id, accept)
  if (ok) revalidatePath('/patient', 'layout')
  return ok
}

/** Pharmacies near a position (inside Bangladesh), nearest first; null if the map services did not answer. */
export async function findPharmaciesAction(lat: number, lon: number, lang: 'en' | 'bn'): Promise<Pharmacy[] | null | 'outside'> {
  await requirePortal('patient')
  const at = cleanPosition(lat, lon)
  if (!at) return 'outside'
  return findPharmacies(at.lat, at.lon, lang === 'bn' ? 'bn' : 'en')
}
