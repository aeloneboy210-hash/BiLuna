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

/** The signed-in person's id (helpers can also read the people they help, so "mine" must be asked for). */
async function myId(supabase: Awaited<ReturnType<typeof db>>): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

/** The signed-in person's own medicines, or (for a helper) those of a person they help. */
export async function listMedicines(patientId?: string): Promise<Medicine[]> {
  const supabase = await db()
  const owner = patientId ?? (await myId(supabase))
  if (!owner) return []
  const { data } = await supabase.from('medicines').select(COLUMNS).eq('patient_id', owner).order('created_at', { ascending: true }).limit(30)
  return ((data ?? []) as Row[]).map(toMedicine)
}

/** Dose records from the last `days` days, today included. */
export async function recentDoseLogs(days = 8, patientId?: string): Promise<DoseLog[]> {
  const from = dayBefore(dhakaDay(), days - 1)
  const supabase = await db()
  const owner = patientId ?? (await myId(supabase))
  if (!owner) return []
  const { data } = await supabase
    .from('dose_logs')
    .select('medicine_id, day, slot, status, recorded_by, patient_id')
    .eq('patient_id', owner)
    .gte('day', from)
    .order('day', { ascending: false })
    .limit(2000)
  return (data ?? []).map((l) => ({
    medicineId: l.medicine_id,
    day: l.day,
    slot: l.slot,
    status: l.status as DoseStatus,
    byHelper: Boolean(l.recorded_by) && l.recorded_by !== l.patient_id,
  }))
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

export type PriceRow = { item: string; people: number; purchases: number; typical: number; low: number; high: number }

/** Typical prices per tablet or unit that at least 3 BiLuna users recorded (worked out by the database). */
export async function searchPrices(q: string): Promise<PriceRow[] | null> {
  const { data, error } = await (await db()).rpc('medicine_prices', { q })
  if (error) return null
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    item: String(r.item),
    people: Number(r.people),
    purchases: Number(r.purchases),
    typical: Number(r.typical),
    low: Number(r.low),
    high: Number(r.high),
  }))
}

export type PackPrice = { name: string; mrp: number; source: string; seenOn: string }

/**
 * Prices printed on the pack (MRP) for the medicine searched, from BiLuna's reference list (0039_pack_prices.sql).
 * Matched on letters and digits only, so "Napa 500 mg" finds "Napa 500mg Tablet 10pcs". Readable by everyone.
 */
export async function searchPackPrices(q: string): Promise<PackPrice[] | null> {
  const key = q.toLowerCase().replace(/[^a-z0-9]+/g, '')
  if (key.length < 2 || key.length > 60) return []
  const { data, error } = await (await db())
    .from('pack_prices')
    .select('name, mrp, source, seen_on')
    .like('name_key', `%${key}%`)
    .order('name')
    .limit(8)
  if (error) return null
  return ((data ?? []) as { name: string; mrp: number | string; source: string; seen_on: string }[]).map((r) => ({
    name: r.name,
    mrp: Number(r.mrp),
    source: r.source,
    seenOn: r.seen_on,
  }))
}

// Family helper, invited by username and delivered inside BiLuna.

export type Helper = { id: string; username: string | null; email: string | null; status: 'invited' | 'active'; acceptedAt: string | null }

/** The signed-in person's username, or null if they have not set one. */
export async function myUsername(): Promise<string | null> {
  const supabase = await db()
  const me = await myId(supabase)
  if (!me) return null
  const { data } = await supabase.from('usernames').select('username').eq('id', me).maybeSingle()
  return data?.username ?? null
}

export type UsernameResult = 'ok' | 'invalid' | 'taken' | 'reserved' | 'failed'

export async function setUsername(u: string): Promise<UsernameResult> {
  const { data, error } = await (await db()).rpc('set_my_username', { u })
  if (error) return 'failed'
  return ['ok', 'invalid', 'taken', 'reserved'].includes(data as string) ? (data as UsernameResult) : 'failed'
}

/** The helpers the signed-in patient invited, by username. */
export async function listHelpers(): Promise<Helper[]> {
  const { data } = await (await db()).rpc('my_helpers')
  return ((data ?? []) as { id: string; status: 'invited' | 'active'; accepted_at: string | null; username: string | null; email: string | null }[]).map((h) => ({
    id: h.id,
    username: h.username,
    email: h.email,
    status: h.status,
    acceptedAt: h.accepted_at,
  }))
}

export type InviteResult = 'ok' | 'notFound' | 'self' | 'limit' | 'exists' | 'notAllowed' | 'failed'

/** Delivers an invitation to the account with this username (inside BiLuna; no email). */
export async function inviteHelper(username: string): Promise<InviteResult> {
  const { data, error } = await (await db()).rpc('invite_helper', { u: username })
  if (error) return 'failed'
  return ['ok', 'notFound', 'self', 'limit', 'exists', 'notAllowed'].includes(data as string) ? (data as InviteResult) : 'failed'
}

/** Removes a helper (the patient) or leaves (the helper): the database allows only those two. */
export async function removeHelper(id: string): Promise<boolean> {
  const { data, error } = await (await db()).from('medicine_helpers').delete().eq('id', id).select('id')
  return !error && (data?.length ?? 0) === 1
}

export type Invite = { id: string; patientName: string; patientUsername: string | null }

export async function myInvites(): Promise<Invite[]> {
  const { data } = await (await db()).rpc('my_helper_invites')
  return ((data ?? []) as { id: string; patient_name: string; patient_username: string | null }[]).map((i) => ({
    id: i.id,
    patientName: i.patient_name,
    patientUsername: i.patient_username,
  }))
}

export async function answerInvite(id: string, accept: boolean): Promise<boolean> {
  const { data, error } = await (await db()).rpc(accept ? 'accept_helper_invite' : 'decline_helper_invite', { p_id: id })
  return !error && data === true
}

export type Helped = { patientId: string; name: string; username: string | null; helperRowId: string | null }

/** The people the signed-in person helps (with the row they can delete to leave). */
export async function peopleIHelp(): Promise<Helped[]> {
  const supabase = await db()
  const me = await myId(supabase)
  const { data } = await supabase.rpc('people_i_help')
  const people = ((data ?? []) as { patient_id: string; patient_name: string; patient_username: string | null }[]).map((p) => ({
    patientId: p.patient_id,
    name: p.patient_name,
    username: p.patient_username,
    helperRowId: null as string | null,
  }))
  if (!me || !people.length) return people
  const { data: rows } = await supabase.from('medicine_helpers').select('id, patient_id').eq('helper_id', me)
  return people.map((p) => ({ ...p, helperRowId: rows?.find((r) => r.patient_id === p.patientId)?.id ?? null }))
}
