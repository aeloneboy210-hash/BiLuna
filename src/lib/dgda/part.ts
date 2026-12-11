import 'server-only'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import { isActive, type Medicine } from '@/lib/medicine/logic'
import { registerStatus, type RegisterStatus } from './logic'
import { copies, listAlerts, lookupMany } from './store'

/** Everything the Medicine page shows from the official copies, for these medicines. */
export async function officialPart(t: Dictionary['official'], medicines: Medicine[], today: string) {
  const current = medicines.filter((m) => isActive(m, today))
  const [rows, alerts, copyList] = await Promise.all([lookupMany(current.map((m) => m.name)), listAlerts(), copies()])
  const register: Record<string, RegisterStatus> = {}
  current.forEach((m, i) => {
    register[m.id] = registerStatus(m.name, m.strength, rows[i] ?? [], m.ingredient)
  })
  return { t, register, alerts, copies: copyList }
}
