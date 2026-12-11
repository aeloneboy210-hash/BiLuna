import type { Medicine } from './logic'

/** A purchase as the person recorded it. Prices are what they typed, never checked. */
export type Purchase = {
  id: string
  medicineId: string | null
  item: string
  boughtOn: string
  quantity: number | null
  price: number
  pharmacy: string
}

export type PurchaseInput = Omit<Purchase, 'id'>

type FormLike = { get: (key: string) => unknown }

/** Reads the add-purchase form; mirrors the database's checks. `today` is the Dhaka date. */
export function parsePurchaseForm(form: FormLike, today: string): { ok: true; purchase: PurchaseInput; addToSupply: boolean } | { ok: false } {
  const text = (k: string) => {
    const v = form.get(k)
    return typeof v === 'string' ? v.trim() : ''
  }
  const medicineId = text('medicineId') || null
  if (medicineId && !/^[0-9a-f-]{36}$/i.test(medicineId)) return { ok: false }
  const item = text('item')
  if (!item || item.length > 80) return { ok: false }
  const boughtOn = text('boughtOn') || today
  if (!/^\d{4}-\d{2}-\d{2}$/.test(boughtOn) || boughtOn > today || boughtOn < shiftDays(today, -730)) return { ok: false }
  const price = Number(text('price'))
  if (text('price') === '' || !Number.isFinite(price) || price < 0 || price > 1_000_000) return { ok: false }
  const q = text('quantity')
  const quantity = q === '' ? null : Number(q)
  if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000)) return { ok: false }
  const pharmacy = text('pharmacy')
  if (pharmacy.length > 80) return { ok: false }
  return {
    ok: true,
    purchase: { medicineId, item, boughtOn, quantity, price: Math.round(price * 100) / 100, pharmacy },
    addToSupply: form.get('addToSupply') === 'on' && medicineId !== null && quantity !== null,
  }
}

function shiftDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export type MonthTotal = { month: string; total: number; count: number }

/** Spending per month (YYYY-MM), newest first, from what the person recorded. */
export function monthTotals(purchases: Purchase[]): MonthTotal[] {
  const by = new Map<string, MonthTotal>()
  for (const p of purchases) {
    const month = p.boughtOn.slice(0, 7)
    const m = by.get(month) ?? { month, total: 0, count: 0 }
    m.total = Math.round((m.total + p.price) * 100) / 100
    m.count += 1
    by.set(month, m)
  }
  return [...by.values()].sort((a, b) => b.month.localeCompare(a.month))
}

/**
 * An estimate of what the current medicines cost per month: the price per unit from the latest purchase of each
 * medicine that has a quantity, times the doses in its schedule, times 30 days. Medicines with no priced purchase
 * are listed as not estimated.
 */
export function monthlyEstimate(medicines: Medicine[], purchases: Purchase[]): { total: number; estimated: string[]; missing: string[] } {
  let total = 0
  const estimated: string[] = []
  const missing: string[] = []
  for (const m of medicines) {
    const latest = purchases
      .filter((p) => p.medicineId === m.id && p.quantity && p.quantity > 0)
      .sort((a, b) => b.boughtOn.localeCompare(a.boughtOn))[0]
    if (!latest || !latest.quantity || m.times.length === 0) {
      missing.push(m.name)
      continue
    }
    total += (latest.price / latest.quantity) * m.unitsPerDose * m.times.length * 30
    estimated.push(m.name)
  }
  return { total: Math.round(total), estimated, missing }
}

/** Taka with Bangla or English digits. */
export function taka(n: number, lang: 'en' | 'bn'): string {
  return `৳${n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', { maximumFractionDigits: 2 })}`
}
