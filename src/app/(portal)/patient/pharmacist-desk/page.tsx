import type { Metadata } from 'next'
import Link from 'next/link'
import { PharmacistDesk } from '@/components/pharmacy/PharmacistDesk'
import { PharmacistJoinForm } from '@/components/pharmacy/JoinForms'
import { Card } from '@/components/ui/Card'
import { Notice } from '@/components/ui/Notice'
import { requirePortal } from '@/lib/auth/require-portal'
import { getDict } from '@/lib/i18n/server'
import { myPharmacistStatus, pharmacistDesk } from '@/lib/pharmacy/store'

export const metadata: Metadata = { title: 'Pharmacist desk', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Join as a pharmacist, wait for the owner's check, then answer questions. Everything shown comes through database
 * functions that check who is calling: an unchecked account gets no questions at all.
 */
export default async function PharmacistDeskPage() {
  const session = await requirePortal('patient')
  const { dict, lang } = await getDict()
  const p = dict.pharmacy
  const t = p.desk
  const status = await myPharmacistStatus()
  const list = status?.status === 'approved' ? await pharmacistDesk() : null

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link href="/patient/medicine" className="self-start text-sm font-semibold text-brand hover:underline">
        ← {t.back}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">💊 {status ? t.pharmacistTitle : p.join.pharmacistTitle}</h1>
        <Notice>{status ? t.pharmacistIntro : p.join.pharmacistIntro}</Notice>
      </div>
      {!status ? (
        <Card className="p-5 sm:p-6">
          {session.isDemo ? <p className="text-sm font-semibold text-warn">{p.join.errors.demoAccount}</p> : <PharmacistJoinForm t={p.join} />}
        </Card>
      ) : status.status === 'pending' ? (
        <Card className="flex flex-col gap-3 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">⏳ {t.waitingTitle}</h2>
          <p className="text-body">{t.waitingText.replace('{what}', t.regWhat)}</p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="font-semibold text-muted">{p.join.reg}</dt>
            <dd className="font-mono text-ink">{status.number}</dd>
            <dt className="font-semibold text-muted">{p.join.workplace}</dt>
            <dd className="text-ink">{status.workplace}</dd>
          </dl>
        </Card>
      ) : status.status === 'rejected' ? (
        <>
          <Card className="flex flex-col gap-2 border-danger/30 p-5">
            <h2 className="text-xl font-semibold">{t.rejectedTitle}</h2>
            <p className="font-semibold text-ink">{t.rejectedText}</p>
            <p className="text-body">{status.reason}</p>
            <p className="text-sm text-muted">{t.resend}</p>
          </Card>
          <Card className="p-5 sm:p-6">
            <PharmacistJoinForm t={p.join} start={{ reg: status.number, workplace: status.workplace }} />
          </Card>
        </>
      ) : (
        <PharmacistDesk t={t} tag={p.ask.pharmacistTag} replyErrors={p.ask.replyErrors} danger={dict.health.danger} lang={lang} initial={list ?? []} />
      )}
    </div>
  )
}
