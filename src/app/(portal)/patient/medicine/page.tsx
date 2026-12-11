import type { Metadata } from 'next'
import { MedicineView } from '@/components/medicine/MedicineView'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { getProfile } from '@/lib/intelligence/store'
import { dhakaDay, dhakaTime, scheduleForDay } from '@/lib/medicine/logic'
import { listHelpers, listMedicines, listPurchases, myInvites, myUsername, peopleIHelp, recentDoseLogs } from '@/lib/medicine/store'
import { officialPart } from '@/lib/dgda/part'
import { logHelperView } from '@/lib/security/store'
import { listPharmacies, myPharmacistStatus, myPharmacy, myQuestions, myRequests } from '@/lib/pharmacy/store'

export const metadata: Metadata = { title: 'BiLuna Medicine' }

/** BiLuna Medicine: the signed-in person's own medicines, doses and checks. */
export default async function MedicinePage() {
  await requirePortal('patient')
  const { dict, lang } = await getDict()
  const [medicines, logs, purchases, profile, helpers, invites, helped, username, questions, requests, pharmacies, asPharmacist, asPharmacy] = await Promise.all([
    listMedicines(),
    recentDoseLogs(8),
    listPurchases(),
    getProfile(),
    listHelpers(),
    myInvites(),
    peopleIHelp(),
    myUsername(),
    myQuestions(),
    myRequests(),
    listPharmacies(),
    myPharmacistStatus(),
    myPharmacy(),
  ])
  const today = dhakaDay()
  const official = await officialPart(dict.official, medicines, today)
  // The people this person helps: their medicines and today's doses (the database allows only this).
  const helping = await Promise.all(
    helped.slice(0, 5).map(async (person) => {
      // Written to that person's history (once a day): they can see who looked at their medicines.
      await logHelperView(person.patientId).catch(() => undefined)
      const [meds, theirLogs] = await Promise.all([listMedicines(person.patientId), recentDoseLogs(1, person.patientId)])
      return { person, schedule: scheduleForDay(meds, theirLogs, today) }
    }),
  )
  return (
    <MedicineView
      t={dict.medicine}
      lang={lang}
      medicines={medicines}
      logs={logs}
      purchases={purchases}
      family={{ username, helpers, invites, helping }}
      official={official}
      pharmacy={{
        t: dict.pharmacy,
        danger: dict.health.danger,
        questions,
        requests,
        pharmacies,
        joined: { pharmacist: asPharmacist !== null, pharmacy: asPharmacy !== null },
        deskLinks: { pharmacist: '/patient/pharmacist-desk', pharmacy: '/patient/pharmacy-desk' },
      }}
      offline
      allergies={profile?.allergies ?? null}
      today={today}
      nowHm={dhakaTime()}
    />
  )
}
