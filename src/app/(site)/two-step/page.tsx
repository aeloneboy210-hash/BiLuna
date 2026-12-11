import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { VerifyCode } from '@/components/security/TwoStep'
import { buttonClass } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { signOut } from '@/lib/auth/sign-out'
import { getSession } from '@/lib/auth/session'
import { getDict } from '@/lib/i18n/server'
import { PORTALS } from '@/lib/portals'

export const metadata: Metadata = { title: 'Two-step sign-in', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** After the password, on an account with two-step sign-in on: the 6-digit code from the authenticator app. */
export default async function TwoStepPage() {
  const session = await getSession()
  if (!session) redirect('/sign-in')
  if (!session.needsTwoStep) redirect(session.consented ? PORTALS[session.role].home : '/welcome')
  const { dict } = await getDict()
  const t = dict.security
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-3xl font-bold">🔐 {t.verify.title}</h1>
      <Card className="flex flex-col gap-4 p-6">
        <p className="text-body">{t.verify.intro}</p>
        <VerifyCode t={t} next={session.consented ? PORTALS[session.role].home : '/welcome'} />
        <p className="text-xs text-body">{t.twoStep.lost}</p>
      </Card>
      <form action={signOut}>
        <button type="submit" className={buttonClass('secondary')}>
          {t.verify.signOut}
        </button>
      </form>
    </div>
  )
}
