import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PortalShell } from '@/components/PortalShell'
import { DoctorProfileForm } from '@/components/doctor/DoctorForms'
import { Card } from '@/components/ui/Card'
import { requirePortal } from '@/lib/auth/require-portal'
import { myDoctorDetails } from '@/lib/doctor/store'
import { getDict } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'My profile · Healthcare Professional Portal' }

/** An approved doctor edits what patients see when choosing who to share with. */
export default async function DoctorProfilePage() {
  await requirePortal('doctor')
  const { dict } = await getDict()
  const t = dict.doctor.profile
  const details = await myDoctorDetails()
  // Only an approved doctor is listed for patients, so only they have a profile to edit.
  if (details?.status !== 'approved') redirect('/doctor')
  const specialty = dict.joinDoctor.specialties[details.specialty as keyof typeof dict.joinDoctor.specialties] ?? details.specialty

  return (
    <PortalShell icon="stethoscope" portalName={dict.portals.doctor.name} title={t.edit} subtitle={t.editIntro}>
      <Card className="mx-auto flex w-full max-w-xl flex-col gap-5 p-5 sm:p-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">{dict.joinDoctor.specialty}</dt>
          <dd className="font-semibold text-ink">{specialty}</dd>
          <dt className="text-muted">{t.bmdc}</dt>
          <dd className="font-semibold text-ink">{details.bmdc}</dd>
        </dl>
        <DoctorProfileForm t={t} start={{ workplace: details.workplace, languages: details.languages, bio: details.bio }} />
      </Card>
      <Link href="/doctor" className="mx-auto text-sm font-semibold text-brand hover:underline">
        ← {t.back}
      </Link>
    </PortalShell>
  )
}
