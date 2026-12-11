'use client'

import { useState } from 'react'
import { MedicineHandlersContext, type MedicineHandlers } from '@/components/medicine/MedicineClient'
import { MedicineView } from '@/components/medicine/MedicineView'
import type { Dictionary } from '@/lib/i18n/dictionaries'
import type { Lang } from '@/lib/i18n/lang'
import { dhakaDay, dhakaTime, parseMedicineForm, type DoseLog, type Medicine } from '@/lib/medicine/logic'

/**
 * The Medicine page with every button working, but only in this browser tab: nothing is sent or saved, and a
 * reload starts again from the made-up medicines. Preview links only.
 */
export function LabMedicineDemo({
  t,
  lang,
  initialMedicines,
  initialLogs,
  allergies,
}: {
  t: Dictionary['medicine']
  lang: Lang
  initialMedicines: Medicine[]
  initialLogs: DoseLog[]
  allergies: string
}) {
  const [medicines, setMedicines] = useState(initialMedicines)
  const [logs, setLogs] = useState(initialLogs)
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
    async del(id) {
      setMedicines((ms) => ms.filter((m) => m.id !== id))
      setLogs((ls) => ls.filter((l) => l.medicineId !== id))
      return true
    },
  }

  return (
    <MedicineHandlersContext.Provider value={handlers}>
      <MedicineView t={t} lang={lang} medicines={medicines} logs={logs} allergies={allergies} today={today} nowHm={dhakaTime()} />
    </MedicineHandlersContext.Provider>
  )
}
