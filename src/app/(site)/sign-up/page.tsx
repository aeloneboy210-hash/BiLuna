import type { Metadata } from 'next'
import Link from 'next/link'
import { SignUpForm } from '@/components/auth/AuthForms'
import { GoogleButton } from '@/components/auth/GoogleButton'
import { Card } from '@/components/ui/Card'
import { wantsDoctor } from '@/lib/doctor/apply'
import { getDict } from '@/lib/i18n/server'

export const metadata: Metadata = { title: 'Create an account' }

/** One sign-up for everyone; "I'm a healthcare professional" adds the BMDC details step after the terms. */
export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { dict } = await getDict()
  const doctor = wantsDoctor((await searchParams).as)
  const as = doctor ? ('doctor' as const) : undefined
  const j = dict.joinDoctor
  const tab = (on: boolean) =>
    `flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-semibold transition-colors ${
      on ? 'bg-brand text-on-brand' : 'text-body hover:bg-soft'
    }`
  return (
    <Card className="mx-auto flex w-full max-w-md flex-col gap-5 p-6 sm:p-8">
      <div className="flex flex-col gap-2">
        <nav aria-label={dict.auth.signUpTitle} className="flex gap-1 rounded-full border border-line p-1">
          <Link href="/sign-up" replace aria-current={doctor ? undefined : 'page'} className={tab(!doctor)}>
            🙂 {j.tabPatient}
          </Link>
          <Link href="/sign-up?as=doctor" replace aria-current={doctor ? 'page' : undefined} className={tab(doctor)}>
            🩺 {j.tabDoctor}
          </Link>
        </nav>
        {/* The third portal is not open yet: shown so people know it is coming, but it cannot be chosen. */}
        <div
          aria-disabled="true"
          className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-dashed border-line px-4 py-2 text-sm"
        >
          <span className="font-semibold text-ink">🏥 {j.tabOrg}</span>
          <span className="shrink-0 rounded-full border border-warn/30 bg-[#fff4dc] px-2.5 py-0.5 text-xs font-bold text-warn">
            🚧 {dict.welcome.developing}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-bold">{doctor ? j.signUpTitle : dict.auth.signUpTitle}</h1>
        <p className="text-sm text-body">{doctor ? j.signUpIntro : dict.auth.signUpIntro}</p>
      </div>
      <GoogleButton label={dict.auth.google} as={as} />
      <p className="flex items-center gap-3 text-xs font-semibold text-muted uppercase">
        <span className="h-px flex-1 bg-line" />
        {dict.auth.or}
        <span className="h-px flex-1 bg-line" />
      </p>
      <SignUpForm
        key={doctor ? 'doctor' : 'patient'}
        t={dict.auth}
        emailLabel={dict.signIn.email}
        passwordLabel={dict.signIn.password}
        as={as}
      />
      <p className="border-t border-line pt-4 text-sm text-body">
        {dict.auth.haveAccount}{' '}
        <Link href="/sign-in" className="font-semibold text-brand underline-offset-4 hover:underline">
          {dict.auth.signInLink}
        </Link>
      </p>
    </Card>
  )
}
