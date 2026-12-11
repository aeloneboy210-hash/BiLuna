'use server'

import { revalidatePath } from 'next/cache'
import { requireSignedIn } from '@/lib/auth/require-portal'
import { db } from '@/lib/health/chat-store'
import { fetchAlerts, registerInfo, registerPage } from './fetch'
import { REGISTER_PAGE_SIZE, type RegisterRow } from './logic'
import { finishRegister, lookupDar, lookupName, saveAlerts, saveRegisterPage } from './store'

/** Search the DGDA register copy by name (public government data, so no sign-in is needed). */
export async function dgdaSearchAction(q: string): Promise<RegisterRow[] | null> {
  const name = String(q ?? '').trim().slice(0, 80)
  if (name.replace(/[^a-z0-9]/gi, '').length < 3) return []
  return lookupName(name)
}

/** Products registered under a DAR number as printed on a pack. */
export async function dgdaDarAction(dar: string): Promise<RegisterRow[] | null> {
  const d = String(dar ?? '').trim().slice(0, 40)
  if (d.replace(/\D/g, '').length < 6) return []
  return lookupDar(d)
}

// ---------- The owner's Update buttons ----------

async function isAdmin(): Promise<boolean> {
  await requireSignedIn()
  const { data, error } = await (await db()).rpc('am_i_admin')
  return !error && data === true
}

export type RegisterStart = { ok: true; total: number; pages: number; started: string; updated: string | null } | { ok: false }

export async function startRegisterUpdateAction(): Promise<RegisterStart> {
  if (!(await isAdmin())) return { ok: false }
  const info = await registerInfo()
  if (!info) return { ok: false }
  return { ok: true, total: info.total, pages: Math.ceil(info.total / REGISTER_PAGE_SIZE), started: new Date().toISOString(), updated: info.updated }
}

/** One page: fetched from the terminology server, saved. Returns how many products were saved, or null. */
export async function registerPageAction(page: number, started: string): Promise<number | null> {
  if (!Number.isInteger(page) || page < 1 || page > 200 || Number.isNaN(Date.parse(started))) return null
  if (!(await isAdmin())) return null
  const rows = await registerPage(page)
  if (!rows) return null
  return rows.length ? saveRegisterPage(rows, started) : 0
}

export async function finishRegisterAction(started: string, expected: number, updated: string | null): Promise<number | 'incomplete' | null> {
  if (!(await isAdmin())) return null
  const result = await finishRegister(started, expected, updated)
  revalidatePath('/admin')
  return result
}

/** Fetches DGDA's alerts list and replaces BiLuna's copy. Returns how many alerts, or null. */
export async function updateAlertsAction(): Promise<number | null> {
  if (!(await isAdmin())) return null
  const alerts = await fetchAlerts()
  if (!alerts || !alerts.length) return null
  const n = await saveAlerts(alerts)
  revalidatePath('/admin')
  return n
}
