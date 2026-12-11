import type { Metadata } from 'next'
import { MedicineView } from '@/components/medicine/MedicineView'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { getProfile } from '@/lib/intelligence/store'
import { dhakaDay, dhakaTime } from '@/lib/medicine/logic'
import { listMedicines, listPurchases, recentDoseLogs } from '@/lib/medicine/store'

export const metadata: Metadata = { title: 'BiLuna Medicine' }

/** BiLuna Medicine: the signed-in person's own medicines, doses and checks. */
export default async function MedicinePage() {
  await requirePortal('patient')
  const { dict, lang } = await getDict()
  const [medicines, logs, purchases, profile] = await Promise.all([listMedicines(), recentDoseLogs(8), listPurchases(), getProfile()])
  return (
    <MedicineView
      t={dict.medicine}
      lang={lang}
      medicines={medicines}
      logs={logs}
      purchases={purchases}
      allergies={profile?.allergies ?? null}
      today={dhakaDay()}
      nowHm={dhakaTime()}
    />
  )
}
