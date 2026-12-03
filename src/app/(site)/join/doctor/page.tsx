import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { DoctorJoinForm } from '@/components/doctor/DoctorForms'
import { Card } from '@/components/ui/Card'
import { Notice } from '@/components/ui/Notice'
import { requireSignedIn } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { PORTALS } from '@/lib/portals'

export const metadata: Metadata = { title: 'Join as a healthcare professional' }

/**
 * After sign-up and agreeing to the terms: the professional details. The database refuses an account that
 * already has patient chats, a demo account, and a BMDC number already in use.
 */
export default async function JoinDoctorPage() {
  const session = await requireSignedIn()
  if (!session.consented) redirect('/welcome?join=doctor')
  if (session.role !== 'patient') redirect(PORTALS[session.role].home)
  const { dict } = await getDict()
  const t = dict.joinDoctor
  return (
    <Card className="mx-auto flex w-full max-w-xl flex-col gap-5 p-6 sm:p-8">
      <div className="flex flex-col gap-1.5">
        <span aria-hidden="true" className="text-4xl">
          🩺
        </span>
        <h1 className="text-3xl font-bold">{t.title}</h1>
      </div>
      <Notice>{t.intro}</Notice>
      {session.isDemo ? (
        <p role="note" className="rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-semibold text-warn">
          {t.demoAccount}
        </p>
      ) : (
        <DoctorJoinForm t={t} />
      )}
    </Card>
  )
}
