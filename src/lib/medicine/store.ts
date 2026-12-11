import 'server-only'
import { db } from '@/lib/health/chat-store'
import type { Purchase, PurchaseInput } from './costs'
import { dayBefore, dhakaDay, type DoseLog, type DoseStatus, type Medicine, type MedicineInput } from './logic'

/** Every query runs as the signed-in person, so the database's rules limit it to their own rows. */

type Row = {
  id: string
  name: string
  ingredient: string
  strength: string
  instructions: string
  times: string[]
  units_per_dose: number | string
  quantity: number | string | null
  quantity_at: string | null
  prescribed_by: string
  started_on: string
  stopped_on: string | null
}

const COLUMNS = 'id, name, ingredient, strength, instructions, times, units_per_dose, quantity, quantity_at, prescribed_by, started_on, stopped_on'

function toMedicine(r: Row): Medicine {
  return {
    id: r.id,
    name: r.name,
    ingredient: r.ingredient,
    strength: r.strength,
    instructions: r.instructions,
    times: r.times ?? [],
    unitsPerDose: Number(r.units_per_dose),
    quantity: r.quantity === null ? null : Number(r.quantity),
    quantityAt: r.quantity_at,
    prescribedBy: r.prescribed_by,
    startedOn: r.started_on,
    stoppedOn: r.stopped_on,
  }
}

export async function listMedicines(): Promise<Medicine[]> {
  const { data } = await (await db()).from('medicines').select(COLUMNS).order('created_at', { ascending: true }).limit(30)
  return ((data ?? []) as Row[]).map(toMedicine)
}

/** Dose records from the last `days` days, today included. */
export async function recentDoseLogs(days = 8): Promise<DoseLog[]> {
  const from = dayBefore(dhakaDay(), days - 1)
  const { data } = await (await db())
    .from('dose_logs')
    .select('medicine_id, day, slot, status')
    .gte('day', from)
    .order('day', { ascending: false })
    .limit(2000)
  return (data ?? []).map((l) => ({ medicineId: l.medicine_id, day: l.day, slot: l.slot, status: l.status as DoseStatus }))
}

const toColumns = (m: MedicineInput) => ({
  name: m.name,
  ingredient: m.ingredient,
  strength: m.strength,
  instructions: m.instructions,
  times: m.times,
  units_per_dose: m.unitsPerDose,
  quantity: m.quantity,
  prescribed_by: m.prescribedBy,
})

export type SaveResult = 'ok' | 'limit' | 'failed'

/** Adds a medicine. `stoppedOn` (a future date) ends a course: the medicine moves to history that day. */
export async function addMedicine(m: MedicineInput, stoppedOn: string | null = null): Promise<SaveResult> {
  const { error } = await (await db()).from('medicines').insert({ ...toColumns(m), ...(stoppedOn ? { stopped_on: stoppedOn } : {}) })
  if (!error) return 'ok'
  return error.message.includes('medicine_limit') ? 'limit' : 'failed'
}

export async function updateMedicine(id: string, m: MedicineInput): Promise<boolean> {
  const { data, error } = await (await db()).from('medicines').update(toColumns(m)).eq('id', id).select('id')
  return !error && (data?.length ?? 0) === 1
}

/** Stop today (moves it to history), or start again (clears the stop date). */
export async function setStopped(id: string, stopped: boolean): Promise<boolean> {
  const { data, error } = await (await db())
    .from('medicines')
    .update({ stopped_on: stopped ? dhakaDay() : null })
    .eq('id', id)
    .select('id')
  return !error && (data?.length ?? 0) === 1
}

export async function deleteMedicine(id: string): Promise<boolean> {
  const { data, error } = await (await db()).from('medicines').delete().eq('id', id).select('id')
  return !error && (data?.length ?? 0) === 1
}

export async function recordDose(medicineId: string, day: string, slot: string, status: DoseStatus): Promise<boolean> {
  const { error } = await (await db()).rpc('record_dose', { mid: medicineId, d: day, s: slot, st: status })
  return !error
}

// Cost tracking: purchases as the person recorded them.

type PurchaseRow = {
  id: string
  medicine_id: string | null
  item: string
  bought_on: string
  quantity: number | string | null
  price: number | string
  pharmacy: string
}

/** Purchases from the last two years, newest first. */
export async function listPurchases(): Promise<Purchase[]> {
  const { data } = await (await db())
    .from('medicine_purchases')
    .select('id, medicine_id, item, bought_on, quantity, price, pharmacy')
    .order('bought_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1000)
  return ((data ?? []) as PurchaseRow[]).map((r) => ({
    id: r.id,
    medicineId: r.medicine_id,
    item: r.item,
    boughtOn: r.bought_on,
    quantity: r.quantity === null ? null : Number(r.quantity),
    price: Number(r.price),
    pharmacy: r.pharmacy,
  }))
}

export async function addPurchase(p: PurchaseInput): Promise<boolean> {
  const { error } = await (await db()).from('medicine_purchases').insert({
    medicine_id: p.medicineId,
    item: p.item,
    bought_on: p.boughtOn,
    quantity: p.quantity,
    price: p.price,
    pharmacy: p.pharmacy,
  })
  return !error
}

export async function deletePurchase(id: string): Promise<boolean> {
  const { data, error } = await (await db()).from('medicine_purchases').delete().eq('id', id).select('id')
  return !error && (data?.length ?? 0) === 1
}

/** Sets a medicine's recorded quantity (the database dates the change). */
export async function setQuantity(id: string, quantity: number): Promise<boolean> {
  const { data, error } = await (await db())
    .from('medicines')
    .update({ quantity: Math.min(10000, Math.round(quantity * 100) / 100) })
    .eq('id', id)
    .select('id')
  return !error && (data?.length ?? 0) === 1
}
