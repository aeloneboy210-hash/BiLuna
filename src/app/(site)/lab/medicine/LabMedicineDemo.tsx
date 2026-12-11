'use client'

import { useState } from 'react'
import { MedicineHandlersContext, type MedicineHandlers } from '@/components/medicine/MedicineClient'
import { MedicineView } from '@/components/medicine/MedicineView'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'
import { newFromBackup } from '@/lib/medicine/backup'
import { parsePurchaseForm, type Purchase } from '@/lib/medicine/costs'
import { dhakaDay, dhakaTime, parseMedicineForm, supplyEstimate, type DoseLog, type Medicine } from '@/lib/medicine/logic'

/**
 * The Medicine page with every button working, but only in this browser tab: nothing is sent or saved, and a
 * reload starts again from the made-up medicines. Preview links only.
 */
export function LabMedicineDemo({
  t,
  lang,
  initialMedicines,
  initialLogs,
  initialPurchases = [],
  allergies,
}: {
  t: Dictionary['medicine']
  lang: Lang
  initialMedicines: Medicine[]
  initialLogs: DoseLog[]
  initialPurchases?: Purchase[]
  allergies: string
}) {
  const [medicines, setMedicines] = useState(initialMedicines)
  const [logs, setLogs] = useState(initialLogs)
  const [purchases, setPurchases] = useState(initialPurchases)
  const today = dhakaDay()

  const handlers: MedicineHandlers = {
    chat: '/lab/chat',
    async save(prev, fd) {
      const parsed = parseMedicineForm(fd)
      if (!parsed.ok) return { status: 'invalid', key: prev.key }
      const id = fd.get('id')
      if (typeof id === 'string' && id) {
        setMedicines((ms) =>
          ms.map((m) =>
            m.id === id
              ? { ...m, ...parsed.medicine, quantityAt: parsed.medicine.quantity !== m.quantity ? new Date().toISOString() : m.quantityAt }
              : m,
          ),
        )
      } else {
        if (medicines.length >= 30) return { status: 'limit', key: prev.key }
        const m: Medicine = {
          ...parsed.medicine,
          id: crypto.randomUUID(),
          quantityAt: parsed.medicine.quantity === null ? null : new Date().toISOString(),
          startedOn: today,
          stoppedOn: null,
        }
        setMedicines((ms) => [...ms, m])
      }
      return { status: 'saved', key: prev.key + 1 }
    },
    async recordDose(medicineId, day, slot, status) {
      setLogs((ls) => [...ls.filter((l) => !(l.medicineId === medicineId && l.day === day && l.slot === slot)), { medicineId, day, slot, status }])
      return true
    },
    async stop(id, stopped) {
      setMedicines((ms) => ms.map((m) => (m.id === id ? { ...m, stoppedOn: stopped ? today : null } : m)))
      return true
    },
    async savePurchase(prev, fd) {
      const parsed = parsePurchaseForm(fd, today)
      if (!parsed.ok) return { status: 'invalid', key: prev.key }
      setPurchases((ps) => [{ ...parsed.purchase, id: crypto.randomUUID() }, ...ps].sort((a, b) => b.boughtOn.localeCompare(a.boughtOn)))
      const added = parsed.purchase.quantity
      if (parsed.addToSupply && parsed.purchase.medicineId && added) {
        setMedicines((ms) =>
          ms.map((m) =>
            m.id === parsed.purchase.medicineId
              ? { ...m, quantity: (supplyEstimate(m, logs)?.remaining ?? 0) + added, quantityAt: new Date().toISOString() }
              : m,
          ),
        )
      }
      return { status: 'saved', key: prev.key + 1 }
    },
    async delPurchase(id) {
      setPurchases((ps) => ps.filter((p) => p.id !== id))
      return true
    },
    async restore(items) {
      const fresh = newFromBackup(medicines, items).slice(0, Math.max(0, 30 - medicines.length))
      setMedicines((ms) => [
        ...ms,
        ...fresh.map((r) => ({
          name: r.name,
          ingredient: r.ingredient,
          strength: r.strength,
          instructions: r.instructions,
          times: r.times,
          unitsPerDose: r.unitsPerDose,
          quantity: r.quantity,
          prescribedBy: r.prescribedBy,
          id: crypto.randomUUID(),
          quantityAt: r.quantity === null ? null : new Date().toISOString(),
          startedOn: today,
          stoppedOn: r.stopped ? today : null,
        })),
      ])
      return fresh.length
    },
    async readRx(file) {
      const res = await fetch('/lab/medicine/rx', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file }) })
      if (!res.ok) return { ok: false, error: 'error' }
      return res.json()
    },
    async saveDrafts(drafts) {
      const room = Math.max(0, 30 - medicines.length)
      const toAdd = drafts.slice(0, room).filter((d) => d.name.trim())
      setMedicines((ms) => [
        ...ms,
        ...toAdd.map((d) => ({
          id: crypto.randomUUID(),
          name: d.name.trim().slice(0, 80),
          ingredient: d.ingredient,
          strength: d.strength,
          instructions: d.instructions,
          times: [...new Set(d.times.filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort(),
          unitsPerDose: d.unitsPerDose,
          quantity: null,
          quantityAt: null,
          prescribedBy: d.prescribedBy,
          startedOn: today,
          stoppedOn: d.endsOn,
        })),
      ])
      return toAdd.length
    },
    async del(id) {
      setMedicines((ms) => ms.filter((m) => m.id !== id))
      setLogs((ls) => ls.filter((l) => l.medicineId !== id))
      return true
    },
  }

  return (
    <MedicineHandlersContext.Provider value={handlers}>
      <MedicineView t={t} lang={lang} medicines={medicines} logs={logs} purchases={purchases} allergies={allergies} today={today} nowHm={dhakaTime()} />
    </MedicineHandlersContext.Provider>
  )
}
